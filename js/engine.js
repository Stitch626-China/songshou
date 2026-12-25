'use strict';
/* ================= 音效与震动（立体声 + 低音下潜 + 五声连击） ================= */
  let audioCtx = null;
  let noiseBuf = null;
  let masterGain = null;
  let compressor = null;
  const PENTA = [
    { f: 523.25, n: 'C5' }, { f: 587.33, n: 'D5' }, { f: 659.25, n: 'E5' }, { f: 783.99, n: 'G5' }, { f: 880.00, n: 'A5' },
    { f: 1046.50, n: 'C6' }, { f: 1174.66, n: 'D6' }, { f: 1318.51, n: 'E6' }, { f: 1567.98, n: 'G6' },
    { f: 1318.51, n: 'E6' }, { f: 1174.66, n: 'D6' }, { f: 1046.50, n: 'C6' }, { f: 880.00, n: 'A5' },
    { f: 1046.50, n: 'C6' }, { f: 1174.66, n: 'D6' }, { f: 1318.51, n: 'E6' }
  ];
  function pentaNoteFor(st) {
    return (st >= 2) ? PENTA[(st - 2) % PENTA.length] : null;
  }
  let streak = 0;
  let lastDropAt = 0;

  function unlockAudio() {
    if (!state.sound) return;
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.82;
        compressor = audioCtx.createDynamicsCompressor();
        compressor.threshold.value = -15;
        compressor.knee.value = 12;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.18;
        masterGain.connect(compressor).connect(audioCtx.destination);
        const len = Math.floor(audioCtx.sampleRate * 0.8);
        noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) {}
  }

  function routeAudio(node, pan) {
    if (pan && audioCtx.createStereoPanner) {
      const p = audioCtx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      node.connect(p).connect(masterGain || audioCtx.destination);
    } else {
      node.connect(masterGain || audioCtx.destination);
    }
  }

  function tone(freqStart, freqEnd, dur, type, gainVal, delay, pan, swell) {
    if (!state.sound || !audioCtx || audioCtx.state !== 'running') return;
    const t0 = audioCtx.currentTime + (delay || 0);
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
    if (freqEnd && freqEnd !== freqStart) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    if (swell) {
      g.gain.linearRampToValueAtTime(gainVal || 0.08, t0 + dur * 0.82);
      g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    } else {
      g.gain.exponentialRampToValueAtTime(gainVal || 0.08, t0 + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    }
    osc.connect(g);
    routeAudio(g, pan || 0);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function noiseBurst(dur, fStart, fEnd, q, gainVal, delay, pan, swell) {
    if (!state.sound || !audioCtx || audioCtx.state !== 'running' || !noiseBuf) return;
    const t0 = audioCtx.currentTime + (delay || 0);
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q || 1.2;
    filter.frequency.setValueAtTime(fStart, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, fEnd), t0 + dur);
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    if (swell) {
      g.gain.linearRampToValueAtTime(gainVal || 0.15, t0 + dur * 0.88);
      g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    } else {
      g.gain.exponentialRampToValueAtTime(gainVal || 0.15, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    }
    src.connect(filter).connect(g);
    routeAudio(g, pan || 0);
    src.start(t0);
    src.stop(t0 + dur + 0.03);
  }

  function currentStreak() {
    return (performance.now() - lastDropAt < 1650) ? streak : 0;
  }

  function resetStreak() {
    streak = 0;
    updateComboBadge();
  }

  function updateComboBadge() {
    const el = document.getElementById('comboBadge');
    if (!el) return;
    const s = currentStreak();
    if (state.prefs.fxComboPitch && s >= 2) {
      el.hidden = false;
      const pn = pentaNoteFor(s);
      el.textContent = '连击 ×' + s + (pn ? ' · ' + pn.n : '');
    } else {
      el.hidden = true;
    }
  }

  const SFX = {
    drop() {
      const nowT = performance.now();
      streak = (nowT - lastDropAt < 1650) ? streak + 1 : 1;
      lastDropAt = nowT;
      // 撕纸声 + 剪刀高频瞬态 + 胸腔低音下潜
      noiseBurst(0.16, 3800, 620, 2.1, 0.26, 0, -0.55);
      tone(2900, 1500, 0.024, 'square', 0.028, 0, -0.5);
      tone(128, 36, 0.3, 'sine', 0.34, 0.008, -0.3);
      if (state.prefs.fxComboPitch && streak >= 2) {
        const pn = pentaNoteFor(streak);
        const f = pn ? pn.f : 523.25;
        tone(f, f, 0.3, 'triangle', 0.13, 0.025, -0.15 + Math.min(0.4, streak * 0.06));
        tone(f * 2, f * 2, 0.18, 'sine', 0.045, 0.025, -0.1);
      }
      vibrate(14);
    },
    keep() {
      resetStreak();
      noiseBurst(0.025, 3400, 2100, 4, 0.12, 0, 0.45);
      noiseBurst(0.038, 1500, 800, 3, 0.13, 0.026, 0.45);
      tone(587.33, 440, 0.075, 'triangle', 0.065, 0, 0.4);
      vibrate(9);
    },
    merge() {
      resetStreak();
      noiseBurst(0.14, 340, 2800, 2.2, 0.18, 0, 0, true);
      tone(115, 40, 0.26, 'sine', 0.32, 0.12, 0);
      noiseBurst(0.042, 3000, 1300, 3, 0.16, 0.12, 0);
      tone(130.81, 130.81, 0.78, 'triangle', 0.048, 0.13, -0.12);
      tone(196.00, 196.00, 0.82, 'triangle', 0.042, 0.135, 0.12);
      tone(261.63, 261.63, 0.9, 'sine', 0.04, 0.14, 0);
      tone(329.63, 329.63, 0.95, 'sine', 0.03, 0.15, 0);
      vibrate([10, 24, 18]);
    },
    tag() { tone(980, 780, 0.03, 'sine', 0.05); },
    disabled() { tone(170, 115, 0.09, 'sine', 0.09); vibrate(6); },
    seal() {
      resetStreak();
      noiseBurst(1.2, 900, 170, 0.8, 0.05, 0, 0, false);
      tone(65.41, 65.0, 2.4, 'sine', 0.08, 0.05);
      tone(98.00, 97.5, 2.4, 'sine', 0.055, 0.08);
      tone(130.81, 130.4, 2.3, 'sine', 0.05, 0.12);
      tone(164.81, 164.3, 2.3, 'sine', 0.035, 0.18);
      vibrate(20);
    },
    clearBox() {
      noiseBurst(0.36, 2400, 260, 1, 0.22);
      tone(280, 78, 0.3, 'sine', 0.14, 0.03);
      tone(523.25, 523.25, 1.1, 'sine', 0.035, 0.2);
      vibrate([14, 30, 22]);
    },
    softClick() { tone(680, 520, 0.035, 'sine', 0.035); }
  };
  function vibrate(p) {
    try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {}
  }

  /* ================= 全屏粒子与冲击波画布 ================= */
  const FX = (function () {
    const canvas = document.getElementById('fxCanvas');
    const ctx = canvas ? canvas.getContext('2d') : null;
    let W = window.innerWidth, H = window.innerHeight, dpr = 1;
    let items = [];
    let rafId = null;
    let lastT = 0;
    const timers = new Set();

    function resize() {
      if (!canvas || !ctx) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    function later(fn, ms) {
      const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
      timers.add(id);
    }

    function cardRect() {
      const el = document.getElementById('activeCard');
      if (el) return el.getBoundingClientRect();
      return { left: W / 2 - 120, top: H / 2 - 100, width: 240, height: 200, right: W / 2 + 120, bottom: H / 2 + 100 };
    }

    function pulseZone(kind) {
      const id = kind === 'drop' ? 'dropZone' : (kind === 'keep' ? 'keepZone' : null);
      if (!id) return;
      const z = document.getElementById(id);
      if (z) {
        z.classList.add('zone-hit');
        later(() => z.classList.remove('zone-hit'), 380);
      }
    }

    function shakeStage() {
      const st = document.getElementById('cardStack');
      if (!st) return;
      st.classList.remove('stage-shake');
      void st.offsetWidth;
      st.classList.add('stage-shake');
    }

    function addRing(x, y, color, maxR, lw) {
      items.push({ kind: 'ring', x, y, r: 12, maxR: maxR || 260, color, life: 1, decay: 0.045, lw: lw || 3 });
    }

    function addShard(x, y, vx, vy, color, w, h) {
      items.push({ kind: 'shard', x, y, vx, vy, g: 0.34, drag: 0.985, rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.35, flip: Math.random() * 6, vf: 0.22 + Math.random() * 0.2, color, w: w || (6 + Math.random() * 10), h: h || (4 + Math.random() * 6), life: 1, decay: 0.011 + Math.random() * 0.008 });
    }

    function addSpark(x, y, vx, vy, color, lw) {
      items.push({ kind: 'spark', x, y, vx, vy, g: 0.14, drag: 0.975, color, lw: lw || 2, life: 1, decay: 0.022 + Math.random() * 0.015 });
    }

    function drop() {
      pulseZone('drop');
      if (!state.prefs.fxParticles) return;
      const r = cardRect();
      const colors = ['#F5F4EE', '#F5F4EE', '#FF6B57', '#FFAA45', '#C9CDD4'];
      for (let i = 0; i < 46; i++) {
        addShard(r.left + Math.random() * r.width * 0.55, r.top + Math.random() * r.height * 0.7, -(5 + Math.random() * 18), -8 + Math.random() * 14, colors[i % colors.length]);
      }
      for (let i = 0; i < 26; i++) {
        addSpark(r.left + Math.random() * 40, r.top + r.height * (0.2 + Math.random() * 0.6), -(8 + Math.random() * 18), -5 + Math.random() * 10, i % 2 ? '#FF8A45' : '#FF5A45', 2.2);
      }
      const ringX = Math.max(90, r.left - 80);
      addRing(ringX, r.top + r.height * 0.45, '255,107,87', 300, 3.5);
      ensureLoop();
    }

    function keep() {
      pulseZone('keep');
      if (!state.prefs.fxParticles) return;
      const r = cardRect();
      for (let i = 0; i < 26; i++) {
        addSpark(r.right - Math.random() * 40, r.top + Math.random() * r.height * 0.7, 6 + Math.random() * 15, -6 + Math.random() * 11, i % 2 ? '#F2F2EF' : '#FFAA45', 2);
      }
      for (let i = 0; i < 14; i++) {
        addShard(r.right - 30, r.top + Math.random() * r.height * 0.6, 5 + Math.random() * 12, -6 + Math.random() * 9, '#F5F4EE');
      }
      const ringX = Math.min(W - 90, r.right + 80);
      addRing(ringX, r.top + r.height * 0.5, '242,242,239', 240, 2.5);
      ensureLoop();
    }

    function merge() {
      pulseZone('merge');
      if (!state.prefs.fxParticles) return;
      const r = cardRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      for (let i = 0; i < 64; i++) {
        const ang = (Math.PI * 2 * i) / 64 + Math.random() * 0.15;
        const rad = 190 + Math.random() * 190;
        items.push({ kind: 'inward', x: cx + Math.cos(ang) * rad, y: cy + Math.sin(ang) * rad * 0.72, tx: cx, ty: cy, color: i % 3 === 0 ? '#FF6B57' : (i % 2 ? '#FFAA45' : '#F2F2EF'), life: 1, decay: 0.024 });
      }
      ensureLoop();
      later(() => {
        if (!state.prefs.fxParticles) return;
        addRing(cx, cy, '255,170,69', 320, 4);
        addRing(cx, cy, '255,255,255', 210, 2);
        for (let i = 0; i < 34; i++) {
          const a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 12;
          addSpark(cx, cy, Math.cos(a) * sp, Math.sin(a) * sp, i % 2 ? '#FFAA45' : '#FFF3DC', 2.4);
        }
        shakeStage();
        ensureLoop();
      }, 135);
    }

    function celebrate() {
      if (!state.prefs.fxParticles) return;
      const cx = W / 2, cy = H / 2;
      addRing(cx, cy, '255,170,69', 420, 3);
      for (let i = 0; i < 50; i++) {
        const a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 11;
        addSpark(cx, cy, Math.cos(a) * sp, Math.sin(a) * sp - 3, i % 2 ? '#FFAA45' : '#F2F2EF', 2.2);
      }
      ensureLoop();
    }

    function tick(t) {
      rafId = null;
      if (!ctx) { items = []; return; }
      const step = clamp((t - (lastT || t - 16.7)) / 16.67, 0.4, 2.4);
      lastT = t;
      ctx.clearRect(0, 0, W, H);

      const alive = [];
      for (const p of items) {
        if (p.kind === 'ring') {
          p.r += (p.maxR - p.r) * 0.13 * step;
          p.life -= p.decay * step;
          if (p.life > 0) {
            ctx.globalCompositeOperation = 'source-over';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(${p.color},${(p.life * 0.75).toFixed(3)})`;
            ctx.lineWidth = Math.max(0.5, p.lw * p.life);
            ctx.stroke();
            alive.push(p);
          }
          continue;
        }

        if (p.kind === 'inward') {
          const k = 1 - Math.pow(0.84, step);
          p.x += (p.tx - p.x) * k;
          p.y += (p.ty - p.y) * k;
          p.life -= p.decay * step;
          const dist = Math.hypot(p.tx - p.x, p.ty - p.y);
          if (p.life > 0 && dist > 9) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
            ctx.fillStyle = p.color;
            ctx.fill();
            alive.push(p);
          }
          continue;
        }

        p.vx *= Math.pow(p.drag, step);
        p.vy = p.vy * Math.pow(p.drag, step) + p.g * step;
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.life -= p.decay * step;

        if (p.life <= 0) continue;
        if (p.kind === 'shard') {
          p.rot += p.vr * step;
          p.flip += p.vf * step;
          ctx.globalCompositeOperation = 'source-over';
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(1, Math.max(0.18, Math.abs(Math.cos(p.flip))));
          ctx.globalAlpha = Math.min(1, p.life * 1.4);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
          alive.push(p);
        } else if (p.kind === 'spark') {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = p.life;
          ctx.beginPath();
          ctx.moveTo(p.x - p.vx * 1.6, p.y - p.vy * 1.6);
          ctx.lineTo(p.x, p.y);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(0.5, p.lw * p.life);
          ctx.lineCap = 'round';
          ctx.stroke();
          alive.push(p);
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      items = alive;
      if (items.length) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, W, H);
      }
    }

    function ensureLoop() {
      if (!rafId && items.length) {
        lastT = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    }

    return {
      fire(kind) {
        if (kind === 'drop') drop();
        else if (kind === 'keep') keep();
        else if (kind === 'merge') merge();
      },
      celebrate,
      activeCount() { return items.length; }
    };
  })();

  function restartCssAnim(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function updateHudDom(droppedVal, remVal, animate) {
    const dEl = document.getElementById('hudDropped');
    const rEl = document.getElementById('hudRemaining');
    if (dEl && droppedVal !== null && droppedVal !== undefined && dEl.textContent !== String(droppedVal)) {
      dEl.textContent = droppedVal;
      if (animate) restartCssAnim(dEl, 'hud-tick-up');
    }
    if (rEl && remVal !== null && remVal !== undefined && rEl.textContent !== String(remVal)) {
      rEl.textContent = remVal;
      if (animate && remVal >= 0) restartCssAnim(rEl, 'hud-tick-down');
    }
  }

  const pressTimers = {};
  const activePressIds = new Set();
  function pressKeyCap(id, hold) {
    activePressIds.add(id);
    const el = document.getElementById(id);
    if (el) el.classList.add('is-pressed');
    clearTimeout(pressTimers[id]);
    if (!hold) pressTimers[id] = setTimeout(() => { activePressIds.delete(id); delete pressTimers[id]; const cur = document.getElementById(id); if (cur) cur.classList.remove('is-pressed'); }, 150);
  }
  function releaseKeyCap(id) {
    clearTimeout(pressTimers[id]);
    delete pressTimers[id];
    activePressIds.delete(id);
    const el = document.getElementById(id);
    if (el) el.classList.remove('is-pressed');
  }
  function restorePressedKeyCaps() {
    activePressIds.forEach(id => { const el = document.getElementById(id); if (el) el.classList.add('is-pressed'); });
  }

  /* ================= 书签解析、聚类与导出 ================= */
  const TAG_RULES = [
    ['AI', /AI|人工智能|大模型|LLM|GPT|Claude|DeepSeek|OpenAI|LangChain|RAG|Hugging Face|Ollama|Cursor|机器学习|深度学习|Transformer/i],
    ['Java', /Java|Spring|JVM|JUC|MyBatis|Maven|Gradle/i],
    ['后端', /后端|服务器|微服务|分布式|架构|MySQL|Redis|Docker|K8s|Kubernetes|Linux|Nginx|Netty|并发|数据库|MongoDB/i],
    ['全栈', /全栈|Fullstack|Full-stack/i],
    ['前端', /前端|React|Vue|Next\.js|JavaScript|TypeScript|CSS|Tailwind|Angular/i],
    ['Python', /Python|爬虫|pandas|Excel 自动化/i],
    ['算法', /算法|LeetCode|力扣|刷题|数据结构/i],
    ['工具', /工具|神器|导航|效率|Notion|Obsidian|模板|办公/i],
    ['娱乐', /哔哩哔哩|bilibili|抖音|豆瓣|游戏|Steam|电影|番剧|直播/i],
    ['学习', /教程|入门|学习|课程|公开课|实战|精通|指南|手册/i],
    ['生活', /美食|菜谱|装修|旅行|旅游|健身|医保|租房|穿搭/i]
  ];

  function deriveTags(title, folder) {
    const text = (title || '') + ' ' + (folder || '');
    const tags = [];
    TAG_RULES.forEach(([name, re]) => { if (re.test(text)) tags.push(name); });
    if (!tags.length) {
      const leaf = (folder || '').split('/').filter(Boolean).pop();
      if (leaf && leaf.length <= 8 && leaf !== '书签栏' && leaf !== '收藏夹栏') tags.push(leaf);
    }
    return tags.slice(0, 4);
  }

  function headingForDL(dl) {
    const p = dl.parentElement;
    if (p && (p.tagName === 'DT' || p.tagName === 'DD' || p.tagName === 'P')) {
      for (const child of p.children) {
        if (child === dl) break;
        if (child.tagName === 'H3') return child.textContent.trim();
        const innerH = child.querySelector && child.querySelector('h3');
        if (innerH) return innerH.textContent.trim();
      }
    }
    let prev = dl.previousElementSibling;
    let hops = 0;
    while (prev && hops < 8) {
      hops++;
      if (prev.tagName === 'H3') return prev.textContent.trim();
      if (prev.tagName === 'DL') break;
      if (prev.tagName === 'DT' || prev.tagName === 'P') {
        const h = prev.querySelector('h3');
        if (h) return h.textContent.trim();
      }
      prev = prev.previousElementSibling;
    }
    return '';
  }

  function getFolderPath(a) {
    const parts = [];
    let el = a.parentElement;
    while (el && el.tagName !== 'BODY' && el.tagName !== 'HTML') {
      if (el.tagName === 'DL') {
        const h = headingForDL(el);
        if (h) parts.unshift(h);
      }
      el = el.parentElement;
    }
    return parts.join('/');
  }

  function parseBookmarksHTML(html) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    const anchors = Array.from(doc.querySelectorAll('a[href]'));
    const items = [];
    const seen = new Set();
    anchors.forEach((a) => {
      const href = (a.getAttribute('href') || '').trim();
      if (!href || href.startsWith('javascript:') || href.startsWith('place:')) return;
      const key = href;
      const folder = getFolderPath(a);
      const addDate = a.getAttribute('ADD_DATE') || a.getAttribute('add_date');
      let year = null;
      if (addDate) {
        const sec = Number(addDate);
        if (isFinite(sec) && sec > 0) {
          const d = new Date(sec > 1e12 ? sec : sec * 1000);
          if (!isNaN(d.getTime()) && d.getFullYear() >= 1995 && d.getFullYear() <= 2100) year = d.getFullYear();
        }
      }
      const title = (a.textContent || '').trim() || href;
      let domain = '';
      try { domain = new URL(href).hostname.replace(/^www\./, ''); } catch (e) { domain = ''; }
      const dedupeKey = href + '||' + folder;
      if (seen.has(dedupeKey)) return;
      seen.add(dedupeKey);
      items.push({ href, title, folder, year, domain, dupKey: key });
    });
    return items;
  }

  function clusterBookmarks(parsed) {
    const items = parsed.map(p => {
      const tags = deriveTags(p.title, p.folder);
      return {
        id: uid('bm'),
        title: p.title,
        url: p.href,
        domain: p.domain || p.folder || '书签',
        folder: p.folder || '',
        year: p.year,
        tags: tags.length ? tags : ['其他'],
        manualTags: [],
        status: 'desk',
        stackId: '',
        mergeGroup: null,
        mergeRepTitle: ''
      };
    });

    // 按最能引起共鸣的主题归拢，没有明确主题的按域名归拢
    const buckets = new Map();
    const mainTags = ['AI', 'Java', '前端', '后端', 'Python', '算法', '工具', '娱乐', '生活'];
    items.forEach(it => {
      let key = '';
      for (const t of mainTags) { if (it.tags.includes(t)) { key = 'tag:' + t; break; } }
      if (!key) key = 'domain:' + it.domain;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(it);
    });

    const stacks = [];
    buckets.forEach((list, key) => {
      list.sort((a, b) => (a.year || 9999) - (b.year || 9999));
      for (let i = 0; i < list.length; i += 6) {
        stacks.push({ key, items: list.slice(i, i + 6) });
      }
    });
    stacks.sort((a, b) => {
      if (b.items.length !== a.items.length) return b.items.length - a.items.length;
      const ya = Math.min(...a.items.map(x => x.year || 9999));
      const yb = Math.min(...b.items.map(x => x.year || 9999));
      return ya - yb;
    });
    stacks.forEach((s, idx) => {
      const sid = 'st_' + idx + '_' + s.key;
      s.items.forEach(it => { it.stackId = sid; });
    });
    return items;
  }

  function escapeAttr(s) { return esc(s); }

  function buildExportHTML(items) {
    // 导出规则：未动过的(desk) + 明确留下的(kept) 都会导出；冷藏/清走的(out) 不导出，但仍在箱子里可捞回。
    const eligible = items.filter(b => b.status === 'desk' || b.status === 'kept');
    const root = { name: '', folders: new Map(), links: [] };

    function ensureFolder(pathArr) {
      let node = root;
      pathArr.forEach(name => {
        if (!node.folders.has(name)) node.folders.set(name, { name, folders: new Map(), links: [] });
        node = node.folders.get(name);
      });
      return node;
    }

    const mergeGroups = new Map();
    eligible.forEach(b => {
      const folderArr = (b.folder || '').split('/').map(s => s.trim()).filter(Boolean);
      if (b.mergeGroup) {
        const key = folderArr.join('/') + '::' + b.mergeGroup;
        if (!mergeGroups.has(key)) mergeGroups.set(key, { folderArr, items: [] });
        mergeGroups.get(key).items.push(b);
      } else if (b.manualTags && b.manualTags.length && b.manualTags[0] !== '不必分清') {
        ensureFolder([b.manualTags[0]]).links.push(b);
      } else {
        ensureFolder(folderArr).links.push(b);
      }
    });

    mergeGroups.forEach(g => {
      const rep = g.items[0];
      const base = rep.mergeRepTitle || rep.title;
      const short = base.length > 16 ? base.slice(0, 16) + '…' : base;
      const folderName = '【合并】' + short + '（' + g.items.length + '合1）';
      ensureFolder(g.folderArr).folders.set(folderName + '_' + g.items[0].id, { name: folderName, folders: new Map(), links: g.items });
    });

    function renderNode(node, indent) {
      let out = indent + '<DL><p>\n';
      const sortedFolders = Array.from(node.folders.values()).sort((a, b) => a.name.localeCompare(b.name, 'zh'));
      sortedFolders.forEach(f => {
        out += indent + '  <DT><H3>' + esc(f.name) + '</H3>\n';
        out += renderNode(f, indent + '  ');
      });
      node.links.forEach(l => {
        const dateAttr = l.year ? ' ADD_DATE="' + Math.floor(Date.UTC(l.year, 0, 1) / 1000) + '"' : '';
        out += indent + '  <DT><A HREF="' + escapeAttr(l.url) + '"' + dateAttr + '>' + esc(l.title) + '</A>\n';
      });
      out += indent + '</DL><p>\n';
      return out;
    }

    return '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n' +
      '<!-- 由「松手」修剪导出 · 未处理的书签已原样保留 -->\n' +
      '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n' +
      '<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n' +
      renderNode(root, '');
  }

  function downloadText(filename, text, mime) {
    const blob = new Blob([text], { type: mime || 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
  }
