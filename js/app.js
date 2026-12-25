'use strict';
/* ================= 会话与修剪逻辑 ================= */
  function bmStats() {
    const desk = state.bmItems.filter(b => b.status === 'desk').length;
    const total = state.bmItems.length;
    return { desk, total, untouched: total - desk };
  }

  function buildBookmarkSession() {
    const deskBm = state.bmItems.filter(b => b.status === 'desk');
    const stackOrder = [];
    const seen = new Set();
    deskBm.forEach(b => { if (!seen.has(b.stackId)) { seen.add(b.stackId); stackOrder.push(b.stackId); } });
    const rank = new Map(stackOrder.map((id, i) => [id, i]));
    deskBm.sort((a, b) => (rank.get(a.stackId) || 0) - (rank.get(b.stackId) || 0));

    const items = deskBm.map(b => ({
      uid: b.id, bmId: b.id, title: b.title, url: b.url, source: b.domain,
      year: b.year, tags: clone(b.tags), manualTags: clone(b.manualTags || []),
      stackId: b.stackId, status: 'desk', mergeGroup: b.mergeGroup || null
    }));
    state.session = {
      mode: 'bookmark',
      singleMode: false,
      title: '浏览器书签',
      items,
      initialIds: new Set(items.map(i => i.uid)),
      expandedStackId: null,
      peek: false,
      stickerOpen: false,
      initialMergeGroups: new Set()
    };
    undoStack = [];
  }

  function buildPackSession(packId) {
    const pack = PACKS.find(p => p.id === packId);
    if (!pack) return;
    const items = [];
    pack.stacks.forEach((st, si) => {
      const sid = pack.id + '_s' + si;
      st.items.forEach((it, ii) => {
        items.push({
          uid: sid + '_i' + ii, title: it.title, source: it.source, year: it.year,
          tags: clone(it.tags), manualTags: [], note: st.note,
          stackId: sid, status: 'desk', mergeGroup: null
        });
      });
    });
    state.session = {
      mode: 'pack',
      singleMode: true,
      title: pack.name,
      items,
      initialIds: new Set(items.map(i => i.uid)),
      expandedStackId: null,
      peek: false,
      stickerOpen: false
    };
    undoStack = [];
  }

  function bmById(id) { return state.bmItems.find(b => b.id === id); }

  function syncBmFromItem(item, newStatus, mergeGroup, mergeRepTitle) {
    if (!item.bmId) return;
    const b = bmById(item.bmId);
    if (!b) return;
    b.status = newStatus === 'cold' ? 'out' : newStatus;
    b.manualTags = clone(item.manualTags || []);
    if (mergeGroup !== undefined) b.mergeGroup = mergeGroup;
    if (mergeRepTitle !== undefined) b.mergeRepTitle = mergeRepTitle;
  }

  function pushUndo(label) {
    undoStack.push({
      label: label || '',
      bmItems: clone(state.bmItems),
      boxes: clone(state.boxes),
      items: state.session ? clone(state.session.items) : null,
      expandedStackId: state.session ? state.session.expandedStackId : null,
      singleMode: state.session ? state.session.singleMode : false
    });
    if (undoStack.length > 25) undoStack.shift();
  }

  function doUndo() {
    const snap = undoStack.pop();
    if (!snap) return;
    state.bmItems = snap.bmItems;
    state.boxes = snap.boxes;
    saveBm(); saveBoxes();
    if (state.session && snap.items) {
      state.session.items = snap.items;
      state.session.expandedStackId = snap.expandedStackId;
      state.session.singleMode = !!snap.singleMode;
      state.session.peek = false;
    }
    clearTimeout(actionUnlockTimer);
    state.animating = false;
    if (state.screen === 'done' && state.session && state.session.items.some(i => i.status === 'desk')) {
      state.screen = 'work';
      renderWork();
    } else if (state.screen === 'work') {
      renderWork();
    } else {
      render();
    }
    if (snap.label) showToast('已撤回：' + snap.label, null);
  }

  function getCurrentUnit() {
    if (!state.session) return null;
    const desk = state.session.items.filter(i => i.status === 'desk');
    if (!desk.length) return null;

    if (state.session.singleMode || state.session.expandedStackId !== null) {
      const targetId = state.session.singleMode ? desk[0].stackId : state.session.expandedStackId;
      const inStack = desk.filter(i => i.stackId === targetId);
      if (inStack.length) {
        return { type: 'single', stackId: targetId, items: [inStack[0]], remainingInStack: inStack.length };
      }
      state.session.expandedStackId = null;
      state.session.peek = false;
    }

    const stacks = new Map();
    desk.forEach(i => {
      if (!stacks.has(i.stackId)) stacks.set(i.stackId, []);
      stacks.get(i.stackId).push(i);
    });
    const firstKey = stacks.keys().next().value;
    const items = stacks.get(firstKey);
    if (items.length === 1) return { type: 'single', stackId: firstKey, items, remainingInStack: 1 };
    return { type: 'stack', stackId: firstKey, items, remainingInStack: items.length };
  }

  function spawnFlyingClone(srcMover, r, direction) {
    if (!srcMover || !r) return;
    const ghost = document.createElement('div');
    ghost.className = 'flying-clone';
    ghost.style.left = r.left + 'px';
    ghost.style.top = r.top + 'px';
    ghost.style.width = r.width + 'px';
    ghost.style.height = r.height + 'px';
    ghost.innerHTML = srcMover.innerHTML;
    ghost.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    const sl = ghost.querySelector('.stamp-left');
    const sr = ghost.querySelector('.stamp-right');
    if (sl && direction === 'left') { sl.style.opacity = '1'; sl.style.transform = 'rotate(-13deg) scale(1)'; }
    if (sr && direction === 'right') { sr.style.opacity = '1'; sr.style.transform = 'rotate(13deg) scale(1)'; }
    document.body.appendChild(ghost);
    void ghost.offsetWidth;
    ghost.classList.add(direction === 'left' ? 'fly-left' : (direction === 'right' ? 'fly-right' : 'merge-squeeze'));
    setTimeout(() => { try { ghost.remove(); } catch (e) {} }, 340);
  }

  function flyAndApply(direction, mutator, sfxFn, toastMsg, undoLabel, fxKind, bypassLock) {
    if ((state.animating && !bypassLock) || !state.session) return;
    const unit = getCurrentUnit();
    if (!unit) { finishSession(false); return; }

    // 1. 在 DOM 更新前抓旧卡位置（粒子从旧卡位置炸开，飞行残影从原位移出）
    const srcMover = document.getElementById('cardMover');
    const srcCard = document.getElementById('activeCard');
    const r = srcCard ? srcCard.getBoundingClientRect() : null;
    const moverTransform = srcMover ? srcMover.style.transform : '';

    // 2. 按下即落账：状态与本地存储同步提交，绝不存在“飞出去了却没算”
    if (!state.session.dwellLog) state.session.dwellLog = [];
    state.session.dwellLog.push({ title: unit.items[0].title, ms: Date.now() - cardShownAt, count: unit.items.length });
    pushUndo(undoLabel);
    mutator(unit);
    saveBm(); saveBoxes();
    state.session.peek = false;
    cardShownAt = Date.now();

    // 3. 音效与粒子立即触发
    if (sfxFn) sfxFn();
    if (fxKind) FX.fire(fxKind);

    // 4. 旧卡残影继续飞完，真身立即换成下一张
    if (srcMover && r) {
      // 拖拽松手时 mover 已带位移，用克隆原卡矩形而非位移后矩形
      spawnFlyingClone(srcMover, r, direction);
    }

    const left = state.session.items.some(i => i.status === 'desk');
    if (!left) {
      finishSession(true);
    } else {
      renderWork();
      if (fxKind === 'drop') updateComboBadge();
    }

    if (toastMsg && state.screen === 'work') showToast(toastMsg, '撤回', doUndo);

    if (!bypassLock) {
      state.animating = true;
      clearTimeout(actionUnlockTimer);
      actionUnlockTimer = setTimeout(() => { state.animating = false; }, 80);
    }
  }

  function actionDrop(bypassLock) {
    flyAndApply('left', (unit) => {
      const entryItems = unit.items.map(i => ({
        title: i.title, url: i.url || '', source: i.source, year: i.year, tags: clone(i.tags),
        bmId: i.bmId || null, sessionUid: i.uid
      }));
      state.boxes.push({
        id: uid('box'), createdAt: now(), dueAt: now() + COLD_DAYS * DAY_MS,
        label: state.session.title, items: entryItems
      });
      unit.items.forEach(it => { it.status = 'cold'; syncBmFromItem(it, 'cold'); });
    }, SFX.drop, '已移入暂存箱（30 天内可恢复）', '移入暂存箱', 'drop', bypassLock);
  }

  function actionKeep(bypassLock) {
    const u = getCurrentUnit();
    const msg = u && u.type === 'stack' ? '整摞已留下' : '这张已留下';
    flyAndApply('right', (unit) => {
      unit.items.forEach(it => { it.status = 'kept'; syncBmFromItem(it, 'kept', it.mergeGroup || null); });
    }, SFX.keep, msg, '留下', 'keep', bypassLock);
  }

  function actionMerge(bypassLock) {
    const unit = getCurrentUnit();
    if (!unit) return;
    if (unit.type !== 'stack' || unit.items.length < 2) {
      SFX.disabled();
      showToast('单张卡直接丢掉或留下就行', null);
      return;
    }
    flyAndApply('merge', (u) => {
      const gid = uid('mg');
      const repTitle = u.items[0].title;
      u.items.forEach(it => {
        it.mergeGroup = gid;
        it.status = 'kept';
        if (state.session.mode === 'bookmark') syncBmFromItem(it, 'kept', gid, repTitle);
      });
    }, SFX.merge, '已合并成一组，原链接一个不丢', '合并', 'merge', bypassLock);
  }

  function finishSession(autoFinished) {
    clearTimeout(actionUnlockTimer);
    state.animating = false;
    hideToast();
    if (!state.session) { state.screen = 'home'; render(); return; }
    state.session.expandedStackId = null;
    state.screen = 'done';
    if (typeof applyBodyMode === 'function') applyBodyMode('done');
    SFX.seal();
    renderDone(autoFinished);
    window.scrollTo(0, 0);
  }

  function computeSettlement() {
    const s = state.session;
    const touched = s.items.filter(i => s.initialIds.has(i.uid));
    const droppedItems = touched.filter(i => i.status === 'cold' || i.status === 'cleared');
    const keptItems = touched.filter(i => i.status === 'kept');
    const untouchedItems = touched.filter(i => i.status === 'desk');

    // 合并组统计：组内至少有两张被保留在组里
    const groupMap = new Map();
    keptItems.forEach(i => {
      if (!i.mergeGroup) return;
      if (!groupMap.has(i.mergeGroup)) groupMap.set(i.mergeGroup, []);
      groupMap.get(i.mergeGroup).push(i);
    });
    let mergeGroupsCount = 0, mergedCardsCount = 0;
    groupMap.forEach(list => { if (list.length >= 2) { mergeGroupsCount++; mergedCardsCount += list.length; } });

    return { touched, droppedItems, keptItems, untouchedItems, mergeGroupsCount, mergedCardsCount };
  }

  function mirrorLines(stats) {
    const s = state.session;
    const lines = [];
    const { droppedItems, keptItems, mergeGroupsCount, untouchedItems } = stats;
    const totalActed = droppedItems.length + keptItems.length;

    if (totalActed === 0) {
      lines.push('本次没有移除内容。直接结束整理也很正常。');
      return { persona: '暂未开始', lines };
    }

    const dropRatio = droppedItems.length / Math.max(1, totalActed);
    let persona = '平衡取舍型';
    if (dropRatio >= 0.68) persona = '果断精简型';
    else if (dropRatio <= 0.32) persona = '谨慎保留型';
    else if (mergeGroupsCount >= 2) persona = '合并整理型';

    const dwellLog = s.dwellLog || [];
    let longest = null;
    dwellLog.forEach(d => { if (!longest || d.ms > longest.ms) longest = d; });
    if (longest && longest.ms >= 2800) {
      const short = longest.title.length > 20 ? longest.title.slice(0, 20) + '…' : longest.title;
      lines.push('你在《' + short + '》上停留最久。先放入暂存箱保留 30 天，不需要现在勉强决定。');
    }

    const crossDropped = droppedItems.find(i => (i.tags || []).length >= 3);
    if (crossDropped && lines.length < 2) {
      lines.push('带有「' + crossDropped.tags.slice(0, 3).join('、') + '」多个标签的内容也被移除了。标签重叠的内容往往最耗时。');
    }

    if (lines.length < 2) {
      if (persona === '果断精简型') {
        lines.push('移除的内容多于保留的内容，整理方向很明确。');
      } else if (persona === '谨慎保留型') {
        lines.push('你保留的比移除的多。经过挑选再留下的内容更有价值。');
      } else if (mergeGroupsCount > 0) {
        lines.push('将重复内容合并成一组，条目减少了，原始链接仍然完整保留。');
      } else {
        lines.push('本次处理节奏平稳。列表清爽了一些，可以随时结束。');
      }
    }

    if (untouchedItems.length > 0 && s.mode === 'bookmark') {
      lines.push('未处理的书签已原样保留，不会影响导出结果。');
    }
    return { persona, lines: lines.slice(0, 3) };
  }

  /* ================= 渲染：首页 ================= */
  function coldSummary() {
    const entries = state.boxes.filter(e => e.items && e.items.length);
    const total = entries.reduce((sum, e) => sum + e.items.length, 0);
    const expiredEntries = entries.filter(e => e.dueAt <= now());
    const expiredItems = expiredEntries.reduce((sum, e) => sum + e.items.length, 0);
    let minDays = 0;
    const future = entries.filter(e => e.dueAt > now());
    if (future.length) {
      const minDue = Math.min(...future.map(e => e.dueAt));
      minDays = Math.max(0, Math.ceil((minDue - now()) / DAY_MS));
    }
    return { entries, total, expiredEntries, expiredItems, minDays };
  }

  function boxSvg(open) {
    const stroke = '#F2F2EF';
    const flap = open
      ? `<path d="M28 44 L14 26 L68 20 L78 38 Z" fill="#1B1D24" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/><path d="M78 38 L140 20 L152 34 L128 44 Z" fill="#242730" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/>`
      : `<rect x="28" y="32" width="100" height="20" rx="2" fill="#20232B" stroke="${stroke}" stroke-width="1.8"/><path d="M68 32 L88 32 L88 52 L68 52 Z" fill="#FFAA45" fill-opacity=".32" stroke="#FFAA45" stroke-width="1.3"/>`;
    return `<svg class="box-svg" viewBox="0 0 170 150" aria-hidden="true">
      ${flap}
      <path d="M28 52 L128 52 L128 128 L28 128 Z" fill="#13151B" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M68 52 L88 52 L88 70 L68 70 Z" fill="#FFAA45" fill-opacity=".28" stroke="#FFAA45" stroke-width="1.3"/>
      <rect x="40" y="84" width="40" height="24" rx="2" fill="#0B0C0F" stroke="#82868E" stroke-width="1.2"/>
      <line x1="46" y1="92" x2="74" y2="92" stroke="#A2A5AC" stroke-width="1.4"/>
      <line x1="46" y1="98" x2="66" y2="98" stroke="#82868E" stroke-width="1.4"/>
    </svg>`;
  }

  function slidersSvg() {
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><circle cx="9" cy="7" r="2.4" fill="#070707"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="15" cy="17" r="2.4" fill="#070707"/></svg>';
  }

  function renderHome() {
    if (typeof applyBodyMode === 'function') applyBodyMode('home');
    const cs = coldSummary();
    const bm = bmStats();

    const packsHtml = PACKS.map(p => {
      const totalCount = p.stacks.reduce((n, st) => n + st.items.length, 0);
      const samples = [0, 1, 2].map(si => p.stacks[si] && p.stacks[si].items[0] ? p.stacks[si].items[0].title : '').filter(Boolean);
      return `<button type="button" class="pack-card" data-pack="${p.id}">
        <div class="pack-top">
          <span class="pack-meta">${totalCount} 张 · ${p.stacks.length} 个分组</span>
          <span class="pack-arrow" aria-hidden="true">→</span>
        </div>
        <span class="pack-name">${esc(p.name)}</span>
        <p class="pack-desc">${esc(p.desc)}</p>
        <div class="pack-sample">
          <div class="pack-sample-label">内容预览</div>
          ${samples.map(t => `<div class="pack-sample-line">${esc(t)}</div>`).join('')}
        </div>
        <div class="pack-cta"><span>开始整理</span><span class="pack-cta-arrow">→</span></div>
      </button>`;
    }).join('');

    let dockExtraBtns = '';
    if (cs.total > 0) {
      const alert = cs.expiredItems > 0;
      dockExtraBtns += `<button type="button" class="dock-box-btn ${alert ? 'alert' : ''}" id="openBoxBtn">暂存箱 · ${cs.total} 件${alert ? '（含到期）' : ''}</button>`;
    }
    if (state.bmItems.length > 0) {
      if (bm.desk > 0) dockExtraBtns += `<button type="button" class="btn" id="resumeBmBtn">继续整理</button>`;
      dockExtraBtns += `<button type="button" class="btn" id="exportBmHomeBtn">导出干净书签</button>`;
    }

    const dockSub = state.bmItems.length > 0
      ? `上次导入的书签还有 ${bm.desk} 张未处理（未处理项导出时会原样保留）。支持 Chrome、Edge 等导出的 HTML 文件。`
      : '支持 Chrome、Edge 等主流浏览器导出的书签 HTML 文件。整理后下载新文件即可导回浏览器。';

    return `<div class="shell home-wrap">
      <div class="topbar">
        <div class="brand"><span class="seal">松</span><span>松手</span></div>
        <div class="topbar-right">
          <div class="mini-keys" aria-hidden="true">
            <span class="mini-key"><b>←</b>丢掉</span>
            <span class="mini-key"><b>↑</b>合并</span>
            <span class="mini-key"><b>→</b>留下</span>
          </div>
          <button type="button" class="icon-btn" id="fxSettingsHomeBtn" aria-label="效果开关" title="效果开关">${slidersSvg()}</button>
          <button type="button" class="icon-btn" id="soundToggleBtn" data-sound="${state.sound ? 'on' : 'off'}" aria-label="${state.sound ? '关闭音效' : '开启音效'}" title="${state.sound ? '关闭音效' : '开启音效'}">${soundSvg(state.sound)}</button>
          <button type="button" class="icon-btn" id="aboutBtn" aria-label="玩法说明" title="玩法说明">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01" stroke-linecap="round"/></svg>
          </button>
        </div>
      </div>

      <div class="hero">
        <h1>把「万一有用」<span class="pair-punct">，</span>换成「现在轻松」<span class="pair-punct">。</span></h1>
        <p>方向键 <strong>←</strong> 丢掉、<strong>↑</strong> 合并、<strong>→</strong> 留下；也可以拖拽卡片或点击下方的操作按钮。</p>
      </div>

      <div class="section-head"><h2>内置卡包</h2><span>无需导入文件，直接开始</span></div>
      <div class="packs-grid">${packsHtml}</div>

      <div class="import-card import-dock" id="importDropZone">
        <div class="import-dock-info">
          <div class="dock-title">整理浏览器收藏夹 <span class="dock-lock">本地处理 · 不上传文件 · 无需账号</span></div>
          <p class="import-sub">${esc(dockSub)}</p>
        </div>
        <div class="import-dock-actions">
          ${dockExtraBtns}
          <button type="button" class="btn btn-primary" id="pickFileBtn">导入书签 HTML</button>
          <button type="button" class="btn" id="demoBmBtn">使用演示书签</button>
          <button type="button" class="link-btn" id="exportGuideBtn">书签导出方法</button>
        </div>
      </div>

      <div class="home-foot">本地运行，不收集数据。<button type="button" class="link-btn" id="aboutBtn2">使用说明</button></div>
    </div>`;
  }

  function soundSvg(on) {
    return on
      ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>'
      : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6"/><path d="M16 9l6 6"/></svg>';
  }

  /* ================= 渲染：修剪台 ================= */
  function renderWork() {
    if (typeof applyBodyMode === 'function') applyBodyMode('work');
    if (!state.session) buildBookmarkSession();

    const unit = getCurrentUnit();
    if (!unit) { finishSession(true); return; }

    const headItem = unit.items[0];
    const n = unit.items.length;
    const isStack = unit.type === 'stack';
    const unitLabelHtml = state.session.singleMode
      ? '单张处理 · 当前分组剩余 <strong>' + unit.remainingInStack + '</strong> 张'
      : '当前分组 · 共 <strong>' + n + '</strong> 张';

    const tagsHtml = renderTags(headItem);
    const yrRange = isStack ? stackYearRange(unit.items) : '';
    const yrText = yrRange ? yrRange : (headItem.year ? headItem.year + ' 年' : '');
    const kickerText = [headItem.source || '收藏', yrText ? yrText + '收进来' : ''].filter(Boolean).join(' · ');

    let bodyExtra = '';
    if (isStack) {
      const others = unit.items.slice(1);
      if (state.session.peek) {
        bodyExtra = `<div class="stack-more">
          <div class="stack-more-label">当前分组的全部 ${n} 张：</div>
          <div class="stack-full-list">${unit.items.map(it => `<div class="stack-line">${esc(it.title)}</div>`).join('')}</div>
        </div>`;
      } else {
        bodyExtra = `<div class="stack-more">
          <div class="stack-more-label">同组其他内容：</div>
          ${others.slice(0, 3).map((it, idx) => `<div class="stack-line${idx >= 2 ? ' opt-line' : ''}">${esc(it.title)}</div>`).join('')}
          ${others.length > 3 ? `<div class="stack-line opt-line" style="color:var(--ink-3)">另外还有 ${others.length - 3} 张</div>` : ''}
        </div>`;
      }
    } else {
      if (headItem.note) bodyExtra = `<div class="stack-quote">${esc(headItem.note)}</div>`;
      else if (state.session.mode === 'bookmark' && headItem.url) bodyExtra = `<div class="stack-url">${esc(headItem.url)}</div>`;
      else bodyExtra = `<div class="stack-quote">无需纠结分类归属，按当前需要保留或移除即可。</div>`;
    }

    const secLeftBtn = `<button type="button" class="sec-btn" id="modeToggleBtn">${state.session.singleMode ? '切换为整组处理' : '切换为单张处理'}</button>`;

    const stickerChips = getStickerSuggestions(headItem);
    const stickerHtml = state.session.stickerOpen ? `
      <div class="sticker-drawer">
        <div class="sticker-label"><span>标签可以贴多个，不贴也没关系</span><button type="button" class="link-btn" id="closeStickerBtn" style="white-space:nowrap;flex-shrink:0">收起</button></div>
        <div class="sticker-chips">
          ${stickerChips.map(t => {
            const on = (headItem.manualTags || []).includes(t);
            return `<button type="button" class="sticker-chip ${on ? 'on' : ''}" data-sticker="${esc(t)}">${esc(t)}</button>`;
          }).join('')}
        </div>
      </div>` : '';

    const remDesk = state.session.items.filter(i => i.status === 'desk').length;
    const droppedSession = state.session.items.filter(i => i.status === 'cold' || i.status === 'cleared').length;
    const st = currentStreak();

    const arrowLeftSvg = '<svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 14H5M12 7L5 14l7 7"/></svg>';
    const arrowUpSvg = '<svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 23V5M7 12l7-7 7 7"/></svg>';
    const arrowRightSvg = '<svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 14h18M16 7l7 7-7 7"/></svg>';
    const zoneArrowL = '<svg class="zone-arrow" width="52" height="52" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 14H5M12 7L5 14l7 7"/></svg>';
    const zoneArrowR = '<svg class="zone-arrow" width="52" height="52" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 14h18M16 7l7 7-7 7"/></svg>';

    document.getElementById('app').innerHTML = `<div class="work-wrap">
      <div class="work-header">
        <div class="work-source">
          <button type="button" class="icon-btn" id="backHomeBtn" aria-label="回首页" title="回首页">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <span class="work-source-name">${esc(state.session.title)}</span>
        </div>
        <div class="hud-cluster">
          <div class="hud-stat" id="hudRemainingWrap" ${state.prefs.fxRemaining ? '' : 'hidden'}>
            <span class="hud-label">桌上剩余</span><span class="hud-num" id="hudRemaining">${remDesk}</span>
          </div>
          <div class="hud-stat hud-big" id="hudDroppedWrap" ${state.prefs.fxDroppedBig ? '' : 'hidden'}>
            <span class="hud-label">已卸下</span><span class="hud-num drop-num" id="hudDropped">${droppedSession}</span>
          </div>
          <div class="combo-badge" id="comboBadge" ${(state.prefs.fxComboPitch && st >= 2) ? '' : 'hidden'}>${state.prefs.fxComboPitch && st >= 2 ? comboBadgeText() : ''}</div>
          <button type="button" class="icon-btn" id="soundToggleWorkBtn" data-sound="${state.sound ? 'on' : 'off'}" aria-label="${state.sound ? '关闭音效' : '开启音效'}" title="${state.sound ? '关闭音效' : '开启音效'}">${soundSvg(state.sound)}</button>
          <button type="button" class="icon-btn" id="fxSettingsBtn" aria-label="效果开关" title="效果开关">${slidersSvg()}</button>
          <button type="button" class="finish-btn" id="finishBtn" title="收工（快捷键 Esc）">收工</button>
        </div>
      </div>

      <div class="stage">
        <div class="side-zone drop-zone" id="dropZone">${zoneArrowL}<span class="zone-label">丢掉</span><span class="zone-key">← 左方向键</span></div>
        <div class="center-stage">
          <div class="unit-bar">
            <span class="unit-count">${unitLabelHtml}</span>
            ${isStack ? `<button type="button" class="peek-toggle" id="peekBtn">${state.session.peek ? '收起列表' : '查看全部'}</button>` : ''}
          </div>
          <div class="card-stack" id="cardStack">
            <div class="ghost-card g2"></div>
            <div class="ghost-card g1"></div>
            <div class="card-mover" id="cardMover">
              <div class="stamp stamp-left" id="stampLeft">丢掉</div>
              <div class="stamp stamp-right" id="stampRight">留下</div>
              <article class="card-main" id="activeCard" data-uid="${headItem.uid}">
                <div class="card-kicker">${esc(kickerText)}</div>
                <h2 class="card-title">${formatCardTitle(headItem.title)}</h2>
                ${tagsHtml}
                ${bodyExtra}
              </article>
            </div>
          </div>
        </div>
        <div class="side-zone keep-zone" id="keepZone">${zoneArrowR}<span class="zone-label">留下</span><span class="zone-key">→ 右方向键</span></div>
      </div>

      <div class="action-zone">
        <div class="action-main">
          <button type="button" class="keycap act-btn act-drop key-drop" id="btnDrop" aria-label="丢掉（快捷键：左方向键）">
            <span class="keycap__glow"></span><span class="keycap__well"></span>
            <span class="keycap__cap"><span class="keycap__dish">
              <span class="keycap__icon">${arrowLeftSvg}</span>
              <span class="keycap__name">${isStack ? '整摞丢掉' : '丢掉这张'}</span>
            </span></span>
          </button>
          ${isStack ? `<button type="button" class="keycap act-btn act-merge key-merge" id="btnMerge" aria-label="合并（快捷键：上方向键）">
            <span class="keycap__glow"></span><span class="keycap__well"></span>
            <span class="keycap__cap"><span class="keycap__dish">
              <span class="keycap__icon">${arrowUpSvg}</span>
              <span class="keycap__name">合并同类</span>
            </span></span>
          </button>` : ''}
          <button type="button" class="keycap act-btn act-keep key-keep" id="btnKeep" aria-label="留下（快捷键：右方向键）">
            <span class="keycap__glow"></span><span class="keycap__well"></span>
            <span class="keycap__cap"><span class="keycap__dish">
              <span class="keycap__icon">${arrowRightSvg}</span>
              <span class="keycap__name">${isStack ? '整摞留下' : '留下这张'}</span>
            </span></span>
          </button>
        </div>
        <div class="action-secondary">
          ${secLeftBtn}
          <div class="key-hints">← 丢掉${state.session.singleMode ? '' : ' · ↑ 合并'} · → 留下 · Esc 结束</div>
          <button type="button" class="sec-btn" id="toggleStickerBtn">${state.session.stickerOpen ? '收起标签' : '加标签（可选）'}</button>
        </div>
        ${stickerHtml}
      </div>
    </div>
    <div class="edge-glow edge-glow-left" id="edgeGlowL"></div>
    <div class="edge-glow edge-glow-right" id="edgeGlowR"></div>`;

    bindWorkEvents(unit);
    restorePressedKeyCaps();
    state.session._shownAt = Date.now();
  }

  function formatCardTitle(t) {
    return esc(t).replace(/（[^（）]{1,10}）/g, (m) => `<span class="nw">${m}</span>`);
  }

  function stackYearRange(items) {
    const years = items.map(i => i.year).filter(Boolean);
    if (!years.length) return '';
    const min = Math.min(...years), max = Math.max(...years);
    return min === max ? min + ' 年' : min + '–' + max + ' 年间';
  }

  function renderTags(item) {
    const tags = item.tags || [];
    const manual = item.manualTags || [];
    const sep = '<span class="tag-sep">·</span>';
    const parts = tags.map(t => `<span>${esc(t)}</span>`);
    const tagsLine = parts.length ? parts.join(sep) : '';
    const manualHtml = manual.length ? `<span class="manual-tag-text">你贴的标签：${esc(manual.join('、'))}</span>` : '';
    const mainLine = (tagsLine || manualHtml) ? `<div class="card-tags">${tagsLine}${manualHtml}</div>` : '';
    const crossNote = tags.length >= 3 ? `<div class="tag-cross-note">这条内容涉及 ${tags.length} 个分类标签，可以不强行归类。</div>` : '';
    return mainLine + crossNote;
  }

  function getStickerSuggestions(item) {
    const out = ['不必分清'];
    const pool = (item.tags || []).filter(t => t !== '不必分清');
    const base = ['后端', 'AI', '全栈', 'Java', '生活', '娱乐'];
    pool.concat(base).forEach(b => { if (!out.includes(b)) out.push(b); });
    return out.slice(0, 7);
  }

  function bindWorkEvents(unit) {
    const dropBtn = document.getElementById('btnDrop');
    const keepBtn = document.getElementById('btnKeep');
    const mergeBtn = document.getElementById('btnMerge');
    if (dropBtn) dropBtn.onclick = () => { unlockAudio(); pressKeyCap('btnDrop', false); actionDrop(); };
    if (keepBtn) keepBtn.onclick = () => { unlockAudio(); pressKeyCap('btnKeep', false); actionKeep(); };
    if (mergeBtn) mergeBtn.onclick = () => { unlockAudio(); pressKeyCap('btnMerge', false); actionMerge(); };
    document.getElementById('finishBtn').onclick = () => finishSession(false);

    document.getElementById('backHomeBtn').onclick = () => { state.screen = 'home'; render(); };
    document.getElementById('soundToggleWorkBtn').onclick = () => { toggleSound(); };
    document.getElementById('fxSettingsBtn').onclick = openFxSettings;

    const peekBtn = document.getElementById('peekBtn');
    if (peekBtn) peekBtn.onclick = (e) => { e.stopPropagation(); state.session.peek = !state.session.peek; renderWork(); };

    const modeBtn = document.getElementById('modeToggleBtn');
    if (modeBtn) modeBtn.onclick = () => { state.session.singleMode = !state.session.singleMode; state.session.expandedStackId = null; state.session.peek = false; SFX.softClick(); renderWork(); };

    document.getElementById('toggleStickerBtn').onclick = () => { state.session.stickerOpen = !state.session.stickerOpen; renderWork(); };
    const closeSticker = document.getElementById('closeStickerBtn');
    if (closeSticker) closeSticker.onclick = () => { state.session.stickerOpen = false; renderWork(); };

    document.querySelectorAll('[data-sticker]').forEach(btn => {
      btn.onclick = () => {
        const tag = btn.getAttribute('data-sticker');
        const targets = unit.items;
        const anyOn = targets.some(t => (t.manualTags || []).includes(tag));
        targets.forEach(t => {
          t.manualTags = t.manualTags || [];
          if (anyOn) t.manualTags = t.manualTags.filter(x => x !== tag);
          else if (!t.manualTags.includes(tag)) t.manualTags.push(tag);
          syncBmFromItem(t, t.status, undefined);
        });
        saveBm();
        SFX.tag();
        renderWork();
      };
    });

    const card = document.getElementById('activeCard');
    const mover = document.getElementById('cardMover') || card;
    const stampL = document.getElementById('stampLeft');
    const stampR = document.getElementById('stampRight');
    const dz = document.getElementById('dropZone');
    const kz = document.getElementById('keepZone');
    let startX = 0, startY = 0, dx = 0, dy = 0, dragging = false, pointerId = null;

    const clearZoneHighlights = () => {
      const elL = document.getElementById('edgeGlowL');
      const elR = document.getElementById('edgeGlowR');
      if (elL) elL.style.opacity = '0';
      if (elR) elR.style.opacity = '0';
      if (dz) dz.classList.remove('zone-hot');
      if (kz) kz.classList.remove('zone-hot');
    };

    card.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      unlockAudio();
      dragging = true; pointerId = e.pointerId;
      startX = e.clientX; startY = e.clientY; dx = 0; dy = 0;
      try { card.setPointerCapture(pointerId); } catch (err) {}
    });

    card.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      dx = e.clientX - startX;
      dy = e.clientY - startY;
      const threshold = Math.min(100, window.innerWidth * 0.2);
      const isStackMerge = unit.type === 'stack' && dy < -threshold && Math.abs(dx) < threshold * 0.7;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) mover.classList.add('dragging');

      const rot = dx * 0.04;
      mover.style.transform = `translate(${dx}px, ${dy * (isStackMerge ? 0.65 : 0.2)}px) rotate(${rot}deg)`;

      const pL = clamp(-dx / threshold, 0, 1);
      const pR = clamp(dx / threshold, 0, 1);
      stampL.style.opacity = String(pL);
      stampL.style.transform = `rotate(-13deg) scale(${0.8 + pL * 0.24})`;
      stampR.style.opacity = String(pR);
      stampR.style.transform = `rotate(13deg) scale(${0.8 + pR * 0.24})`;

      const elL = document.getElementById('edgeGlowL');
      const elR = document.getElementById('edgeGlowR');
      if (elL) elL.style.opacity = String(pL);
      if (elR) elR.style.opacity = String(pR);
      if (dz) dz.classList.toggle('zone-hot', pL > 0.2);
      if (kz) kz.classList.toggle('zone-hot', pR > 0.2);

      card.style.borderColor = isStackMerge ? 'rgba(23,25,28,.4)' : '';
    });

    const endDrag = (e) => {
      if (!dragging || (e.pointerId !== undefined && e.pointerId !== pointerId)) return;
      dragging = false;
      try { card.releasePointerCapture(pointerId); } catch (err) {}
      const threshold = Math.min(100, window.innerWidth * 0.2);
      const moved = Math.abs(dx) > 6 || Math.abs(dy) > 6;

      mover.classList.remove('dragging');
      stampL.style.opacity = '0';
      stampR.style.opacity = '0';
      card.style.borderColor = '';
      clearZoneHighlights();

      if (state.animating) { mover.style.transform = ''; return; }

      if (!moved) {
        mover.style.transform = '';
        if (unit.type === 'stack') { state.session.peek = !state.session.peek; renderWork(); }
        return;
      }

      if (dx < -threshold && Math.abs(dx) > Math.abs(dy)) {
        mover.style.transform = `translate(${dx}px, ${dy * 0.2}px) rotate(${dx * 0.04}deg)`;
        requestAnimationFrame(() => actionDrop());
      } else if (dx > threshold && Math.abs(dx) > Math.abs(dy)) {
        mover.style.transform = `translate(${dx}px, ${dy * 0.2}px) rotate(${dx * 0.04}deg)`;
        requestAnimationFrame(() => actionKeep());
      } else if (dy < -threshold && unit.type === 'stack') {
        mover.style.transform = '';
        actionMerge();
      } else {
        mover.style.transition = 'transform .24s cubic-bezier(.22,.8,.26,1)';
        mover.style.transform = 'translate(0px, 0px) rotate(0deg)';
        setTimeout(() => { mover.style.transition = ''; mover.style.transform = ''; }, 250);
      }
    };

    card.addEventListener('pointerup', endDrag);
    card.addEventListener('pointercancel', endDrag);
  }

  /* ================= 渲染：收工结算 ================= */
  function computeFactLine(stats) {
    const { droppedItems, mergeGroupsCount, mergedCardsCount, untouchedItems } = stats;
    if (!droppedItems.length && !mergeGroupsCount) {
      return droppedItems.length === 0 && stats.keptItems.length === 0 ? '本次没有移除任何内容。' : '本次保留的内容均经过手动选择。';
    }
    const curYear = new Date(now()).getFullYear();
    const years = droppedItems.map(i => i.year).filter(Boolean);
    if (droppedItems.length && years.length) {
      const avgAge = years.reduce((s, y) => s + Math.max(0, curYear - y), 0) / years.length;
      const oldest = Math.min(...years);
      const avgText = avgAge >= 1 ? '平均已在收藏夹中存放了 <strong>' + avgAge.toFixed(1) + ' 年</strong>' : '存放时间不足一年';
      return '数据小结：本次移除的 ' + droppedItems.length + ' 条内容，' + avgText + '（最早收藏于 ' + oldest + ' 年），现已移出常用列表。';
    }
    if (droppedItems.length) {
      return '数据小结：本次移除了 ' + droppedItems.length + ' 条内容，列表总数相应减少。';
    }
    if (mergeGroupsCount > 0) {
      return '数据小结：' + mergedCardsCount + ' 条重复内容已合并为 ' + mergeGroupsCount + ' 组。';
    }
    return '未处理的内容已原样保留。';
  }

  function renderDone(autoFinished) {
    if (typeof applyBodyMode === 'function') applyBodyMode('done');
    const stats = computeSettlement();
    const { droppedItems, keptItems, mergeGroupsCount, mergedCardsCount, untouchedItems } = stats;
    const mirror = mirrorLines(stats);

    const dropCount = droppedItems.length;
    const keepCount = keptItems.length;
    const hasBookmarkMode = state.session && state.session.mode === 'bookmark';
    const exportCount = state.bmItems.filter(b => b.status === 'desk' || b.status === 'kept').length;
    const coldCount = state.bmItems.filter(b => b.status === 'out').length;
    const cs = coldSummary();

    const remainingDesk = state.session ? state.session.items.filter(i => i.status === 'desk').length : 0;

    let subText = '';
    if (dropCount === 0 && keepCount === 0 && mergeGroupsCount === 0) {
      subText = autoFinished ? '桌面已经空出来了。' : '没理几张也没关系，随时停在这里就好。';
    } else if (dropCount > 0) {
      subText = '已移除的内容放入暂存箱，保留 30 天，期间可以恢复。';
    } else {
      subText = '留下的都是你认真挑过的，这就够了。';
    }

    const summaryText = `今天在「松手」收工：丢掉 ${dropCount} 件，合并 ${mergeGroupsCount} 组，留下 ${keepCount} 张。把「万一有用」，换成「现在轻松」。`;

    document.getElementById('app').innerHTML = `<div class="done-wrap">
      <div class="done-mark"></div>
      <h1 class="done-title">收工了，去生活。</h1>
      <p class="done-sub">${esc(subText)}</p>

      <div class="stat-row">
        <div class="stat-box">
          <div class="stat-num drop" id="statDrop">${dropCount}</div>
          <div class="stat-label">丢掉了</div>
          <div class="stat-note">${dropCount ? '暂存 30 天可恢复' : '一件也没丢'}</div>
        </div>
        <div class="stat-box">
          <div class="stat-num" id="statMerge">${mergeGroupsCount}</div>
          <div class="stat-label">合并了</div>
          <div class="stat-note">${mergedCardsCount ? mergedCardsCount + ' 张合成一组' : '没有合并'}</div>
        </div>
        <div class="stat-box">
          <div class="stat-num" id="statKeep">${keepCount}</div>
          <div class="stat-label">留下了</div>
          <div class="stat-note">${untouchedItems.length ? '另 ' + untouchedItems.length + ' 张没动' : '都是你挑的'}</div>
        </div>
      </div>

      <div class="fact-strip" id="factStrip">${computeFactLine(stats)}</div>

      <div class="mirror">
        <div class="persona-line">这一轮的你 · ${esc(mirror.persona)}</div>
        ${mirror.lines.map(l => `<p class="mirror-line">${esc(l)}</p>`).join('')}
      </div>

      <div class="done-actions">
        ${hasBookmarkMode ? `<button type="button" class="btn btn-primary" id="exportBmDoneBtn">导出干净书签 HTML（${exportCount} 条）</button>` : ''}
        ${!hasBookmarkMode && remainingDesk > 0 ? `<button type="button" class="btn btn-primary" id="continueSessionBtn">继续处理剩余（${remainingDesk} 张）</button>` : ''}
        <button type="button" class="btn ${hasBookmarkMode || remainingDesk > 0 ? '' : 'btn-primary'}" id="goLiveBtn">收工，去生活</button>
      </div>
      ${hasBookmarkMode ? `<div class="export-note">未动的书签全部保留${coldCount ? '，暂存箱中的 ' + coldCount + ' 张不会写入（可恢复）' : ''}。合并的组会装进同一个小文件夹，链接一个不丢。</div>` : ''}

      <div class="done-links">
        ${hasBookmarkMode && remainingDesk > 0 ? `<button type="button" class="link-btn" id="continueSessionBtn">继续处理剩余内容（${remainingDesk} 张）</button>` : ''}
        ${!hasBookmarkMode ? `<button type="button" class="link-btn" id="copySummaryBtn">复制这次的取舍小结</button>` : ''}
        ${cs.total > 0 ? `<button type="button" class="link-btn" id="doneOpenBoxBtn">查看暂存箱（${cs.total} 件${cs.expiredItems ? '，含已到期 ' + cs.expiredItems + ' 件' : ''}）</button>` : ''}
        ${cs.total > 0 ? `<button type="button" class="link-btn" id="quickFastForwardBtn" title="测试功能：将时间快进到 30 天后" style="color:var(--ink-3);text-decoration:none">测试功能：将时间快进到 30 天后</button>` : ''}
      </div>
      <div class="done-keyhint" style="display:none" id="doneKeyHint">按 Enter 再来一小摞 · 按 Esc 回首页</div>
    </div>`;
    if (window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      document.getElementById('doneKeyHint').style.display = 'block';
      document.getElementById('doneKeyHint').textContent = (remainingDesk > 0 ? '按 Enter ' + (remainingDesk > 0 ? '再来一小摞 · ' : '') : '') + '按 Esc 回首页';
      if (remainingDesk > 0) document.getElementById('doneKeyHint').textContent = '按 Enter 再来一小摞 · 按 Esc 回首页';
      else document.getElementById('doneKeyHint').textContent = '按 Esc 或 Enter 回首页';
    }

    document.getElementById('goLiveBtn').onclick = () => { state.screen = 'home'; render(); };
    const contBtn = document.getElementById('continueSessionBtn');
    if (contBtn) contBtn.onclick = () => { state.screen = 'work'; state.session.peek = false; renderWork(); window.scrollTo(0, 0); };
    const expBtn = document.getElementById('exportBmDoneBtn');
    if (expBtn) expBtn.onclick = () => exportBookmarks();
    const copyBtn = document.getElementById('copySummaryBtn');
    if (copyBtn) copyBtn.onclick = () => { copyText(summaryText).then(ok => showToast(ok ? '小结已复制' : '复制失败，可直接截图', null)); };
    const doneBoxBtn = document.getElementById('doneOpenBoxBtn');
    if (doneBoxBtn) doneBoxBtn.onclick = () => { state.boxOpen = false; state.screen = 'box'; render(); };
    const ffBtn = document.getElementById('quickFastForwardBtn');
    if (ffBtn) ffBtn.onclick = () => {
      state.prefs.simOffset = (Number(state.prefs.simOffset) || 0) + COLD_DAYS * DAY_MS;
      savePrefs();
      state.boxOpen = false;
      state.screen = 'box';
      SFX.softClick();
      render();
    };
  }

  /* ================= 渲染：封箱冷藏与回访 ================= */
  function renderBox() {
    if (typeof applyBodyMode === 'function') applyBodyMode('box');
    const cs = coldSummary();
    const hasExpired = cs.expiredItems > 0;

    let listHtml = '';
    if (state.boxOpen) {
      listHtml = `<div class="section-head"><h2>暂存内容列表</h2><span>恢复后标记为保留</span></div>
      <div class="cold-list">
        ${cs.entries.map(e => `<div class="cold-entry">
          <div class="cold-entry-head">
            <span class="cold-entry-title">${esc(e.label)} · ${e.items.length} 件</span>
            <span class="cold-entry-date">${e.dueAt <= now() ? '已到保留期限' : '剩余保留 ' + Math.max(0, Math.ceil((e.dueAt - now()) / DAY_MS)) + ' 天'}</span>
          </div>
          ${e.items.map((it, idx) => `<div class="cold-item-row">
            <span class="cold-item-name">${esc(it.title)}</span>
            <button type="button" class="rescue-btn" data-rescue-box="${e.id}" data-rescue-idx="${idx}">恢复</button>
          </div>`).join('')}
        </div>`).join('')}
      </div>`;
    }

    document.getElementById('app').innerHTML = `<div class="shell box-wrap">
      <div class="topbar" style="margin-bottom:8px">
        <button type="button" class="btn btn-ghost" id="boxBackBtn" style="padding-left:4px">← 返回</button>
        <span style="font-size:var(--fs-meta);color:var(--ink-3)">默认保留期限 30 天</span>
      </div>

      <div class="box-hero">
        ${boxSvg(state.boxOpen)}
        <h1 class="box-count">暂存箱（${cs.total} 件）</h1>
        ${cs.total === 0 ? `
          <p class="box-question">暂存箱为空。</p>
          <p class="box-sub">当前没有处于保留期内的内容。</p>
        ` : hasExpired ? `
          <p class="box-question">有 ${cs.expiredItems} 件内容已满 30 天。<br>是否确认清除？</p>
          <p class="box-sub">清除后无法恢复；如需继续保留，可以选择延长保留期。</p>
        ` : `
          <p class="box-question">内容处于保留期内。</p>
          <p class="box-sub">最近的批次约 ${cs.minDays} 天后到期。期间可以随时恢复，或延长保留时间。</p>
        `}
      </div>

      <div class="box-panel">
        ${cs.total > 0 ? `<div class="box-actions">
          ${hasExpired ? `<button type="button" class="btn btn-danger" id="clearExpiredBtn">清除已到期的 ${cs.expiredItems} 件</button>` : ''}
          <button type="button" class="btn ${hasExpired ? '' : 'btn-primary'}" id="clearAllBoxBtn">清空暂存箱（${cs.total} 件）</button>
          <button type="button" class="link-btn" id="resealBtn">延长保留 30 天</button>
          <button type="button" class="link-btn" id="toggleBoxOpenBtn">${state.boxOpen ? '收起列表' : '查看内容并恢复'}</button>
        </div>` : `<button type="button" class="btn btn-primary" style="width:100%" id="emptyBackHomeBtn">返回首页</button>`}
      </div>

      ${state.boxOpen && cs.total > 0 ? `<p class="rescue-note">恢复后的内容会标记为「留下」，导出书签时会一并包含。</p>` : ''}
      ${listHtml}

      ${state.prefs.simOffset > 0 ? `<div class="prototype-tools" style="margin-top:16px">
        <div class="pt-label"><span>模拟时间提示</span></div>
        <div class="pt-body">当前处于快进后的模拟时间。清空暂存箱后可以校准回真实时间。</div>
        <div class="pt-btns"><button type="button" class="pt-btn" id="resetTimeBtn">恢复当前时间</button></div>
      </div>` : ''}

      <div style="text-align:center;margin-top:22px">
        <button type="button" class="link-btn" id="simExpireBtn" style="color:var(--ink-3);text-decoration:none">测试功能：将时间快进到 30 天后</button>
      </div>
    </div>`;

    document.getElementById('boxBackBtn').onclick = () => { state.screen = 'home'; render(); };
    const emptyBack = document.getElementById('emptyBackHomeBtn');
    if (emptyBack) emptyBack.onclick = () => { state.screen = 'home'; render(); };

    const toggleOpen = document.getElementById('toggleBoxOpenBtn');
    if (toggleOpen) toggleOpen.onclick = () => { state.boxOpen = !state.boxOpen; renderBox(); };

    const clearExpiredBtn = document.getElementById('clearExpiredBtn');
    if (clearExpiredBtn) clearExpiredBtn.onclick = () => {
      const expired = coldSummary().expiredEntries;
      const count = expired.reduce((n, e) => n + e.items.length, 0);
      const expiredIds = new Set(expired.map(e => e.id));
      state.boxes = state.boxes.filter(e => !expiredIds.has(e.id));
      saveBoxes();
      cleanupClearedInSession(expired);
      SFX.clearBox();
      renderBox();
      FX.celebrate();
      showToast('已清除 ' + count + ' 件到期内容', null);
    };

    const clearAllBoxBtn = document.getElementById('clearAllBoxBtn');
    if (clearAllBoxBtn) clearAllBoxBtn.onclick = () => {
      const count = coldSummary().total;
      const allEntries = state.boxes.slice();
      state.boxes = [];
      saveBoxes();
      cleanupClearedInSession(allEntries);
      SFX.clearBox();
      renderBox();
      FX.celebrate();
      showToast('已清空暂存箱（' + count + ' 件）', null);
    };

    const resealBtn = document.getElementById('resealBtn');
    if (resealBtn) resealBtn.onclick = () => {
      state.boxes.forEach(e => { e.dueAt = now() + COLD_DAYS * DAY_MS; });
      saveBoxes();
      SFX.softClick();
      renderBox();
      showToast('已延长保留 30 天', null);
    };

    document.querySelectorAll('[data-rescue-box]').forEach(btn => {
      btn.onclick = () => {
        const bid = btn.getAttribute('data-rescue-box');
        const idx = Number(btn.getAttribute('data-rescue-idx'));
        const entry = state.boxes.find(e => e.id === bid);
        if (!entry || !entry.items[idx]) return;
        const it = entry.items[idx];
        entry.items.splice(idx, 1);
        if (it.bmId) {
          const b = bmById(it.bmId);
          if (b) b.status = 'kept';
          if (state.session) {
            const si = state.session.items.find(x => x.uid === it.bmId);
            if (si) si.status = 'kept';
          }
          saveBm();
        }
        if (state.session) {
          const si = state.session.items.find(x => x.uid === (it.sessionUid || ''));
          if (si) si.status = 'kept';
        }
        state.boxes = state.boxes.filter(e => e.items.length > 0);
        saveBoxes();
        SFX.keep();
        renderBox();
        showToast('已恢复该内容', null);
      };
    });

    const simBtn = document.getElementById('simExpireBtn');
    if (simBtn) simBtn.onclick = () => {
      state.prefs.simOffset = (Number(state.prefs.simOffset) || 0) + COLD_DAYS * DAY_MS;
      savePrefs();
      SFX.softClick();
      renderBox();
    };
    const resetTimeBtn = document.getElementById('resetTimeBtn');
    if (resetTimeBtn) resetTimeBtn.onclick = () => {
      state.prefs.simOffset = 0;
      savePrefs();
      renderBox();
      showToast('已恢复当前时间', null);
    };
  }

  function cleanupClearedInSession(entries) {
    if (!state.session) return;
    const uids = new Set();
    entries.forEach(e => e.items.forEach(it => {
      if (it.sessionUid) uids.add(it.sessionUid);
      if (it.bmId) uids.add(it.bmId);
    }));
    state.session.items.forEach(it => {
      if ((uids.has(it.uid) || uids.has(it.bmId)) && it.status === 'cold') it.status = 'cleared';
    });
  }

  /* ================= 导出、导入与弹层 ================= */
  function exportBookmarks() {
    if (!state.bmItems.length) { showToast('还没有载入书签，先导入或试试演示书签', null); return; }
    const html = buildExportHTML(state.bmItems);
    const d = new Date(now());
    const stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    downloadText('松手-清爽书签-' + stamp + '.html', html, 'text/html;charset=utf-8');
    showToast('已下载新书签文件，去浏览器「导入书签」即可', null);
  }

  function handleBmFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const parsed = parseBookmarksHTML(text);
      if (!parsed.length) {
        showToast('没在这个文件里读到书签链接，请确认是浏览器导出的书签 HTML', null);
        return;
      }
      loadParsedBookmarks(parsed, file.name);
    };
    reader.readAsText(file, 'utf-8');
  }

  function loadParsedBookmarks(parsed, label) {
    if (state.bmItems.length && bmStats().desk !== state.bmItems.length) {
      if (!window.confirm('导入新书签会替换当前暂存中的书签列表（暂存箱中的内容不受影响）。是否继续？')) return;
    }
    state.bmItems = clusterBookmarks(parsed);
    saveBm();
    buildBookmarkSession();
    state.screen = 'work';
    state.prefs.simOffset = 0;
    savePrefs();
    renderWork();
    showToast('已导入 ' + state.bmItems.length + ' 条书签', null);
  }

  function openSheet(html) {
    hideToast();
    state.sheetOpen = true;
    document.getElementById('sheetBody').innerHTML = '<div class="sheet-handle"></div>' + html +
      '<div style="text-align:center;margin-top:18px"><button type="button" class="btn btn-primary" id="closeSheetBtn" style="padding:10px 28px">知道了</button></div>';
    document.getElementById('sheetBackdrop').classList.add('open');
    document.getElementById('closeSheetBtn').onclick = closeSheet;
  }
  function closeSheet() {
    state.sheetOpen = false;
    document.getElementById('sheetBackdrop').classList.remove('open');
    try { if (document.activeElement && typeof document.activeElement.blur === 'function') document.activeElement.blur(); } catch (e) {}
  }

  function openExportGuide() {
    openSheet(`<h3>怎么导出浏览器书签？</h3>
      <p>导出的是一份标准 <strong>.html</strong> 文件，你的原收藏夹不会有任何改动。</p>
      <ul>
        <li><strong>Chrome / Edge（电脑）</strong>：按 <strong>Ctrl + Shift + O</strong>（Mac 是 ⌘ + Option + B）打开书签管理器 → 点右上角「⋮」→ <strong>导出书签</strong>。</li>
        <li><strong>Safari（Mac）</strong>：顶部菜单「文件」→ <strong>导出书签…</strong>。</li>
        <li><strong>Firefox</strong>：按 <strong>Ctrl + Shift + O</strong> → 顶部「导入和备份」→ <strong>导出书签到 HTML</strong>。</li>
        <li><strong>想在手机上清理</strong>：在电脑导出 HTML 后，用微信「文件传输助手」或邮件发到手机，在本页点「选择书签 HTML 文件」选中它即可。</li>
      </ul>
      <p><strong>理完之后怎么装回去？</strong><br>在本页「导出干净书签 HTML」，然后在浏览器书签管理器里选择「导入书签」选中它。核对无误后，再手动删掉旧的混乱文件夹就好——主动权一直在你手里。</p>`);
  }

  function openAbout() {
    openSheet(`<h3>使用说明</h3>
      <p>「松手」用于整理浏览器书签或练习分类与筛选。核心原则是：<strong>先处理，不强迫分类</strong>。</p>
      <ol>
        <li><strong>方向键操作</strong>：← 丢掉、↑ 合并、→ 留下，Esc 结束。内置卡包默认按单张处理，点击下方「切换为整组处理」可以按组批量操作。长按方向键不会连续触发，防止误删。</li>
        <li><strong>30 天保留期</strong>：移除的内容先放入暂存箱保留 30 天，期间可以随时恢复或延长保留时间，到期后可集中清除。</li>
        <li><strong>书签本地导入导出</strong>：导入浏览器导出的 HTML 文件后，未处理的书签会原样保留；合并的内容在导出时会放入同一子文件夹，不丢失链接。</li>
        <li><strong>五声音阶测试</strong>：在单张处理模式下连续按 ← 丢掉卡片，音调会按五声音阶变化，顶部会显示当前连击数与音名。</li>
      </ol>
      <p class="fine-print">音效按钮（喇叭图标）控制全部声音开关；旁边的滑杆图标可分别开关粒子效果、连击音阶和两个计数显示。书签数据全程只在本地浏览器处理。</p>`);
  }

  function openFxSettings() {
    const fxRows = [
      ['fxParticles', '粒子碎屑与冲击波', '丢掉时纸屑和火星向左飞散，合并时向心聚拢后爆开', 'fxToggleParticles'],
      ['fxComboPitch', '连击五声音阶递进', '连续丢东西时音调一级级往上爬，并显示连击数', 'fxToggleCombo'],
      ['fxRemaining', '剩余总数实时往下掉', '顶部常驻「桌上剩余」，每处理一张实时往下减', 'fxToggleRemaining'],
      ['fxDroppedBig', '巨大「已卸下」猛跳计数', '顶部常驻琥珀色大数字，只报减掉的功劳', 'fxToggleDropped']
    ];
    openSheet(`<h3>效果开关</h3>
      <p style="margin:0 0 10px">以下四项效果可以独立开启或关闭，设置会自动保存在当前浏览器中。</p>
      <div class="fx-list">
        ${fxRows.map(([key, name, desc, id]) => `<div class="fx-row">
          <div class="fx-info"><div class="fx-name">${name}</div><div class="fx-desc">${desc}</div></div>
          <label class="switch"><input type="checkbox" id="${id}" data-fxkey="${key}" ${state.prefs[key] ? 'checked' : ''} aria-label="${name}"><span class="switch-track"></span></label>
        </div>`).join('')}
      </div>`);

    document.querySelectorAll('[data-fxkey]').forEach(input => {
      input.addEventListener('change', () => {
        const k = input.getAttribute('data-fxkey');
        state.prefs[k] = !!input.checked;
        savePrefs();
        const map = { fxRemaining: 'hudRemainingWrap', fxDroppedBig: 'hudDroppedWrap' };
        if (map[k]) {
          const el = document.getElementById(map[k]);
          if (el) el.hidden = !state.prefs[k];
        }
        if (k === 'fxComboPitch') updateComboBadge();
        SFX.softClick();
      });
    });
  }

  function showToast(text, actionLabel, actionFn) {
    clearTimeout(toastTimer);
    const t = document.getElementById('toast');
    document.getElementById('toastText').textContent = text;
    const btn = document.getElementById('toastAction');
    if (actionLabel && actionFn) {
      btn.style.display = '';
      btn.textContent = actionLabel;
      btn.onclick = () => { hideToast(); actionFn(); };
    } else {
      btn.style.display = 'none';
      btn.onclick = null;
    }
    t.classList.add('show');
    toastTimer = setTimeout(hideToast, actionLabel ? 4200 : 3200);
  }
  function hideToast() {
    clearTimeout(toastTimer);
    document.getElementById('toast').classList.remove('show');
  }

  function refreshSoundButtons() {
    ['soundToggleBtn', 'soundToggleWorkBtn'].forEach(id => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.dataset.sound = state.sound ? 'on' : 'off';
      btn.innerHTML = soundSvg(state.sound);
      btn.title = state.sound ? '关闭音效' : '开启音效';
      btn.setAttribute('aria-label', btn.title);
    });
  }

  function comboBadgeText() {
    const s = currentStreak();
    if (s < 2) return '';
    const noteObj = pentaNoteFor(s);
    return '连击 ×' + s + (noteObj ? ' · ' + noteObj.n : '');
  }

  function toggleSound() {
    state.sound = !state.sound;
    savePrefs();
    refreshSoundButtons();
    if (state.sound) { unlockAudio(); SFX.softClick(); }
    showToast(state.sound ? '音效已开启' : '音效已关闭', null);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  /* ================= 全局渲染与事件 ================= */
  function applyBodyMode(mode) {
    document.body.classList.remove('home-mode', 'work-mode', 'done-mode', 'box-mode');
    document.body.classList.add(mode + '-mode');
  }

  function render() {
    applyBodyMode(state.screen);
    if (state.screen !== 'work') hideToast();
    if (state.screen === 'home') { document.getElementById('app').innerHTML = renderHome(); bindHome(); }
    else if (state.screen === 'work') renderWork();
    else if (state.screen === 'done') renderDone(false);
    else if (state.screen === 'box') renderBox();
  }

  function bindHome() {
    document.querySelectorAll('[data-pack]').forEach(btn => {
      btn.onclick = () => {
        unlockAudio();
        buildPackSession(btn.getAttribute('data-pack'));
        state.screen = 'work';
        renderWork();
      };
    });
    document.getElementById('soundToggleBtn').onclick = () => { toggleSound(); };
    document.getElementById('fxSettingsHomeBtn').onclick = openFxSettings;
    document.getElementById('aboutBtn').onclick = openAbout;
    document.getElementById('aboutBtn2').onclick = openAbout;
    document.getElementById('exportGuideBtn').onclick = openExportGuide;

    document.getElementById('pickFileBtn').onclick = () => document.getElementById('bmFileInput').click();
    document.getElementById('demoBmBtn').onclick = () => { unlockAudio(); loadParsedBookmarks(parseBookmarksHTML(DEMO_BOOKMARK_HTML), '演示书签'); };

    const resumeBtn = document.getElementById('resumeBmBtn');
    if (resumeBtn) resumeBtn.onclick = () => { unlockAudio(); buildBookmarkSession(); state.screen = 'work'; renderWork(); };
    const expHome = document.getElementById('exportBmHomeBtn');
    if (expHome) expHome.onclick = exportBookmarks;

    const openBox = document.getElementById('openBoxBtn');
    if (openBox) openBox.onclick = () => { state.boxOpen = false; state.screen = 'box'; render(); };

    const dz = document.getElementById('importDropZone');
    ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('dragover'); }));
    dz.addEventListener('drop', (e) => {
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleBmFile(f);
    });
  }

  document.getElementById('bmFileInput').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    handleBmFile(f);
    e.target.value = '';
  });

  document.getElementById('sheetBackdrop').addEventListener('click', (e) => {
    if (e.target.id === 'sheetBackdrop') closeSheet();
  });

  const KEY_TO_BTN = { ArrowLeft: 'btnDrop', ArrowRight: 'btnKeep', ArrowUp: 'btnMerge' };

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (state.sheetOpen) { closeSheet(); return; }
      if (state.screen === 'work') { finishSession(false); return; }
      if (state.screen === 'done' || state.screen === 'box') { state.screen = 'home'; render(); return; }
      return;
    }
    if (state.sheetOpen || e.repeat) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (state.screen === 'work' && state.session) {
      if (KEY_TO_BTN[e.key]) {
        e.preventDefault();
        unlockAudio();
        const btnId = KEY_TO_BTN[e.key];
        pressKeyCap(btnId, true);
        if (btnId === 'btnDrop') actionDrop(true);
        else if (btnId === 'btnKeep') actionKeep(true);
        else actionMerge(true);
      }
      return;
    }

    if (state.screen === 'done' && e.key === 'Enter') {
      e.preventDefault();
      const cont = document.getElementById('continueSessionBtn');
      if (cont) cont.click(); else document.getElementById('goLiveBtn').click();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (KEY_TO_BTN[e.key]) releaseKeyCap(KEY_TO_BTN[e.key]);
  });
  window.addEventListener('blur', () => { Object.keys(KEY_TO_BTN).forEach(k => releaseKeyCap(KEY_TO_BTN[k])); });

  window.SongshouTest = {
    parseBookmarksHTML,
    buildExportHTML,
    clusterBookmarks,
    DEMO_BOOKMARK_HTML,
    getState: () => state,
    fxActiveCount: () => FX.activeCount(),
    currentStreak: () => currentStreak()
  };

  render();
