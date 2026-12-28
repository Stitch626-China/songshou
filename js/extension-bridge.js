'use strict';

/* 扩展模式桥接层：仅在 Chrome/Edge 扩展页面中（拥有 chrome.bookmarks 权限）激活。
   普通网页与 GitHub Pages 上不会加载执行任何读写浏览器书签的逻辑。 */
(function () {
  const isExt = (location.protocol === 'chrome-extension:') &&
    (typeof chrome !== 'undefined') && !!(chrome.bookmarks && chrome.storage && chrome.storage.local);
  if (!isExt) return;

  const STAGE_FOLDER_NAME = '松手暂存箱';
  const LS_STAGE_KEY = 'songshouStageFolderId';

  function bmGetTree() { return chrome.bookmarks.getTree(); }
  function bmGet(id) { return chrome.bookmarks.get(id); }
  function bmMove(id, dest) { return chrome.bookmarks.move(id, dest); }
  function bmRemove(id) { return chrome.bookmarks.remove(id); }
  function bmCreate(props) { return chrome.bookmarks.create(props); }

  function getBarNode(tree) {
    const root = tree && tree[0];
    if (!root || !root.children || !root.children.length) return null;
    return root.children.find(n => n.folderType === 'bookmarks-bar') || root.children[0];
  }

  async function findExistingStageId() {
    try {
      const saved = await chrome.storage.local.get(LS_STAGE_KEY);
      const cachedId = saved && saved[LS_STAGE_KEY];
      if (cachedId) {
        try {
          const nodes = await bmGet(cachedId);
          if (nodes && nodes[0] && !nodes[0].url) return nodes[0].id;
        } catch (e) { /* 缓存文件夹已被用户删除，重新查找 */ }
      }
      const tree = await bmGetTree();
      const bar = getBarNode(tree);
      if (!bar || !bar.children) return null;
      const found = bar.children.find(n => !n.url && n.title === STAGE_FOLDER_NAME);
      return found ? found.id : null;
    } catch (e) {
      return null;
    }
  }

  async function getOrCreateStageFolder() {
    const existing = await findExistingStageId();
    if (existing) return existing;
    const tree = await bmGetTree();
    const bar = getBarNode(tree);
    if (!bar) throw new Error('未找到浏览器书签栏根目录');
    const created = await bmCreate({ parentId: bar.id, title: STAGE_FOLDER_NAME });
    await chrome.storage.local.set({ [LS_STAGE_KEY]: created.id });
    return created.id;
  }

  async function getSafeParentId(preferredId) {
    if (preferredId) {
      try {
        const nodes = await bmGet(preferredId);
        if (nodes && nodes[0] && !nodes[0].url) return nodes[0].id;
      } catch (e) { /* 原文件夹已删除则回退到书签栏 */ }
    }
    const tree = await bmGetTree();
    const bar = getBarNode(tree);
    return bar ? bar.id : '1';
  }

  function domainOf(u) {
    try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return '书签'; }
  }

  function normalizeUrl(u) {
    try {
      const url = new URL(u);
      url.hash = '';
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'spm', 'from', 'share_token', 'vd_source'].forEach(k => {
        url.searchParams.delete(k);
      });
      let s = url.toString();
      if (s.endsWith('/')) s = s.slice(0, -1);
      return s;
    } catch (e) {
      return String(u || '').trim().toLowerCase();
    }
  }

  // 扫描全部书签（跳过“松手暂存箱”子树，已经在暂存里的不再重复端上桌）
  async function scanAllBookmarks() {
    const tree = await bmGetTree();
    const stageId = await findExistingStageId();
    const folderMap = new Map();
    const leaves = [];

    function walk(node, pathTitles, inStage) {
      const hereInStage = inStage || (stageId && node.id === stageId);
      if (node.children) {
        const nextPath = node.id === '0' ? pathTitles : pathTitles.concat(node.title || '未命名文件夹');
        const fullPath = nextPath.join(' / ');
        folderMap.set(node.id, {
          id: node.id,
          title: node.title || '未命名文件夹',
          path: fullPath,
          count: node.children.filter(c => !!c.url).length,
          inStage: hereInStage
        });
        node.children.forEach(c => walk(c, nextPath, hereInStage));
      } else if (node.url && !hereInStage) {
        const parentInfo = folderMap.get(node.parentId);
        leaves.push({
          id: node.id,
          parentId: node.parentId,
          title: node.title || node.url,
          url: node.url,
          dateAdded: Number(node.dateAdded || Date.now()),
          folderTitle: parentInfo ? parentInfo.title : '收藏夹',
          folderPath: parentInfo ? parentInfo.path : '收藏夹'
        });
      }
    }
    tree.forEach(n => walk(n, [], false));

    const folderList = Array.from(folderMap.values())
      .filter(f => !f.inStage && f.count > 0 && f.title)
      .sort((a, b) => b.count - a.count);

    return { leaves, folderList, stageId };
  }

  function findDuplicates(leaves) {
    const groups = new Map();
    leaves.forEach(b => {
      const key = normalizeUrl(b.url);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(b);
    });
    const dupGroups = [];
    groups.forEach(list => {
      if (list.length >= 2) {
        list.sort((a, b) => a.dateAdded - b.dateAdded); // 最早收藏的原配排第一
        dupGroups.push(list);
      }
    });
    // 副本数量最多的组优先端上来
    dupGroups.sort((a, b) => b.length - a.length);
    return dupGroups;
  }

  function toSessionItem(b, stackId, extraTags) {
    return {
      uid: 'ext_' + b.id + '_' + stackId,
      extBmId: b.id,
      bmId: null,
      origParentId: b.parentId,
      origFolderTitle: b.folderTitle || '收藏夹',
      title: b.title,
      url: b.url,
      source: domainOf(b.url),
      year: b.dateAdded ? new Date(b.dateAdded).getFullYear() : null,
      tags: extraTags || [b.folderTitle || '书签'],
      manualTags: [],
      note: '',
      stackId: stackId,
      status: 'desk',
      mergeGroup: null
    };
  }

  function makeExtSession(mode, title, items, extMode, singleMode) {
    state.session = {
      mode: 'ext',
      extMode: extMode,
      singleMode: !!singleMode,
      title: title,
      items: items,
      initialIds: new Set(items.map(i => i.uid)),
      expandedStackId: null,
      peek: false,
      stickerOpen: false,
      dwellLog: []
    };
    undoStack = [];
  }

  async function moveItemsToStage(items) {
    if (!items || !items.length) return;
    try {
      const stageId = await getOrCreateStageFolder();
      await Promise.allSettled(items.map(async (it) => {
        const realId = it.extBmId || it;
        const origParent = it.origParentId || null;
        if (!realId) return;
        await bmMove(realId, { parentId: stageId });
        it._lastKnownStage = true;
        it._lastOrigParent = origParent;
      }));
    } catch (e) {
      showToast('写入浏览器书签失败：' + (e && e.message ? e.message : '权限不足'), null);
    }
  }

  async function restoreRealBookmark(rawItem) {
    const realId = rawItem.extBmId || rawItem.id;
    if (!realId) return;
    try {
      const targetParent = await getSafeParentId(rawItem.origParentId || rawItem._lastOrigParent);
      await bmMove(realId, { parentId: targetParent });
    } catch (e) { /* 该书签可能已被用户在浏览器里手动删除 */ }
  }

  async function removeRealBookmarks(entries) {
    const ids = [];
    (entries || []).forEach(e => (e.items || []).forEach(it => {
      const rid = it.extBmId;
      if (rid && ids.indexOf(rid) === -1) ids.push(rid);
    }));
    await Promise.allSettled(ids.map(id => bmRemove(id).catch(() => null)));
  }

  function toBoxItem(it) {
    return {
      title: it.title, url: it.url || '', source: it.source, year: it.year, tags: clone(it.tags || []),
      bmId: null, extBmId: it.extBmId || null, origParentId: it.origParentId || null,
      origFolderTitle: it.origFolderTitle || '', sessionUid: it.uid
    };
  }

  // ---------- 覆写 core 动作以挂钩真实浏览器 API ----------
  const origActionDrop = actionDrop;
  const origActionKeep = actionKeep;
  const origActionMerge = actionMerge;
  const origDoUndo = doUndo;

  actionDrop = function (bypassLock) {
    if (!state.session || state.session.mode !== 'ext') { origActionDrop(bypassLock); return; }
    flyAndApply('left', (unit) => {
      const itemsCopy = unit.items.slice();
      state.boxes.push({
        id: uid('box'), createdAt: now(), dueAt: now() + COLD_DAYS * DAY_MS,
        label: state.session.title, items: unit.items.map(toBoxItem)
      });
      unit.items.forEach(it => { it.status = 'cold'; });
      moveItemsToStage(itemsCopy);
    }, SFX.drop, '已移入浏览器的「松手暂存箱」（30 天内可恢复）', '移入暂存箱', 'drop', bypassLock);
  };

  actionKeep = function (bypassLock) {
    if (!state.session || state.session.mode !== 'ext') { origActionKeep(bypassLock); return; }
    const u = getCurrentUnit();
    const msg = u && u.type === 'stack' ? '本组已保留' : '已保留这张';
    flyAndApply('right', (unit) => {
      unit.items.forEach(it => { it.status = 'kept'; });
    }, SFX.keep, msg, '留下', 'keep', bypassLock);
  };

  actionMerge = function (bypassLock) {
    if (!state.session || state.session.mode !== 'ext') { origActionMerge(bypassLock); return; }
    if (state.session.extMode === 'duplicates') {
      extDedupMerge(bypassLock);
      return;
    }
    SFX.disabled();
    showToast('真实书签之间不强行合并；重复链接请用首页「清理重复书签」', null);
  };

  function extDedupMerge(bypassLock) {
    const unit = getCurrentUnit();
    if (!unit) return;
    flyAndApply('merge', (u) => {
      const keepOne = u.items[0];
      const copies = u.items.slice(1);
      keepOne.status = 'kept';
      if (!copies.length) return;
      state.boxes.push({
        id: uid('box'), createdAt: now(), dueAt: now() + COLD_DAYS * DAY_MS,
        label: '重复书签去重（保留最早 1 条）', items: copies.map(toBoxItem)
      });
      copies.forEach(it => { it.status = 'cold'; });
      state.session.extMergeGroups = (state.session.extMergeGroups || 0) + 1;
      state.session.extMergedCount = (state.session.extMergedCount || 0) + copies.length;
      moveItemsToStage(copies);
    }, SFX.merge, '已去重：保留最早 1 条，其余副本移入暂存箱', '去重留一', 'merge', bypassLock);
  }

  // 撤销时把刚移进暂存箱的真实书签也移回原文件夹
  doUndo = function () {
    const boxesBefore = clone(state.boxes);
    origDoUndo();
    const idsAfter = new Set(state.boxes.map(b => b.id));
    const removedBoxes = boxesBefore.filter(b => !idsAfter.has(b.id));
    const restoreItems = [];
    removedBoxes.forEach(b => b.items.forEach(it => { if (it.extBmId) restoreItems.push(it); }));
    if (restoreItems.length) {
      Promise.all(restoreItems.map(restoreRealBookmark)).then(() => {
        if (state.screen === 'box') renderBox();
      });
    }
  };

  // 结算页统计合并项接入去重组数
  const origComputeSettlement = computeSettlement;
  computeSettlement = function () {
    const base = origComputeSettlement();
    if (state.session && state.session.mode === 'ext' && state.session.extMergeGroups) {
      base.mergeGroupsCount += state.session.extMergeGroups;
      base.mergedCardsCount += (state.session.extMergedCount || 0);
    }
    return base;
  };

  // ---------- 渲染扩展首页面板与工作台标签 ----------
  const origRenderHome = renderHome;
  renderHome = function () {
    let html = origRenderHome();
    // 扩展模式下把 HTML 文件导入底座收起来（保留 DOM 供原有绑定不报错，只在隐藏备份入口使用）
    html = html.replace('class="import-card import-dock" id="importDropZone"', 'class="import-card import-dock" id="importDropZone" style="display:none"');
    const cs = coldSummary();
    const panel = `<div class="ext-direct-card">
      <div class="ext-direct-head">
        <div class="ext-direct-title"><span class="ext-dot"></span>浏览器书签直连已开启<span class="ext-direct-sub">直接读写本机书签 · 不经过服务器 · 无需导出文件</span></div>
        <button type="button" class="btn" id="extOpenBoxBtn">查看暂存箱（${cs.total} 件）</button>
      </div>
      <div class="ext-entry-grid">
        <button type="button" class="ext-entry" id="extDupBtn">
          <div class="ext-entry-name">清理重复书签</div>
          <div class="ext-entry-desc" id="extDupSub">正在扫描收藏夹中的重复链接…</div>
          <div class="ext-entry-cta">开始去重 →</div>
        </button>
        <button type="button" class="ext-entry" id="extOldBtn">
          <div class="ext-entry-name">整理陈年书签</div>
          <div class="ext-entry-desc" id="extOldSub">正在读取最早收藏的书签…</div>
          <div class="ext-entry-cta">开始整理 →</div>
        </button>
        <button type="button" class="ext-entry" id="extFolderBtn">
          <div class="ext-entry-name">按文件夹整理</div>
          <div class="ext-entry-desc" id="extFolderSub">选择一个收藏夹文件夹，逐条清理里面的书签</div>
          <div class="ext-entry-cta">选择文件夹 →</div>
        </button>
      </div>
    </div>`;
    html = html.replace('<div class="section-head"><h2>内置卡包</h2>', panel + '<div class="section-head"><h2>内置卡包（练习模式，不影响真实书签）</h2>');
    return html;
  };

  async function startExtDuplicates() {
    unlockAudio();
    hideToast();
    const scan = await scanAllBookmarks();
    const dups = findDuplicates(scan.leaves);
    if (!dups.length) {
      showToast('太好了，收藏夹里没有发现重复链接', null);
      return;
    }
    const items = [];
    dups.forEach((group, gi) => {
      const sid = 'dup_g' + gi;
      group.forEach(b => items.push(toSessionItem(b, sid, ['重复链接'])));
    });
    makeExtSession('duplicates', '清理重复书签', items, 'duplicates', false);
    state.screen = 'work';
    renderWork();
  }

  async function startExtOld() {
    unlockAudio();
    hideToast();
    const scan = await scanAllBookmarks();
    const sorted = scan.leaves.slice().sort((a, b) => a.dateAdded - b.dateAdded);
    if (!sorted.length) { showToast('浏览器书签是空的', null); return; }
    // 优先取最早的一批（最多 240 条端上桌），按收藏年份分组
    const earliest = sorted.slice(0, 240);
    const byYear = new Map();
    earliest.forEach(b => {
      const y = new Date(b.dateAdded).getFullYear();
      if (!byYear.has(y)) byYear.set(y, []);
      byYear.get(y).push(b);
    });
    const items = [];
    byYear.forEach((list, y) => {
      // 每年切成每 6 张一组，保证桌面一摞一摞处理
      for (let i = 0; i < list.length; i += 6) {
        const chunk = list.slice(i, i + 6);
        const sid = 'old_' + y + '_' + Math.floor(i / 6);
        chunk.forEach(b => items.push(toSessionItem(b, sid, [y + ' 年', b.folderTitle])));
      }
    });
    makeExtSession('old', '整理陈年书签', items, 'old', true);
    state.screen = 'work';
    renderWork();
  }

  function openFolderPicker(folders) {
    const top = folders.slice(0, 40);
    openSheet(`<h3>选择一个收藏夹文件夹</h3>
      <p style="margin-bottom:12px">只会整理所选文件夹里的书签，子文件夹暂不展开。点「松手暂存箱」以外的文件夹开始：</p>
      <div class="ext-folder-list">
        ${top.map(f => `<button type="button" class="ext-folder-row" data-ext-folder="${esc(f.id)}">
          <span class="ext-folder-title">${esc(f.path)}</span>
          <span class="ext-folder-count">${f.count} 条</span>
        </button>`).join('')}
      </div>`);
    document.querySelectorAll('[data-ext-folder]').forEach(btn => {
      btn.onclick = async () => {
        const fid = btn.getAttribute('data-ext-folder');
        closeSheet();
        const scan = await scanAllBookmarks();
        const info = scan.folderList.find(f => f.id === fid);
        const leaves = scan.leaves.filter(l => l.parentId === fid);
        if (!leaves.length) { showToast('该文件夹下没有直接收藏的书签链接', null); return; }
        const sid = 'folder_' + fid;
        const items = leaves.map(b => toSessionItem(b, sid, [b.folderTitle]));
        makeExtSession('folder', '文件夹：' + (info ? info.title : ''), items, 'folder', true);
        state.screen = 'work';
        renderWork();
      };
    });
  }

  const origBindHome = bindHome;
  bindHome = function () {
    origBindHome();
    const dupBtn = document.getElementById('extDupBtn');
    if (!dupBtn) return;
    dupBtn.onclick = () => { startExtDuplicates(); };
    document.getElementById('extOldBtn').onclick = () => { startExtOld(); };
    document.getElementById('extFolderBtn').onclick = async () => {
      unlockAudio();
      const scan = await scanAllBookmarks();
      if (!scan.folderList.length) { showToast('没有找到含书签的文件夹', null); return; }
      openFolderPicker(scan.folderList);
    };
    document.getElementById('extOpenBoxBtn').onclick = () => {
      state.boxOpen = false;
      state.screen = 'box';
      render();
    };
    // 后台扫描一次填充副标题统计（原地更新文字，不重绘页面）
    scanAllBookmarks().then(scan => {
      const dups = findDuplicates(scan.leaves);
      const dupSub = document.getElementById('extDupSub');
      if (dupSub) {
        if (!dups.length) dupSub.textContent = '当前已扫描 ' + scan.leaves.length + ' 条书签，未发现重复链接';
        else {
          const extra = dups.reduce((n, g) => n + (g.length - 1), 0);
          dupSub.textContent = '发现 ' + dups.length + ' 组重复链接，多出 ' + extra + ' 条重复项可清理';
        }
      }
      const oldSub = document.getElementById('extOldSub');
      if (oldSub) {
        if (!scan.leaves.length) oldSub.textContent = '当前收藏夹为空';
        else {
          const oldest = scan.leaves.reduce((min, b) => Math.min(min, b.dateAdded), Infinity);
          const y = new Date(oldest).getFullYear();
          oldSub.textContent = '共 ' + scan.leaves.length + ' 条书签，最早一条收藏于 ' + y + ' 年，从最早的开始理';
        }
      }
    }).catch(() => {
      const dupSub = document.getElementById('extDupSub');
      if (dupSub) dupSub.textContent = '读取书签失败，请检查扩展的书签权限';
    });
  };

  // 工作台按钮文案与标签适配去重场景
  const origRenderWork = renderWork;
  renderWork = function () {
    origRenderWork();
    if (!state.session || state.session.mode !== 'ext') return;
    if (state.session.extMode === 'duplicates') {
      const mergeName = document.querySelector('#btnMerge .keycap__name');
      if (mergeName) mergeName.textContent = '去重留一';
      const dropName = document.querySelector('#btnDrop .keycap__name');
      if (dropName) dropName.textContent = unitLabelForDupDrop();
      const keepName = document.querySelector('#btnKeep .keycap__name');
      if (keepName) keepName.textContent = '全部保留';
      const unitCountEl = document.querySelector('.unit-count');
      if (unitCountEl && !state.session.singleMode) unitCountEl.textContent = '重复链接组';
      const kh = document.querySelector('.key-hints');
      if (kh) kh.textContent = state.session.singleMode ? '← 丢掉 · → 留下 · Esc 结束' : '← 整组丢掉 · ↑ 去重留一 · → 全部保留 · Esc 结束';
    }
    const u = getCurrentUnit();
    if (u && u.items[0] && u.items[0].url && !document.getElementById('extCardUrl')) {
      const main = document.getElementById('activeCard');
      if (main) {
        const urlDiv = document.createElement('div');
        urlDiv.id = 'extCardUrl';
        urlDiv.className = 'stack-url';
        urlDiv.style.wordBreak = 'break-all';
        urlDiv.textContent = u.items[0].url;
        const anchor = main.querySelector('.stack-more') || main.querySelector('.stack-quote');
        if (anchor) main.insertBefore(urlDiv, anchor);
        else main.appendChild(urlDiv);
      }
    }
    const stickerBtn = document.getElementById('toggleStickerBtn');
    if (stickerBtn) stickerBtn.style.display = 'none';
  };

  function unitLabelForDupDrop() {
    return state.session.singleMode ? '丢掉这张' : '整组丢掉';
  }

  // 结算页微调去重副标
  const origRenderDone = renderDone;
  renderDone = function (autoFinished) {
    origRenderDone(autoFinished);
    if (state.session && state.session.mode === 'ext' && state.session.extMergedCount) {
      const notes = document.querySelectorAll('.stat-note');
      if (notes[1]) notes[1].textContent = '清理了 ' + state.session.extMergedCount + ' 个重复副本';
      const doneSub = document.querySelector('.done-sub');
      if (doneSub) doneSub.textContent = '清理掉的书签已移入浏览器书签栏的「松手暂存箱」，30 天内可恢复。';
    }
  };

  // 暂存箱页面：接入真实浏览器 remove / move 操作
  const origRenderBox = renderBox;
  renderBox = function () {
    origRenderBox();
    const clearExpiredBtn = document.getElementById('clearExpiredBtn');
    if (clearExpiredBtn) {
      const origHandler = clearExpiredBtn.onclick;
      clearExpiredBtn.onclick = async () => {
        if (clearExpiredBtn.disabled) return;
        clearExpiredBtn.disabled = true;
        const expired = coldSummary().expiredEntries;
        await removeRealBookmarks(expired);
        origHandler();
      };
    }
    const clearAllBoxBtn = document.getElementById('clearAllBoxBtn');
    if (clearAllBoxBtn) {
      const origHandler = clearAllBoxBtn.onclick;
      clearAllBoxBtn.onclick = async () => {
        if (clearAllBoxBtn.disabled) return;
        clearAllBoxBtn.disabled = true;
        await removeRealBookmarks(state.boxes.slice());
        origHandler();
      };
    }
    document.querySelectorAll('.rescue-btn').forEach(btn => {
      const origHandler = btn.onclick;
      btn.onclick = async () => {
        if (btn.disabled) return;
        btn.disabled = true;
        const bid = btn.getAttribute('data-rescue-box');
        const idx = Number(btn.getAttribute('data-rescue-idx'));
        const entry = state.boxes.find(e => e.id === bid);
        const it = entry && entry.items[idx];
        if (it && it.extBmId) await restoreRealBookmark(it);
        origHandler();
      };
    });
  };

  // 暴露给自动化测试与调试（方便在扩展页面里直接验证 chrome.bookmarks 读写结果）
  window.SongshouExt = {
    isExtension: true,
    STAGE_FOLDER_NAME,
    normalizeUrl,
    findDuplicates,
    scanAllBookmarks,
    getOrCreateStageFolder,
    startExtDuplicates,
    startExtOld
  };

  // 首次加载时重绘首页，挂上扩展面板
  render();
})();
