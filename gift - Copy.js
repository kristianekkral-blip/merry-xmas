/* ============================================================
   CELOOBRAZOVKOVÝ DÁREK – trhání balicího papíru
   ============================================================ */
(function () {
  'use strict';

  const paperCanvas = document.getElementById('paper');
  const pctx = paperCanvas.getContext('2d');
  const contentEl = document.getElementById('content');
  const hintEl = document.getElementById('hint');
  const openBtn = document.getElementById('open-btn');
  const launchBtn = document.getElementById('launch-btn');
  const WP = window.WrappingPattern;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ===================== SNĚH ===================== */
  (function snow() {
    const container = document.getElementById('snow');
    for (let i = 0; i < 60; i++) {
      const fl = document.createElement('div');
      fl.className = 'snowflake';
      const size = Math.random() * 5 + 1.5;
      fl.style.width = size + 'px';
      fl.style.height = size + 'px';
      fl.style.left = Math.random() * 100 + 'vw';
      fl.style.top = Math.random() * 100 + 'vh';
      fl.style.opacity = Math.random() * 0.55 + 0.2;
      fl.style.animationDuration = (Math.random() * 5 + 4) + 's';
      fl.style.animationDelay = Math.random() * 10 + 's';
      container.appendChild(fl);
    }
  })();

  /* ===================== STAV ===================== */
  let W = 0, H = 0, DPR = 1;
  let paperLayer = null, lctx = null;
  let tornGrid = null, gridCols = 0, gridRows = 0, tornCount = 0, totalCells = 0;
  const GRID = 22;
  const TORN_SHOW_BTN = 0.09;
  const TORN_AUTO_OPEN = 0.40;

  let ready = false, opened = false, ripping = false;
  let tearRadius = 60;
  let scraps = [];
  let chunks = [];
  let ripStart = 0;
  let rafId = null, lastFrame = 0;
  let pointerDown = false, lastPoint = null, lastMoveT = 0;
  let pointerVel = { x: 0, y: 0 };
  let hintHidden = false;
  let autoOpenTimer = null;
  let noiseTile = null;
  let paperImg = null;

  /* ===================== VELIKOST ===================== */
  function resizeCanvases() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth;
    H = window.innerHeight;
    paperCanvas.width = Math.round(W * DPR);
    paperCanvas.height = Math.round(H * DPR);
    paperCanvas.style.width = W + 'px';
    paperCanvas.style.height = H + 'px';
    pctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    paperLayer = document.createElement('canvas');
    paperLayer.width = W;
    paperLayer.height = H;
    lctx = paperLayer.getContext('2d');

    tearRadius = clamp(Math.min(W, H) * 0.075, 26, 82);
    gridCols = Math.ceil(W / GRID);
    gridRows = Math.ceil(H / GRID);
    tornGrid = new Uint8Array(gridCols * gridRows);
    tornCount = 0;
    totalCells = gridCols * gridRows;
  }

  /* ===================== PAPÍROVÝ PODKLAD ===================== */
  function makeNoise() {
    if (noiseTile) return noiseTile;
    const c = document.createElement('canvas');
    c.width = 160; c.height = 160;
    const g = c.getContext('2d');
    const id = g.createImageData(160, 160);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = Math.random() * 255;
      id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
      id.data[i + 3] = Math.random() * 16;
    }
    g.putImageData(id, 0, 0);
    noiseTile = c;
    return c;
  }

  function satinStops(g) {
    g.addColorStop(0.00, '#9a6516');
    g.addColorStop(0.08, '#d79a2b');
    g.addColorStop(0.22, '#f9d976');
    g.addColorStop(0.34, '#fdeaa8');
    g.addColorStop(0.50, '#f2bd3f');
    g.addColorStop(0.68, '#c9861d');
    g.addColorStop(0.82, '#f6cf63');
    g.addColorStop(0.93, '#c58a22');
    g.addColorStop(1.00, '#8f5c12');
  }

  function drawBow(g, u) {
    function tail(mirror) {
      g.save();
      if (mirror) g.scale(-1, 1);
      g.beginPath();
      g.moveTo(-u * 0.05, u * 0.10);
      g.bezierCurveTo(u * 0.55, u * 0.35, u * 1.05, u * 1.15, u * 1.32, u * 2.35);
      g.lineTo(u * 0.98, u * 1.98);
      g.lineTo(u * 0.76, u * 2.42);
      g.bezierCurveTo(u * 0.62, u * 1.58, u * 0.22, u * 0.88, -u * 0.32, u * 0.28);
      g.closePath();
      const tg = g.createLinearGradient(0, 0, u * 1.2, u * 2.3);
      tg.addColorStop(0, '#f7d364');
      tg.addColorStop(0.5, '#e0a12b');
      tg.addColorStop(1, '#b3721a');
      g.fillStyle = tg;
      g.shadowColor = 'rgba(50,25,5,.3)';
      g.shadowBlur = u * 0.25;
      g.shadowOffsetY = u * 0.08;
      g.fill();
      g.shadowColor = 'transparent';
      g.strokeStyle = 'rgba(255,244,200,.5)';
      g.lineWidth = u * 0.07;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(u * 0.18, u * 0.45);
      g.bezierCurveTo(u * 0.55, u * 0.8, u * 0.85, u * 1.35, u * 1.0, u * 2.0);
      g.stroke();
      g.restore();
    }

    function loop(mirror) {
      g.save();
      if (mirror) g.scale(-1, 1);
      // vnější smyčka
      g.beginPath();
      g.moveTo(0, -u * 0.20);
      g.bezierCurveTo(u * 0.70, -u * 1.28, u * 2.10, -u * 1.34, u * 2.18, -u * 0.38);
      g.bezierCurveTo(u * 2.24, u * 0.48, u * 1.15, u * 0.78, 0, u * 0.22);
      g.closePath();
      const lg = g.createLinearGradient(u * 0.2, -u * 1.2, u * 1.5, u * 0.8);
      lg.addColorStop(0, '#fde9a2');
      lg.addColorStop(0.4, '#f3c24a');
      lg.addColorStop(0.75, '#d6921f');
      lg.addColorStop(1, '#a96c18');
      g.fillStyle = lg;
      g.shadowColor = 'rgba(50,25,5,.3)';
      g.shadowBlur = u * 0.28;
      g.shadowOffsetY = u * 0.1;
      g.fill();
      g.shadowColor = 'transparent';
      // vnitřní prohlubeň
      g.beginPath();
      g.moveTo(u * 0.20, -u * 0.05);
      g.bezierCurveTo(u * 0.68, -u * 0.70, u * 1.50, -u * 0.78, u * 1.66, -u * 0.32);
      g.bezierCurveTo(u * 1.72, u * 0.14, u * 0.95, u * 0.38, u * 0.20, u * 0.06);
      g.closePath();
      const hg = g.createLinearGradient(u * 0.4, -u * 0.6, u * 1.4, u * 0.3);
      hg.addColorStop(0, 'rgba(150,86,14,.85)');
      hg.addColorStop(0.5, 'rgba(196,124,24,.55)');
      hg.addColorStop(1, 'rgba(120,66,10,.9)');
      g.fillStyle = hg;
      g.fill();
      // lesk horního okraje
      g.strokeStyle = 'rgba(255,248,214,.75)';
      g.lineWidth = u * 0.08;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(u * 0.30, -u * 0.42);
      g.bezierCurveTo(u * 0.78, -u * 1.02, u * 1.72, -u * 1.06, u * 2.0, -u * 0.56);
      g.stroke();
      // záhyby
      g.strokeStyle = 'rgba(130,75,12,.35)';
      g.lineWidth = u * 0.045;
      g.beginPath();
      g.moveTo(u * 0.10, -u * 0.08);
      g.quadraticCurveTo(u * 0.7, -u * 0.45, u * 1.25, -u * 0.55);
      g.stroke();
      g.beginPath();
      g.moveTo(u * 0.10, u * 0.06);
      g.quadraticCurveTo(u * 0.7, u * 0.22, u * 1.2, u * 0.06);
      g.stroke();
      g.restore();
    }

    tail(false); tail(true);
    loop(false); loop(true);

    // uzlík
    g.save();
    g.shadowColor = 'rgba(50,25,5,.35)';
    g.shadowBlur = u * 0.25;
    g.shadowOffsetY = u * 0.08;
    const kg = g.createRadialGradient(-u * 0.12, -u * 0.2, u * 0.05, 0, 0, u * 0.62);
    kg.addColorStop(0, '#fdeaa8');
    kg.addColorStop(0.55, '#eeb733');
    kg.addColorStop(1, '#a56716');
    g.fillStyle = kg;
    g.beginPath();
    g.ellipse(0, 0, u * 0.42, u * 0.56, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.strokeStyle = 'rgba(255,248,214,.6)';
    g.lineWidth = u * 0.06;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-u * 0.22, -u * 0.28);
    g.quadraticCurveTo(-u * 0.05, -u * 0.48, u * 0.15, -u * 0.32);
    g.stroke();
  }

  function drawRibbonAndBow(cx, cy) {
    const u = clamp(Math.min(W, H) * 0.085, 46, 110);
    const half = u / 2;

    // svislý pruh
    let gv = lctx.createLinearGradient(cx - half, 0, cx + half, 0);
    satinStops(gv);
    lctx.fillStyle = gv;
    lctx.fillRect(cx - half, 0, u, H);

    // vodorovný pruh
    let gh = lctx.createLinearGradient(0, cy - half, 0, cy + half);
    satinStops(gh);
    lctx.fillStyle = gh;
    lctx.fillRect(0, cy - half, W, u);

    // stínky na okrajích
    lctx.fillStyle = 'rgba(70,35,5,.22)';
    lctx.fillRect(cx - half, 0, 2, H);
    lctx.fillRect(cx + half - 2, 0, 2, H);
    lctx.fillRect(0, cy - half, W, 2);
    lctx.fillRect(0, cy + half - 2, W, 2);

    // prošívání
    lctx.save();
    lctx.strokeStyle = 'rgba(120,70,10,.42)';
    lctx.lineWidth = 1.5;
    lctx.setLineDash([7, 6]);
    lctx.beginPath();
    lctx.moveTo(cx - half + 7, 0); lctx.lineTo(cx - half + 7, H);
    lctx.moveTo(cx + half - 7, 0); lctx.lineTo(cx + half - 7, H);
    lctx.moveTo(0, cy - half + 7); lctx.lineTo(W, cy - half + 7);
    lctx.moveTo(0, cy + half - 7); lctx.lineTo(W, cy + half - 7);
    lctx.stroke();
    lctx.restore();

    // měkký stín pod mašlí
    lctx.save();
    lctx.translate(cx, cy + u * 0.95);
    lctx.scale(1, 0.35);
    const sh = lctx.createRadialGradient(0, 0, u * 0.3, 0, 0, u * 2.8);
    sh.addColorStop(0, 'rgba(60,30,5,.32)');
    sh.addColorStop(1, 'rgba(60,30,5,0)');
    lctx.fillStyle = sh;
    lctx.beginPath();
    lctx.arc(0, 0, u * 2.8, 0, Math.PI * 2);
    lctx.fill();
    lctx.restore();

    lctx.save();
    lctx.translate(cx, cy);
    drawBow(lctx, u);
    lctx.restore();
  }

  function star4(g, x, y, r) {
    g.save();
    g.translate(x, y);
    g.fillStyle = '#f0ad1c';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const rr = (i % 2 === 0) ? r : r * 0.32;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
    g.fillStyle = '#fff3c4';
    g.beginPath();
    g.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function fitFont(text, weight, family, maxWidth, start) {
    let s = start;
    while (s > 12) {
      lctx.font = weight + ' ' + s + 'px ' + family;
      if (lctx.measureText(text).width <= maxWidth) break;
      s -= 2;
    }
    return s;
  }

  function drawTitleAndSubtitle() {
    const cx = W / 2;
    const titleY = H * 0.245;
    const title = 'Veselé Vánoce';
    let ts = Math.max(34, Math.min(W * 0.105, H * 0.135, 150));
    ts = fitFont(title, 800, 'Fredoka, sans-serif', W * 0.86, ts);

    lctx.save();
    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    lctx.lineJoin = 'round';
    lctx.font = '800 ' + ts + 'px Fredoka, sans-serif';

    // krémový obrys + stín
    lctx.save();
    lctx.shadowColor = 'rgba(60,20,5,.42)';
    lctx.shadowBlur = ts * 0.10;
    lctx.shadowOffsetY = ts * 0.07;
    lctx.lineWidth = ts * 0.20;
    lctx.strokeStyle = '#fff8ea';
    lctx.strokeText(title, cx, titleY);
    lctx.restore();
    lctx.lineWidth = ts * 0.20;
    lctx.strokeStyle = '#fff8ea';
    lctx.strokeText(title, cx, titleY);

    // červený gradient
    const grad = lctx.createLinearGradient(0, titleY - ts * 0.55, 0, titleY + ts * 0.55);
    grad.addColorStop(0, '#ef2a3a');
    grad.addColorStop(0.5, '#c81e1e');
    grad.addColorStop(1, '#8e1212');
    lctx.fillStyle = grad;
    lctx.fillText(title, cx, titleY);

    // podtitul
    const sub = 'Roztrhni mě a objev svůj dárek';
    let ss = Math.max(20, ts * 0.42);
    ss = fitFont(sub, 700, 'Caveat, cursive', W * 0.8, ss);
    const subY = titleY + ts * 0.5 + ss * 0.85;
    lctx.font = '700 ' + ss + 'px Caveat, cursive';
    lctx.save();
    lctx.shadowColor = 'rgba(60,20,5,.3)';
    lctx.shadowBlur = ss * 0.15;
    lctx.shadowOffsetY = ss * 0.08;
    lctx.lineWidth = ss * 0.28;
    lctx.strokeStyle = '#fff8ea';
    lctx.strokeText(sub, cx, subY);
    lctx.restore();
    lctx.fillStyle = '#1f6b3a';
    lctx.fillText(sub, cx, subY);

    // jiskřičky kolem nadpisu
    lctx.font = '800 ' + ts + 'px Fredoka, sans-serif';
    const tw = lctx.measureText(title).width;
    const sp = [
      [cx - tw / 2 - ts * 0.42, titleY - ts * 0.44, ts * 0.24],
      [cx + tw / 2 + ts * 0.44, titleY - ts * 0.34, ts * 0.29],
      [cx - tw / 2 - ts * 0.28, titleY + ts * 0.52, ts * 0.19],
      [cx + tw / 2 + ts * 0.34, titleY + ts * 0.54, ts * 0.21],
      [cx - tw * 0.28, titleY - ts * 0.74, ts * 0.15],
      [cx + tw * 0.30, titleY - ts * 0.72, ts * 0.17]
    ];
    for (const s of sp) {
      star4(lctx, clamp(s[0], ts * 0.2, W - ts * 0.2), s[1], s[2]);
    }
    lctx.restore();
  }

  function buildPaperTexture() {
    lctx.clearRect(0, 0, W, H);

    const base = Math.round(clamp(Math.min(W, H) * 0.47, 260, 470));
    const supportsPatTransform = (typeof DOMMatrix !== 'undefined') &&
      (typeof CanvasPattern !== 'undefined') && ('setTransform' in CanvasPattern.prototype);
    const res = supportsPatTransform ? 2 : 1;

    let tile;
    if (paperImg) {
      // Vlastní obrázek papíru (wrapping-paper.png) – ořízneme na čtverec a dlaždicově opakujeme
      const S = Math.round(base * res);
      tile = document.createElement('canvas');
      tile.width = S; tile.height = S;
      const tg = tile.getContext('2d');
      tg.fillStyle = '#fbf5e6';
      tg.fillRect(0, 0, S, S);
      const iw = paperImg.naturalWidth || paperImg.width;
      const ih = paperImg.naturalHeight || paperImg.height;
      const side = Math.min(iw, ih);
      tg.drawImage(paperImg, (iw - side) / 2, (ih - side) / 2, side, side, 0, 0, S, S);
    } else {
      tile = WP.makeTile(base, res);
    }
    const pat = lctx.createPattern(tile, 'repeat');
    if (supportsPatTransform) pat.setTransform(new DOMMatrix().scale(1 / res));
    lctx.fillStyle = pat;
    lctx.fillRect(0, 0, W, H);

    // zrnitost papíru
    lctx.save();
    lctx.fillStyle = lctx.createPattern(makeNoise(), 'repeat');
    lctx.fillRect(0, 0, W, H);
    lctx.restore();

    // jemné ztmavení krajů
    const vg = lctx.createRadialGradient(W * 0.5, H * 0.42, Math.min(W, H) * 0.25, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(80,45,15,0)');
    vg.addColorStop(1, 'rgba(60,30,10,.2)');
    lctx.fillStyle = vg;
    lctx.fillRect(0, 0, W, H);

    drawRibbonAndBow(W / 2, H * 0.565);
    drawTitleAndSubtitle();
  }

  /* ===================== TRHÁNÍ PAPÍRU ===================== */
  function spawnScrap(px, py) {
    if (scraps.length >= 80) return;
    const s = 6 + Math.floor(Math.random() * 9);
    const sx = clamp(Math.round(px - s / 2), 0, Math.max(0, W - s));
    const sy = clamp(Math.round(py - s / 2), 0, Math.max(0, H - s));
    const pxData = lctx.getImageData(sx + (s >> 1), sy + (s >> 1), 1, 1).data;
    if (pxData[3] < 30) return;

    const c = document.createElement('canvas');
    c.width = s; c.height = s;
    const sg = c.getContext('2d');
    sg.drawImage(paperLayer, sx, sy, s, s, 0, 0, s, s);
    // ořízneme kousek do nepravidelného tvaru, ať to není čtvereček
    sg.globalCompositeOperation = 'destination-in';
    sg.fillStyle = '#000';
    sg.beginPath();
    const corners = 5 + ((Math.random() * 2) | 0);
    for (let i = 0; i < corners; i++) {
      const a = (i / corners) * Math.PI * 2 + Math.random() * 0.5;
      const rr = s * (0.32 + Math.random() * 0.2);
      const px2 = s / 2 + Math.cos(a) * rr;
      const py2 = s / 2 + Math.sin(a) * rr;
      if (i === 0) sg.moveTo(px2, py2); else sg.lineTo(px2, py2);
    }
    sg.closePath();
    sg.fill();
    scraps.push({
      img: c, size: s,
      x: sx + s / 2, y: sy + s / 2,
      vx: pointerVel.x * 0.16 + (Math.random() - 0.5) * 240,
      vy: pointerVel.y * 0.12 - Math.random() * 190 + 30,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 11,
      phase: Math.random() * Math.PI * 2,
      sway: 60 + Math.random() * 110,
      life: 0, ttl: 1.3 + Math.random() * 1.3
    });
  }

  function markTorn(x, y, r) {
    const r2 = r * r;
    const c0 = Math.max(0, Math.floor((x - r) / GRID));
    const c1 = Math.min(gridCols - 1, Math.floor((x + r) / GRID));
    const r0 = Math.max(0, Math.floor((y - r) / GRID));
    const r1 = Math.min(gridRows - 1, Math.floor((y + r) / GRID));
    for (let gr = r0; gr <= r1; gr++) {
      const cy = gr * GRID + GRID / 2;
      for (let gc = c0; gc <= c1; gc++) {
        const ci = gr * gridCols + gc;
        if (tornGrid[ci]) continue;
        const cx = gc * GRID + GRID / 2;
        if ((cx - x) * (cx - x) + (cy - y) * (cy - y) <= r2) {
          tornGrid[ci] = 1;
          tornCount++;
        }
      }
    }
  }

  function eraseAt(x, y) {
    const baseR = tearRadius * (0.86 + Math.random() * 0.28);
    const n = 16;
    const rot0 = Math.random() * Math.PI * 2;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = rot0 + (i / n) * Math.PI * 2;
      const rr = baseR * (0.62 + Math.random() * 0.55);
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
    }

    // kousky papíru se odtrhnou ještě před vyříznutím díry
    if (scraps.length < 78 && Math.random() < 0.85) {
      const count = 1 + (Math.random() < 0.35 ? 1 : 0);
      for (let k = 0; k < count; k++) {
        const p = pts[(Math.random() * n) | 0];
        spawnScrap(p[0], p[1]);
      }
    }

    const path = new Path2D();
    path.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n; i++) path.lineTo(pts[i][0], pts[i][1]);
    path.closePath();

    // Zjistíme, které hrany nové díry skutečně sousedí s papírem
    // (hrany uvnitř už existující díry přeskočíme, aby v díře nezůstávaly oblouky).
    const edgePath = new Path2D();
    for (let i = 0; i < n; i++) {
      const p1 = pts[i], p2 = pts[(i + 1) % n];
      const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = dy / len, ny = -dx / len; // ven směrem od středu díry
      const mx = (p1[0] + p2[0]) / 2 + nx * 4;
      const my = (p1[1] + p2[1]) / 2 + ny * 4;
      if (mx < 0 || my < 0 || mx >= W || my >= H) continue;
      const a = lctx.getImageData(Math.round(mx), Math.round(my), 1, 1).data[3];
      if (a > 40) {
        edgePath.moveTo(p1[0], p1[1]);
        edgePath.lineTo(p2[0], p2[1]);
      }
    }

    lctx.save();
    lctx.globalCompositeOperation = 'destination-out';
    lctx.fillStyle = '#000'; // plně neprůhledný zdroj = plné vyříznutí díry
    lctx.fill(path);

    // jemný bělavý okraj roztrženého papíru (kreslí se jen do vzniklé díry)
    lctx.globalCompositeOperation = 'destination-over';
    lctx.lineCap = 'round';
    lctx.strokeStyle = 'rgba(120,100,70,.3)';
    lctx.lineWidth = 7;
    lctx.stroke(edgePath);
    lctx.strokeStyle = 'rgba(252,247,237,.95)';
    lctx.lineWidth = 4.5;
    lctx.stroke(edgePath);
    lctx.restore();

    markTorn(x, y, baseR * 0.82);
    updateProgress();
  }

  function updateProgress() {
    const f = totalCells ? tornCount / totalCells : 0;
    if (!hintHidden && tornCount > 0) {
      hintHidden = true;
      hintEl.classList.add('hidden');
    }
    if (f >= TORN_SHOW_BTN) openBtn.classList.add('show');
    if (f >= TORN_AUTO_OPEN && !opened && !autoOpenTimer) {
      autoOpenTimer = setTimeout(function () {
        autoOpenTimer = null;
        if (!opened) openGift();
      }, 260);
    }
  }

  /* ===================== ODLETUJÍCÍ KOUSKY ===================== */
  function drawScraps(dt) {
    for (let i = scraps.length - 1; i >= 0; i--) {
      const sc = scraps[i];
      sc.life += dt;
      sc.vy += 1500 * dt;
      sc.vx += Math.sin(sc.life * 7 + sc.phase) * sc.sway * 4 * dt;
      sc.vx *= (1 - 0.6 * dt);
      sc.x += sc.vx * dt;
      sc.y += sc.vy * dt;
      sc.rot += sc.vr * dt;
      if (sc.life > sc.ttl || sc.y > H + 40) { scraps.splice(i, 1); continue; }
      const fade = sc.life > sc.ttl * 0.65 ? 1 - (sc.life - sc.ttl * 0.65) / (sc.ttl * 0.35) : 1;
      pctx.save();
      pctx.globalAlpha = clamp(fade, 0, 1);
      pctx.translate(sc.x, sc.y);
      pctx.rotate(sc.rot);
      pctx.drawImage(sc.img, -sc.size / 2, -sc.size / 2);
      pctx.restore();
    }
  }

  /* ===================== OTEVŘENÍ DÁRKU ===================== */
  function chunkHasPaper(x, y, w, h) {
    const c0 = Math.max(0, Math.floor(x / GRID));
    const c1 = Math.min(gridCols - 1, Math.floor((x + w - 0.01) / GRID));
    const r0 = Math.max(0, Math.floor(y / GRID));
    const r1 = Math.min(gridRows - 1, Math.floor((y + h - 0.01) / GRID));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (!tornGrid[r * gridCols + c]) return true;
      }
    }
    return false;
  }

  function prepareChunks() {
    chunks = [];
    const target = clamp(Math.min(W, H) * 0.24, 90, 260);
    const cols = Math.max(2, Math.round(W / target));
    const rows = Math.max(2, Math.round(H / target));
    const cw = W / cols, ch = H / rows;
    const cx0 = W / 2, cy0 = H / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw, y = r * ch;
        if (!chunkHasPaper(x, y, cw, ch)) continue;
        const px = Math.floor(x), py = Math.floor(y);
        const pw = Math.min(W - px, Math.ceil(cw));
        const ph = Math.min(H - py, Math.ceil(ch));
        if (pw <= 0 || ph <= 0) continue;
        const cv = document.createElement('canvas');
        cv.width = pw; cv.height = ph;
        cv.getContext('2d').drawImage(paperLayer, px, py, pw, ph, 0, 0, pw, ph);
        const mx = px + pw / 2, my = py + ph / 2;
        let dx = mx - cx0, dy = my - cy0;
        const len = Math.hypot(dx, dy) || 1;
        dx /= len; dy /= len;
        const speed = 260 + Math.random() * 480;
        chunks.push({
          img: cv, w: pw, h: ph, x: mx, y: my,
          vx: dx * speed + (Math.random() - 0.5) * 240,
          vy: dy * speed * 0.5 - 180 - Math.random() * 220,
          rot: 0, vr: (Math.random() - 0.5) * 6.5,
          life: 0, ttl: 1.5 + Math.random() * 0.8,
          delay: Math.hypot(mx - cx0, my - cy0) / Math.max(W, H) * 0.08
        });
      }
    }
  }

  function drawChunks(dt, now) {
    const t = (now - ripStart) / 1000;
    for (let i = chunks.length - 1; i >= 0; i--) {
      const ch = chunks[i];
      if (t >= ch.delay) {
        ch.life += dt;
        ch.vy += 1700 * dt;
        ch.vx *= (1 - 0.3 * dt);
        ch.x += ch.vx * dt;
        ch.y += ch.vy * dt;
        ch.rot += ch.vr * dt;
      }
      if (ch.life > ch.ttl || ch.y > H + ch.h) { chunks.splice(i, 1); continue; }
      const fadeStart = ch.ttl * 0.6;
      const fade = ch.life > fadeStart ? 1 - (ch.life - fadeStart) / (ch.ttl - fadeStart) : 1;
      pctx.save();
      pctx.globalAlpha = clamp(fade, 0, 1);
      pctx.translate(ch.x, ch.y);
      pctx.rotate(ch.rot);
      pctx.drawImage(ch.img, -ch.w / 2, -ch.h / 2);
      pctx.restore();
    }
    if (chunks.length === 0 && t > 0.25) ripping = false;
  }

  function openGift() {
    if (opened) return;
    opened = true;
    pointerDown = false;
    if (autoOpenTimer) { clearTimeout(autoOpenTimer); autoOpenTimer = null; }
    openBtn.classList.remove('show');
    openBtn.style.display = 'none';
    hintEl.classList.add('hidden');
    hintEl.style.display = 'none';
    paperCanvas.style.pointerEvents = 'none';

    prepareChunks();
    ripping = true;
    ripStart = performance.now();
    lastFrame = ripStart;

    contentEl.style.display = 'flex';
    contentEl.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(function () { contentEl.classList.add('show'); });
  }

  /* ===================== VYKRESLOVACÍ SMYČKA ===================== */
  function stopLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
  }

  function renderFrame(now) {
    if (!ready) return false;
    const dt = Math.min(0.045, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;

    pctx.clearRect(0, 0, W, H);

    if (ripping) {
      drawChunks(dt, now);
    } else if (!opened) {
      pctx.drawImage(paperLayer, 0, 0, W, H);
      drawScraps(dt);
    } else {
      drawScraps(dt);
      if (scraps.length === 0) {
        paperCanvas.style.display = 'none';
        return false;
      }
    }
    return true;
  }

  function renderLoop(now) {
    rafId = null;
    if (renderFrame(now)) rafId = requestAnimationFrame(renderLoop);
  }

  /* ===================== OVLÁDÁNÍ ===================== */
  function getPos(e) {
    const r = paperCanvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function endPointer() {
    pointerDown = false;
    pointerVel.x = 0;
    pointerVel.y = 0;
  }

  paperCanvas.addEventListener('pointerdown', function (e) {
    if (!ready || opened) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    pointerDown = true;
    try { paperCanvas.setPointerCapture(e.pointerId); } catch (err) {}
    const p = getPos(e);
    lastPoint = p;
    lastMoveT = performance.now();
    pointerVel.x = 0;
    pointerVel.y = 0;
    eraseAt(p.x, p.y);
  });

  paperCanvas.addEventListener('pointermove', function (e) {
    if (!pointerDown || !ready || opened) return;
    const p = getPos(e);
    const dx = p.x - lastPoint.x;
    const dy = p.y - lastPoint.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) return;

    const now = performance.now();
    const mdt = Math.max(8, now - lastMoveT) / 1000;
    lastMoveT = now;
    pointerVel.x = clamp(dx / mdt, -1800, 1800);
    pointerVel.y = clamp(dy / mdt, -1800, 1800);

    const from = lastPoint;
    const steps = Math.max(1, Math.ceil(dist / (tearRadius * 0.62)));
    for (let i = 1; i <= steps; i++) {
      if (opened) break;
      const t = i / steps;
      eraseAt(from.x + dx * t, from.y + dy * t);
    }
    lastPoint = p;
  });

  paperCanvas.addEventListener('pointerup', endPointer);
  paperCanvas.addEventListener('pointercancel', endPointer);
  window.addEventListener('blur', endPointer);

  openBtn.addEventListener('click', function () { openGift(); });

  launchBtn.addEventListener('click', function () {
    window.location.href = 'BEBUSH GAME.html';
  });

  /* ===================== ZMĚNA VELIKOSTI ===================== */
  let resizeTimer = null;
  window.addEventListener('resize', function () {
    if (opened || !ready) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (opened) return;
      resizeCanvases();
      scraps = [];
      buildPaperTexture();
      tornCount = 0;
      tornGrid.fill(0);
      openBtn.classList.remove('show');
      if (autoOpenTimer) { clearTimeout(autoOpenTimer); autoOpenTimer = null; }
      lastFrame = performance.now();
      renderFrame(lastFrame);
    }, 220);
  });

  /* ===================== START ===================== */
  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('img')); };
      img.src = src;
    });
  }

  async function tryLoadPaperImage() {
    const names = ['wrapping-paper.png', 'wrapping-paper.jpg', 'wrapping-paper.jpeg', 'wrapping-paper.webp'];
    for (const n of names) {
      try { return await loadImage(n); } catch (err) {}
    }
    return null;
  }

  async function init() {
    resizeCanvases();
    paperImg = await tryLoadPaperImage();

    if (document.fonts && document.fonts.load) {
      try {
        await Promise.all([
          document.fonts.load('800 80px Fredoka'),
          document.fonts.load('700 60px Caveat'),
          document.fonts.load('700 16px Rubik')
        ]);
      } catch (err) {}
    }

    buildPaperTexture();
    ready = true;
    lastFrame = performance.now();
    renderFrame(lastFrame); // první vykreslení hned, ne až v rAF
    rafId = requestAnimationFrame(renderLoop);
  }

  init();
})();
