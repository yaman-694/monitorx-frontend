/* ============================================================
   MonitorX — animated diagrams
   1. Server spin-up   (#stageBoot)
   2. Cluster instances (#stageCluster)
   3. Daemon <-> process data flow (#stageDaemon)
   Each starts on scroll-in, loops, and has a Replay button.
   ============================================================ */
(function () {
  const SVGNS = 'http://www.w3.org/2000/svg';
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  /* ---------- shared helpers ---------- */
  function el(tag, cls, html) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function svgEl(tag, attrs) {
    const n = document.createElementNS(SVGNS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  // cubic path connecting right-center of A to left-center of B (coords relative to stage)
  function curveBetween(a, b, stage) {
    const x1 = a.offsetLeft + a.offsetWidth;
    const y1 = a.offsetTop + a.offsetHeight / 2;
    const x2 = b.offsetLeft;
    const y2 = b.offsetTop + b.offsetHeight / 2;
    const dx = Math.max(40, (x2 - x1) * 0.5);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  }
  function makeLayer(stage) {
    let layer = stage.querySelector('svg.linklayer');
    if (layer) layer.remove();
    layer = svgEl('svg', { class: 'linklayer' });
    const defs = svgEl('defs', {});
    const grad = svgEl('linearGradient', { id: 'flowgrad', x1: '0', y1: '0', x2: '1', y2: '0' });
    grad.appendChild(svgEl('stop', { offset: '0', 'stop-color': '#ff4d00' }));
    grad.appendChild(svgEl('stop', { offset: '1', 'stop-color': '#ffb02e' }));
    defs.appendChild(grad);
    layer.appendChild(defs);
    stage.insertBefore(layer, stage.firstChild.nextSibling || null);
    return layer;
  }
  const ease = t => 1 - Math.pow(1 - t, 3);

  function statePill(state, label) {
    return `<span class="statepill ${state}"><span class="led"></span>${label}</span>`;
  }
  function cardHTML(name, pid, mode) {
    return `
      <div class="ptop">
        <span class="pname">${name}</span>
        ${statePill('boot', 'booting')}
      </div>
      <div class="pid">pid —  ·  <span class="modeLab">${mode}</span></div>
      <div class="pstats">
        <div class="pstat"><div class="lab">CPU</div><div class="val cpu">0.0%</div><div class="pbar"><i class="cpubar"></i></div></div>
        <div class="pstat"><div class="lab">Memory</div><div class="val mem">0 MB</div><div class="pbar"><i class="membar"></i></div></div>
      </div>`;
  }
  async function bootCard(card, pid, memTarget, cpuTarget) {
    const pill = card.querySelector('.statepill');
    const pidEl = card.querySelector('.pid');
    const cpu = card.querySelector('.cpu'), mem = card.querySelector('.mem');
    const cpubar = card.querySelector('.cpubar'), membar = card.querySelector('.membar');
    await sleep(620);
    pidEl.innerHTML = `pid <span style="color:var(--ink)">${pid}</span>  ·  <span class="modeLab">${card.dataset.mode || ''}</span>`;
    pill.className = 'statepill online';
    pill.querySelector('.led');
    pill.childNodes[1] ? null : null;
    pill.innerHTML = '<span class="led"></span>online';
    // animate counters
    const t0 = performance.now(), dur = 900;
    return new Promise(res => {
      function tick(t) {
        const p = Math.min(1, (t - t0) / dur), e = ease(p);
        cpu.textContent = (cpuTarget * e).toFixed(1) + '%';
        mem.textContent = Math.round(memTarget * e) + ' MB';
        cpubar.style.width = (cpuTarget / 4 * 100 * e) + '%';
        membar.style.width = (memTarget / 96 * 100 * e) + '%';
        if (p < 1) requestAnimationFrame(tick); else res();
      }
      requestAnimationFrame(tick);
    });
  }

  /* ====================================================================
     1. SERVER SPIN-UP
     ==================================================================== */
  (function serverBoot() {
    const stage = document.getElementById('stageBoot');
    if (!stage) return;
    let alive = false, token = 0;

    function reset() {
      stage.querySelectorAll('.pcard, .lifecycle').forEach(n => n.remove());
    }

    const steps = ['fork', 'boot', 'listen', 'online'];

    async function play() {
      const my = ++token;
      reset();
      // lifecycle stepper
      const life = el('div', 'lifecycle');
      life.style.cssText = 'position:absolute;left:50%;top:34px;transform:translateX(-50%);display:flex;gap:10px;font-family:var(--mono);font-size:12px;';
      steps.forEach((s, i) => {
        const chip = el('span', '', s);
        chip.style.cssText = 'padding:5px 12px;border-radius:20px;border:1px solid var(--line-2);color:var(--faint);transition:all .35s;';
        chip.dataset.i = i;
        life.appendChild(chip);
        if (i < steps.length - 1) {
          const arr = el('span', '', '→'); arr.style.cssText = 'color:var(--faint);align-self:center;'; life.appendChild(arr);
        }
      });
      stage.appendChild(life);

      // card
      const card = el('div', 'pcard boot');
      card.dataset.mode = 'fork';
      card.style.cssText = 'position:absolute;left:50%;top:130px;transform:translateX(-50%);width:240px;';
      card.innerHTML = cardHTML('server', '—', 'fork');
      stage.appendChild(card);

      const chips = life.querySelectorAll('[data-i]');
      for (let i = 0; i < steps.length; i++) {
        if (my !== token) return;
        await sleep(i === 0 ? 250 : 520);
        chips.forEach((c, j) => {
          if (j <= i) { c.style.color = '#1a0f04'; c.style.background = 'var(--grad-soft)'; c.style.borderColor = 'transparent'; }
        });
        if (steps[i] === 'online') {
          await bootCard(card, 12340, 48, 0.4);
        }
      }
      if (my !== token) return;
      // settle, then loop
      await sleep(2400);
      if (my !== token || !alive) return;
      play();
    }

    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !alive) { alive = true; play(); }
      else if (!e.isIntersecting) { alive = false; token++; }
    }), { threshold: 0.3 });
    io.observe(stage);

    const replay = stage.querySelector('.replay');
    if (replay) replay.addEventListener('click', () => { alive = true; play(); });
  })();

  /* ====================================================================
     2. CLUSTER INSTANCES
     ==================================================================== */
  (function cluster() {
    const stage = document.getElementById('stageCluster');
    if (!stage) return;
    let alive = false, token = 0, raf = 0;

    const N = 4;

    function layout() {
      const w = stage.clientWidth, h = stage.clientHeight;
      const padL = 22, padR = 22, padT = 30, padB = 22, gx = 18, gy = 16;
      const primary = stage.querySelector('.daemon-node');
      const cards = [...stage.querySelectorAll('.pcard')];
      if (!cards.length) {
        if (primary) { primary.style.left = padL + 'px'; primary.style.top = (h / 2 - primary.offsetHeight / 2) + 'px'; }
        return;
      }
      // narrow stages -> single column; wide stages -> 2x2 grid
      const cw = cards[0].offsetWidth, ch = cards[0].offsetHeight;
      const cols = (w < 680) ? 1 : 2;
      const rows = Math.ceil(N / cols);
      const gridW = cols * cw + (cols - 1) * gx;
      const gridH = rows * ch + (rows - 1) * gy;
      const dnW = primary ? primary.offsetWidth : 188;
      // primary on the left, vertically centred
      if (primary) { primary.style.left = padL + 'px'; primary.style.top = Math.max(padT, (h - primary.offsetHeight) / 2) + 'px'; }
      // grid hugs the right edge, vertically centred and clamped inside
      const gridLeft = Math.max(padL + dnW + gx, w - padR - gridW);
      let gridTop = (h - gridH) / 2;
      gridTop = Math.min(Math.max(padT, gridTop), Math.max(padT, h - padB - gridH));
      cards.forEach((c, i) => {
        const col = i % cols, row = Math.floor(i / cols);
        c.style.left = (gridLeft + col * (cw + gx)) + 'px';
        c.style.top = (gridTop + row * (ch + gy)) + 'px';
      });
      // grow the stage if the (mobile) single-column layout needs more room
      const needed = Math.max(gridTop + gridH + padB, (primary ? primary.offsetHeight : 0) + padT + padB);
      stage.style.minHeight = Math.max(440, needed) + 'px';
    }

    function drawLinks(layer) {
      layer.querySelectorAll('path').forEach(p => p.remove());
      const primary = stage.querySelector('.daemon-node');
      const cards = stage.querySelectorAll('.pcard');
      const paths = [];
      cards.forEach(c => {
        const base = svgEl('path', { class: 'link', d: curveBetween(primary, c, stage) });
        layer.appendChild(base);
        const flow = svgEl('path', { class: 'flow', d: curveBetween(primary, c, stage) });
        layer.appendChild(flow);
        paths.push(flow);
      });
      return paths;
    }

    async function play() {
      const my = ++token;
      stage.querySelectorAll('.daemon-node, .pcard, .req-pill').forEach(n => n.remove());
      const layer = makeLayer(stage);

      // primary node
      const primary = el('div', 'daemon-node');
      primary.innerHTML = `
        <div class="dn-top"><div class="dn-ic">${gearSVG()}</div>
          <div><div class="dn-name">primary</div><div class="dn-sub">cluster · monitorx</div></div></div>
        <div class="dn-port"><span class="led"></span>shared :3000</div>`;
      stage.appendChild(primary);
      layout();

      // workers fork in one by one
      const cards = [];
      for (let i = 0; i < N; i++) {
        if (my !== token) return;
        const card = el('div', 'pcard boot');
        card.dataset.mode = 'cluster';
        card.style.width = '186px';
        card.innerHTML = cardHTML('worker', '—', 'cluster');
        card.querySelector('.modeLab').textContent = 'cluster';
        stage.appendChild(card);
        cards.push(card);
        layout();
        drawLinks(layer);
        bootCard(card, 12341 + i, 32 + Math.round(Math.random() * 4), 0.2 + Math.random() * 0.15);
        await sleep(360);
      }
      if (my !== token) return;
      const flows = drawLinks(layer);
      await sleep(700);

      // round-robin requests
      const pill = el('div', 'req-pill', 'GET :3000');
      pill.style.opacity = '0';
      stage.appendChild(pill);
      let idx = 0;
      function moveReqAlong(pathEl, cb) {
        const len = pathEl.getTotalLength();
        const t0 = performance.now(), dur = 720;
        pill.style.opacity = '1';
        function step(t) {
          if (my !== token) return;
          const p = Math.min(1, (t - t0) / dur), e = ease(p);
          const pt = pathEl.getPointAtLength(e * len);
          pill.style.left = (pt.x - 26) + 'px';
          pill.style.top = (pt.y - 12) + 'px';
          if (p < 1) raf = requestAnimationFrame(step);
          else cb();
        }
        raf = requestAnimationFrame(step);
      }
      async function loopReq() {
        for (let k = 0; k < N * 2; k++) {
          if (my !== token || !alive) return;
          const target = cards[idx % N];
          const flowPath = flows[idx % N];
          await new Promise(res => moveReqAlong(flowPath, res));
          // flash the worker
          target.style.transition = 'box-shadow .25s';
          target.style.boxShadow = '0 0 0 1px rgba(255,176,46,.6), 0 18px 50px -16px rgba(255,77,0,.6)';
          setTimeout(() => target.style.boxShadow = '', 300);
          pill.style.opacity = '0';
          idx++;
          await sleep(420);
        }
        if (my !== token || !alive) return;
        await sleep(700);
        play();
      }
      loopReq();
    }

    function onResize() {
      if (!stage.querySelector('.daemon-node')) return;
      layout();
      const layer = stage.querySelector('svg.linklayer');
      if (layer) drawLinks(layer);
    }
    window.addEventListener('resize', onResize);

    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !alive) { alive = true; play(); }
      else if (!e.isIntersecting) { alive = false; token++; cancelAnimationFrame(raf); }
    }), { threshold: 0.25 });
    io.observe(stage);

    const replay = stage.querySelector('.replay');
    if (replay) replay.addEventListener('click', () => { alive = true; play(); });
  })();

  /* ====================================================================
     3. DAEMON  <->  PROCESS DATA FLOW
     ==================================================================== */
  (function daemon() {
    const stage = document.getElementById('stageDaemon');
    if (!stage) return;
    let alive = false, token = 0, raf = 0;
    const procs = [
      { name: 'api',     pid: 12340, mode: 'fork' },
      { name: 'worker',  pid: 12341, mode: 'cluster' },
      { name: 'worker',  pid: 12342, mode: 'cluster' },
      { name: 'queue',   pid: 12350, mode: 'fork' },
    ];
    const labels = ['state', 'logs', 'cpu·mem', 'restart'];

    function layout() {
      const w = stage.clientWidth, h = stage.clientHeight;
      const padL = 22, padR = 22, padT = 30, padB = 22, cw = 186;
      const cards = [...stage.querySelectorAll('.pcard')];
      cards.forEach(c => c.style.width = cw + 'px');
      const dn = stage.querySelector('.daemon-node');
      if (dn) { dn.style.left = (w / 2 - dn.offsetWidth / 2) + 'px'; dn.style.top = (h / 2 - dn.offsetHeight / 2) + 'px'; }
      const ch = cards[0] ? cards[0].offsetHeight : 120;
      const topY = padT;
      const botY = Math.max(topY + ch + 16, h - padB - ch);
      const rx = w - padR - cw;
      // 2 on the left (top/bottom), 2 on the right (top/bottom) — all clamped inside
      const positions = [
        { x: padL, y: topY },
        { x: padL, y: botY },
        { x: rx,   y: topY },
        { x: rx,   y: botY },
      ];
      cards.forEach((c, i) => { c.style.left = positions[i].x + 'px'; c.style.top = positions[i].y + 'px'; });
    }

    function pathFor(a, b) {
      // connect nearest edges between daemon (center) and a card
      const ax = a.offsetLeft + a.offsetWidth / 2, ay = a.offsetTop + a.offsetHeight / 2;
      const bx = b.offsetLeft + b.offsetWidth / 2, by = b.offsetTop + b.offsetHeight / 2;
      const left = ax < bx;
      const x1 = left ? a.offsetLeft + a.offsetWidth : a.offsetLeft;
      const x2 = left ? b.offsetLeft : b.offsetLeft + b.offsetWidth;
      const y1 = ay, y2 = by;
      const dx = (x2 - x1) * 0.45;
      return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
    }

    let packets = [];
    function drawLinks(layer) {
      layer.querySelectorAll('path').forEach(p => p.remove());
      const dn = stage.querySelector('.daemon-node');
      const cards = stage.querySelectorAll('.pcard');
      const flows = [];
      cards.forEach(c => {
        const d = pathFor(dn, c);
        layer.appendChild(svgEl('path', { class: 'link', d }));
        const f = svgEl('path', { class: 'flow', d, style: 'opacity:.55' });
        layer.appendChild(f);
        flows.push(f);
      });
      return flows;
    }

    function startPackets(layer, flows) {
      packets.forEach(p => p.node.remove());
      packets = [];
      flows.forEach((f, i) => {
        // command packet daemon -> process
        const c1 = svgEl('circle', { class: 'packet', r: '3.4' });
        layer.appendChild(c1);
        packets.push({ node: c1, path: f, len: f.getTotalLength(), dur: 1600 + i * 120, dir: -1, phase: Math.random() });
        // telemetry packet process -> daemon
        const c2 = svgEl('circle', { r: '3', fill: '#ffd9a0' });
        layer.appendChild(c2);
        packets.push({ node: c2, path: f, len: f.getTotalLength(), dur: 1900 + i * 140, dir: 1, phase: Math.random() });
      });
      const t0 = performance.now();
      function frame(t) {
        if (!alive) return;
        packets.forEach(pk => {
          let p = (((t - t0) / pk.dur) + pk.phase) % 1;
          if (pk.dir < 0) p = 1 - p;
          const pt = pk.path.getPointAtLength(p * pk.len);
          pk.node.setAttribute('cx', pt.x);
          pk.node.setAttribute('cy', pt.y);
        });
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
    }

    async function play() {
      const my = ++token;
      stage.querySelectorAll('.daemon-node, .pcard').forEach(n => n.remove());
      const layer = makeLayer(stage);

      // daemon node center
      const dn = el('div', 'daemon-node');
      dn.innerHTML = `
        <div class="dn-top"><div class="dn-ic">${gearSVG()}</div>
          <div><div class="dn-name">monitorx-daemon</div><div class="dn-sub">daemon.sock</div></div></div>
        <div class="dn-port"><span class="led"></span>4 processes · persisted</div>`;
      stage.appendChild(dn);

      // process cards
      const cards = [];
      for (let i = 0; i < procs.length; i++) {
        const c = el('div', 'pcard boot');
        c.innerHTML = cardHTML(procs[i].name, procs[i].pid, procs[i].mode);
        stage.appendChild(c);
        cards.push(c);
        layout();
        const pidEl = c.querySelector('.pid');
        pidEl.innerHTML = `pid <span style="color:var(--ink)">${procs[i].pid}</span> · <span class="modeLab">${procs[i].mode}</span>`;
        const pill = c.querySelector('.statepill');
        pill.className = 'statepill online'; pill.innerHTML = '<span class="led"></span>online';
        c.querySelector('.cpu').textContent = (0.2 + Math.random() * 0.4).toFixed(1) + '%';
        c.querySelector('.mem').textContent = (30 + Math.round(Math.random() * 20)) + ' MB';
        c.querySelector('.cpubar').style.width = '12%';
        c.querySelector('.membar').style.width = '40%';
        await sleep(160);
      }
      if (my !== token) return;
      layout();
      const flows = drawLinks(layer);
      // small label chips near daemon edges
      startPackets(layer, flows);
      // keep alive; relayout loop in case of size changes handled by resize
    }

    function onResize() {
      if (!stage.querySelector('.daemon-node')) return;
      layout();
      const layer = stage.querySelector('svg.linklayer');
      if (layer) { const flows = drawLinks(layer); startPackets(layer, flows); }
    }
    window.addEventListener('resize', onResize);

    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !alive) { alive = true; play(); }
      else if (!e.isIntersecting) { alive = false; token++; cancelAnimationFrame(raf); }
    }), { threshold: 0.2 });
    io.observe(stage);

    const replay = stage.querySelector('.replay');
    if (replay) replay.addEventListener('click', () => { if (!alive) alive = true; play(); });
  })();

  function gearSVG() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.5 2.5M16.5 16.5 19 19M19 5l-2.5 2.5M7.5 16.5 5 19"/><circle cx="12" cy="12" r="3.5"/></svg>';
  }
})();
