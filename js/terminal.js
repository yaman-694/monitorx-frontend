/* ============================================================
   MonitorX — looping terminal command runner
   Typewriter that runs a realistic monitorx session on repeat.
   ============================================================ */
(function () {
  const body = document.getElementById('termBody');
  if (!body) return;

  const PROMPT = '<span class="prompt">➜</span> <span class="path">~/app</span> ';
  const TYPE = 46;       // ms per char
  const PAUSE = 720;     // pause after output
  const LINE_DELAY = 90;

  // helper builders -------------------------------------------------
  function lsTable(rows) {
    let html = '<div class="ls-table">';
    html += '<div class="ls-row head">' +
      '<span>ID</span><span>Process</span><span>PID</span><span class="c-mode">Mode</span>' +
      '<span>Status</span><span class="c-time">Uptime</span><span>CPU</span><span>Mem</span></div>';
    rows.forEach(r => {
      const st = r.status === 'online'
        ? '<span class="st-on">● online</span>'
        : '<span class="st-off">○ stopped</span>';
      html += '<div class="ls-row">' +
        `<span class="dim">${r.id}</span>` +
        `<span class="cmd">${r.name}</span>` +
        `<span class="num">${r.pid}</span>` +
        `<span class="c-mode key">${r.mode}</span>` +
        `<span>${st}</span>` +
        `<span class="c-time dim">${r.up}</span>` +
        `<span class="grn">${r.cpu}</span>` +
        `<span class="num">${r.mem}</span></div>`;
    });
    html += '</div>';
    return html;
  }

  // the scripted session -------------------------------------------
  const script = [
    { type: 'cmd', text: 'monitorx-daemon &' },
    { type: 'out', html: '<span class="ok">[monitorx]</span> <span class="dim">daemon listening on ~/.monitorx/daemon.sock</span>' },
    { type: 'gap' },

    { type: 'cmd', text: 'monitorx start server.js -n api' },
    { type: 'out', html: '<span class="ok">✔</span> <span class="cmd">api</span> <span class="dim">(id 1)</span> started · <span class="num">pid 12340</span> · <span class="key">fork</span>' },
    { type: 'gap' },

    { type: 'cmd', text: 'monitorx start worker.js -n worker -i 4' },
    { type: 'out', html: '<span class="ok">✔</span> spawning cluster <span class="cmd">worker</span> · <span class="key">4 workers</span> on <span class="num">:3000</span>' },
    { type: 'out', html: '<span class="dim">  ├─ worker</span> <span class="dim">(id 2)</span> <span class="num">pid 12341</span>  <span class="dim">├─ worker</span> <span class="dim">(id 3)</span> <span class="num">pid 12342</span>' },
    { type: 'out', html: '<span class="dim">  ├─ worker</span> <span class="dim">(id 4)</span> <span class="num">pid 12343</span>  <span class="dim">└─ worker</span> <span class="dim">(id 5)</span> <span class="num">pid 12344</span>' },
    { type: 'gap' },

    { type: 'cmd', text: 'monitorx ls' },
    { type: 'out', html: lsTable([
      { id: 1, name: 'api',    pid: 12340, mode: 'fork',    status: 'online', up: '2m 4s', cpu: '0.4%', mem: '48 MB' },
      { id: 2, name: 'worker', pid: 12341, mode: 'cluster', status: 'online', up: '54s',   cpu: '0.2%', mem: '32 MB' },
      { id: 3, name: 'worker', pid: 12342, mode: 'cluster', status: 'online', up: '54s',   cpu: '0.2%', mem: '31 MB' },
      { id: 4, name: 'worker', pid: 12343, mode: 'cluster', status: 'online', up: '54s',   cpu: '0.3%', mem: '33 MB' },
      { id: 5, name: 'worker', pid: 12344, mode: 'cluster', status: 'online', up: '54s',   cpu: '0.2%', mem: '32 MB' },
    ]) },
    { type: 'gap' },

    { type: 'cmd', text: 'monitorx logs api' },
    { type: 'out', html: '<span class="dim">api  ›</span> server listening on <span class="num">http://localhost:3000</span>' },
    { type: 'out', html: '<span class="dim">api  ›</span> <span class="grn">GET /health 200</span> <span class="dim">· 3ms</span>' },
    { type: 'out', html: '<span class="dim">api  ›</span> <span class="grn">GET /api/users 200</span> <span class="dim">· 11ms · pid 12340</span>' },
    { type: 'out', html: '<span class="dim">› streaming… press Ctrl+C to stop</span>' },
    { type: 'longgap' },
  ];

  function appendLine(html) {
    const div = document.createElement('div');
    div.className = 'ln';
    div.innerHTML = html;
    body.appendChild(div);
    // keep within view: trim from top if overflowing
    while (body.scrollHeight > body.clientHeight + 4 && body.children.length > 2) {
      body.removeChild(body.firstChild);
    }
    return div;
  }

  let running = false;
  function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

  async function typeCmd(text) {
    const line = appendLine(PROMPT + '<span class="cmd"></span><span class="cursor"></span>');
    const cmdSpan = line.querySelector('.cmd');
    const cursor = line.querySelector('.cursor');
    for (let i = 0; i < text.length; i++) {
      cmdSpan.textContent += text[i];
      await sleep(TYPE + (Math.random() * 30 - 12));
    }
    await sleep(220);
    cursor.remove();
  }

  async function run() {
    if (running) return;
    running = true;
    body.innerHTML = '';
    while (running) {
      for (const step of script) {
        if (!running) return;
        if (step.type === 'cmd') { await typeCmd(step.text); }
        else if (step.type === 'out') { appendLine(step.html); await sleep(LINE_DELAY); }
        else if (step.type === 'gap') { appendLine('<span class="dim"> </span>'); await sleep(PAUSE); }
        else if (step.type === 'longgap') { await sleep(2200); }
      }
      await sleep(900);
      // fade-reset
      body.style.transition = 'opacity .4s';
      body.style.opacity = '0';
      await sleep(420);
      body.innerHTML = '';
      body.style.opacity = '1';
      await sleep(400);
    }
  }

  // start when scrolled into view
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) { run(); }
      else { running = false; }
    });
  }, { threshold: 0.25 });
  io.observe(body);
})();
