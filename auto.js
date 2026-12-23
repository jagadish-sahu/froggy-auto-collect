// Runs inside the game page. Reads token positions from the game's own saves,
// projects them through the game's camera, and taps each one once. Nothing is sent anywhere.
(() => {
  if (window.__froggyAuto) return;
  window.__froggyAuto = true;
  const T = { tokens: [], camera: null, renderer: null, canvas: null, on: true, tried: new Map(), n: 0 };

  // Get hold of the game's renderer and camera.
  window.__THREE_DEVTOOLS__ = window.__THREE_DEVTOOLS__ || new EventTarget();
  __THREE_DEVTOOLS__.addEventListener('observe', e => {
    const o = e.detail;
    if (o && typeof o.render === 'function' && o.domElement && !T.hooked) {
      T.hooked = o;
      T.renderer = o;
      const render = o.render;
      o.render = function (scene, camera) { if (camera && camera.isOrthographicCamera && camera.far === 5000) { T.camera = camera; T.scene = scene; } return render.apply(this, arguments); };
    }
  });
  const canvas = () => {
    const c = document.querySelector('canvas.main-canvas') || (T.renderer && T.renderer.domElement);
    if (c && c !== T.canvas) { T.canvas = c; c.setPointerCapture = () => {}; } // lets the game accept our taps
    return T.canvas;
  };

  // Read the things to collect from the game's save requests: weather tokens, fall leaves and winter kindling.
  const WANT = t => String(t).startsWith('currency-') || /^FallLeaves[123]$/.test(t) || /^WinterTwigs[1-4]$/.test(t);
  const pick = g => [...(g[28] || []), ...(g[29] || [])].filter(i => WANT(i[2])).map(i => ({ id: i[0], gx: i[1][0], gy: i[1][1], type: i[2] }));
  const read = body => {
    try {
      for (const [id, data] of JSON.parse(new URLSearchParams(String(body)).get('f.req'))[0]) {
        if (id === 'S3Guq') T.tokens = pick(JSON.parse(data)[0][2][0]);
      }
    } catch {}
  };

  // The first board arrives in the response to the game's load request.
  const readLoad = text => {
    T.dbg = (T.dbg || 0) + 1; T.last = text.slice(0, 80);
    try {
      for (const line of text.split('\n')) {
        if (!line.startsWith('[["wrb.fr"')) continue;
        for (const r of JSON.parse(line)) {
          if (r[0] !== 'wrb.fr' || r[1] !== 'OFfRAb' || !r[2]) continue;
          T.tokens = pick(JSON.parse(r[2])[0][2][0]);
        }
      }
    } catch {}
  };
  const f = window.fetch;
  window.fetch = function (u, o) {
    if (o && o.body) read(o.body);
    else if (u && typeof u.clone === 'function' && u.method === 'POST') u.clone().text().then(read).catch(() => {});
    const p = f.apply(this, arguments);
    if (String((u && u.url) || u).includes('batchexecute')) p.then(res => res.clone().text().then(readLoad)).catch(() => {});
    return p;
  };

  // World (x, y, z) to page pixels, through the game's camera.
  function screen(t) {
    const h = /^(FallLeaves|WinterTwigs)/.test(t.type || '') ? 0.3 : t.type === 'sparkle' ? 0.6 : 1.0; // leaves and kindling are low, tokens float
    const c = T.camera, r = T.canvas.getBoundingClientRect();
    const v = new THREE.Vector3(t.gx, h, t.gy).project(c); // tokens span 0.5 to 1.5 above (gx, gy)
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, r };
  }

  // Surprise sparkles are not saved anywhere, so find them in the scene: the game places
  // each one at a tile corner offset of exactly (0.375, 0.1, 0.375).
  function sparkles() {
    const out = [];
    if (!T.scene) return out;
    T.scene.traverse(o => {
      if (!o.isMesh || !o.visible) return;
      const p = o.position;
      if (Math.abs(p.y - 0.1) < 0.02 && Math.abs(p.x - Math.round(p.x) - 0.375) < 0.01 && Math.abs(p.z - Math.round(p.z) - 0.375) < 0.01) {
        out.push({ id: 'sp' + p.x + ',' + p.z, gx: p.x, gy: p.z, type: 'sparkle' });
      }
    });
    return out;
  }

  function tap(x, y) {
    const o = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0 };
    T.canvas.dispatchEvent(new PointerEvent('pointerdown', { ...o, buttons: 1 }));
    T.canvas.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0 }));
  }

  // ---- Options (remembered in this browser) ----
  const KINDS = [
    ['sky', 'Day tokens'], ['night', 'Night tokens'], ['rain', 'Rain tokens'], ['snow', 'Snow tokens'],
    ['leaves', 'Fall leaves'], ['twigs', 'Winter kindling'], ['sparkle', 'Surprise sparkles']
  ];
  const opts = { sky: true, night: true, rain: true, snow: true, leaves: true, twigs: true, sparkle: true, pan: true };
  try { Object.assign(opts, JSON.parse(localStorage.getItem('froggyAutoOpts') || '{}')); } catch {}
  const save = () => { try { localStorage.setItem('froggyAutoOpts', JSON.stringify(opts)); } catch {} };
  const kindOf = t => t.type === 'sparkle' ? 'sparkle' : /^FallLeaves/.test(t.type) ? 'leaves' : /^WinterTwigs/.test(t.type) ? 'twigs' : String(t.type).replace('currency-', '');
  const counts = {};

  // ---- Panel, top right ----
  const ui = document.createElement('div');
  ui.style.cssText = 'position:fixed;top:10px;right:10px;z-index:2147483647;width:230px;font:15px/1.35 sans-serif;background:#fffffff2;color:#222;border:2px solid #6a8f3a;border-radius:14px;padding:10px 12px;box-shadow:0 2px 10px #0004;user-select:none';
  // Built with DOM calls only: the game page blocks innerHTML (Trusted Types).
  const el = (tag, css, text, props) => {
    const e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (text) e.textContent = text;
    return Object.assign(e, props || {});
  };
  const head = el('div', 'display:flex;align-items:center;gap:8px');
  head.append(el('b', 'flex:1;font-size:16px', 'Froggy Auto Collect'), el('button', 'font-size:16px;cursor:pointer;border:0;background:none', '–', { id: 'fa-min' }));
  const body = el('div', '', '', { id: 'fa-body' });
  body.append(
    el('button', 'width:100%;margin:8px 0;padding:8px;font-size:15px;font-weight:bold;cursor:pointer;border-radius:8px;border:1px solid #444', '', { id: 'fa-go' }),
    el('div', 'font-weight:bold;margin-bottom:2px', 'Collect:')
  );
  const row = (key, label, countId) => {
    const l = el('label', 'display:flex;align-items:center;gap:6px;cursor:pointer');
    const box = el('input', '', '', { type: 'checkbox' });
    box.dataset.k = key;
    l.append(box, el('span', 'flex:1', label));
    if (countId) l.append(el('span', 'opacity:.7', '', { id: countId }));
    return l;
  };
  for (const [k, label] of KINDS) body.append(row(k, label, 'fa-n-' + k));
  body.append(el('hr', 'margin:6px 0;border:0;border-top:1px solid #ccc'), row('pan', 'Move the map to far items'), el('div', 'margin-top:6px;font-size:13px;opacity:.8', '', { id: 'fa-msg' }));
  ui.append(head, body);
  const $ = id => ui.querySelector('#' + id);
  const say = m => { $('fa-msg').textContent = m; };
  const paint = () => {
    $('fa-go').textContent = T.on ? 'ON  (click to pause)' : 'PAUSED  (click to start)';
    $('fa-go').style.background = T.on ? '#bdf0a0' : '#eee';
    for (const [k] of KINDS) $('fa-n-' + k).textContent = counts[k] || '';
    for (const box of ui.querySelectorAll('input[data-k]')) box.checked = !!opts[box.dataset.k];
  };
  $('fa-go').onclick = () => { T.on = !T.on; paint(); };
  $('fa-min').onclick = () => { const b = $('fa-body'); b.style.display = b.style.display === 'none' ? '' : 'none'; };
  ui.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.k; if (k) { opts[k] = e.target.checked; save(); } });
  paint();
  const mount = () => document.documentElement.appendChild(ui);
  document.documentElement ? mount() : addEventListener('DOMContentLoaded', mount);

  // ---- Panning: drag the map so a far item comes to the middle ----
  let panning = false, lastPan = 0;
  async function pan(from, to) {
    const r = T.canvas.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height * 0.6;
    let dx = (r.left + r.width / 2) - from.x, dy = (r.top + r.height / 2) - from.y;
    const lim = 0.45 * Math.min(r.width, r.height), len = Math.hypot(dx, dy);
    if (len > lim) { dx *= lim / len; dy *= lim / len; }
    const o = { bubbles: true, cancelable: true, composed: true, pointerId: 9, pointerType: 'touch', isPrimary: true, button: 0 };
    const at = (type, x, y, b) => T.canvas.dispatchEvent(new PointerEvent(type, { ...o, clientX: x, clientY: y, buttons: b }));
    panning = true;
    try {
      at('pointerdown', cx, cy, 1);
      for (let i = 1; i <= 10; i++) { at('pointermove', cx + dx * i / 10, cy + dy * i / 10, 1); await new Promise(r => setTimeout(r, 25)); }
      at('pointerup', cx + dx, cy + dy, 0);
    } finally { panning = false; lastPan = Date.now(); }
  }

  // ---- Main loop ----
  const inReach = (p, r) => !(p.x < r.left + 6 || p.y < r.top + 6 || p.x > r.right - 6 || p.y > r.bottom - 6) &&
    !((p.x - r.left < 360 && p.y - r.top < 150) || (p.x - r.left < 110 && r.bottom - p.y < 120)) &&
    document.elementFromPoint(p.x, p.y) === T.canvas;

  const tick = () => {
    if (!T.on || !T.camera || !canvas() || panning) return;
    const all = [...T.tokens, ...sparkles()];
    for (const [id, rec] of [...T.tried]) {
      if (!all.some(t => t.id === id)) { T.tried.delete(id); counts[rec.kind] = (counts[rec.kind] || 0) + 1; paint(); }
    }
    const now = Date.now();
    const todo = all.filter(t => opts[kindOf(t)]).filter(t => {
      const rec = T.tried.get(t.id);
      return !rec || (rec.n < 4 && now - rec.t > 5000); // retry later, in case the first tap was missed
    });
    if (!todo.length) return say(all.length ? 'Waiting…' : 'Watching for items.');
    let far = null;
    for (const t of todo) {
      const p = screen(t);
      if (inReach(p, p.r)) {
        const rec = T.tried.get(t.id) || { n: 0, kind: kindOf(t) };
        T.tried.set(t.id, { n: rec.n + 1, t: now, kind: rec.kind });
        tap(p.x, p.y);
        return say(`Collecting ${KINDS.find(k => k[0] === rec.kind)[1].toLowerCase()}…`);
      }
      far = far || p;
    }
    // Everything left is off screen or hidden.
    if (far && opts.pan && now - lastPan > 2500) { say('Moving the map to the next item…'); pan(far); }
    else say('Items are off screen or hidden.');
  };
  T.tick = tick;
  setInterval(tick, 1000);
  T.screen = screen; T.sparkles = sparkles; T.getCanvas = canvas;
  window.__froggyState = T;
})();
