/* ============================================================
   VÁNOČNÍ BALICÍ PAPÍR – vektorový vzor kreslený na canvas
   Vzor se skládá ze 4 zrcadlově překlopených kopií (2×2),
   takže na sebe dlaždice vždy plynule navazuje.
   ============================================================ */
(function () {
  'use strict';

  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      this.moveTo(x + r, y);
      this.arcTo(x + w, y, x + w, y + h, r);
      this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r);
      this.arcTo(x, y, x + w, y, r);
      this.closePath();
      return this;
    };
  }

  const PAL = {
    cream: '#fbf5e6',
    red: '#c62828', redDark: '#9f1d1d', redLight: '#e05a4b',
    green: '#2f7048', greenDark: '#235537', greenLight: '#4c9160',
    gold: '#d9a520', goldLight: '#f3cb63', goldDark: '#b07f12',
    brown: '#8a5a2b', brownDark: '#6b4420', tan: '#c99a64',
    skin: '#f4cfa8', blush: '#ec9a8a', white: '#fffdf7',
    ink: '#4a2d16', orange: '#e07a2f'
  };

  function ell(g, x, y, rx, ry, fill, rot) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
  }
  function circ(g, x, y, r, fill) { ell(g, x, y, r, r, fill); }

  function star(g, x, y, rOut, rIn, fill, points) {
    points = points || 5;
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = -Math.PI / 2 + i * Math.PI / points;
      const rr = (i % 2) ? rIn : rOut;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  }

  function sparkleStar(g, x, y, r, col) {
    g.save();
    g.translate(x, y);
    g.fillStyle = col || PAL.gold;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const rr = (i % 2 === 0) ? r : r * 0.3;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
    g.restore();
  }

  function flake(g, x, y, r, col) {
    g.save();
    g.translate(x, y);
    g.strokeStyle = col;
    g.lineWidth = Math.max(1.2, r * 0.2);
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.rotate(Math.PI / 3);
      g.beginPath();
      g.moveTo(0, 0); g.lineTo(0, -r);
      g.moveTo(0, -r * 0.55); g.lineTo(r * 0.28, -r * 0.82);
      g.moveTo(0, -r * 0.55); g.lineTo(-r * 0.28, -r * 0.82);
      g.stroke();
    }
    g.restore();
  }

  /* ---------- STROMEK ---------- */
  function drawTree(g, x, y, s, rot) {
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s);
    // kmen
    g.fillStyle = PAL.brown;
    g.beginPath(); g.roundRect(-6, 27, 12, 16, 3); g.fill();
    // tři patra větví
    const tiers = [
      { y: -46, w: 22, h: 34, col: PAL.greenLight },
      { y: -22, w: 32, h: 38, col: PAL.green },
      { y: 6, w: 42, h: 40, col: PAL.greenDark }
    ];
    for (const t of tiers) {
      g.fillStyle = t.col;
      g.beginPath();
      g.moveTo(0, t.y);
      g.quadraticCurveTo(t.w * 0.55, t.y + t.h * 0.78, t.w, t.y + t.h);
      g.quadraticCurveTo(t.w * 0.55, t.y + t.h + 7, 0, t.y + t.h + 2);
      g.quadraticCurveTo(-t.w * 0.55, t.y + t.h + 7, -t.w, t.y + t.h);
      g.quadraticCurveTo(-t.w * 0.55, t.y + t.h * 0.78, 0, t.y);
      g.closePath();
      g.fill();
    }
    // sněhové čepičky na okrajích
    g.strokeStyle = 'rgba(255,253,247,.85)';
    g.lineWidth = 3.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-tiers[1].w * 0.75, tiers[1].y + tiers[1].h - 1);
    g.quadraticCurveTo(0, tiers[1].y + tiers[1].h + 7, tiers[1].w * 0.75, tiers[1].y + tiers[1].h - 1);
    g.stroke();
    g.beginPath();
    g.moveTo(-tiers[2].w * 0.72, tiers[2].y + tiers[2].h - 1);
    g.quadraticCurveTo(0, tiers[2].y + tiers[2].h + 7, tiers[2].w * 0.72, tiers[2].y + tiers[2].h - 1);
    g.stroke();
    // ozdoby
    const orns = [
      [-12, -20, PAL.red], [10, -8, PAL.goldLight], [-22, 6, PAL.goldLight],
      [0, 14, PAL.redLight], [22, 16, PAL.red], [-8, 22, PAL.goldLight],
      [14, 28, PAL.red], [-30, 12, PAL.red], [30, 22, PAL.goldLight]
    ];
    for (const o of orns) {
      circ(g, o[0], o[1], 3.2, o[2]);
      circ(g, o[0] - 1, o[1] - 1, 1.1, 'rgba(255,255,255,.7)');
    }
    // hvězda
    star(g, 0, -52, 10, 4.2, PAL.gold);
    g.restore();
  }

  /* ---------- SANTA ---------- */
  function drawSanta(g, x, y, s, rot) {
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s);
    // kabát
    ell(g, 0, 32, 27, 20, PAL.red);
    g.fillStyle = PAL.redDark;
    g.beginPath(); g.roundRect(-25, 36, 50, 6, 3); g.fill();
    // ruka s palčákem
    ell(g, 27, 24, 8, 6, PAL.red, 0.5);
    circ(g, 34, 20, 6, PAL.white);
    // vousy
    g.fillStyle = PAL.white;
    g.beginPath();
    g.moveTo(-16, 2);
    g.quadraticCurveTo(-25, 26, -9, 37);
    g.quadraticCurveTo(0, 43, 9, 37);
    g.quadraticCurveTo(25, 26, 16, 2);
    g.quadraticCurveTo(8, 12, 0, 10);
    g.quadraticCurveTo(-8, 12, -16, 2);
    g.closePath(); g.fill();
    // tvář
    circ(g, 0, -4, 15, PAL.skin);
    circ(g, -8, 2, 3.2, PAL.blush);
    circ(g, 8, 2, 3.2, PAL.blush);
    circ(g, -5.5, -5, 1.8, PAL.ink);
    circ(g, 5.5, -5, 1.8, PAL.ink);
    circ(g, 0, 0, 3.4, PAL.blush);
    // knír
    ell(g, -6, 6, 7, 3.6, PAL.white, -0.25);
    ell(g, 6, 6, 7, 3.6, PAL.white, 0.25);
    // čepice
    g.fillStyle = PAL.red;
    g.beginPath();
    g.moveTo(-17, -14);
    g.quadraticCurveTo(-15, -38, 4, -42);
    g.quadraticCurveTo(22, -45, 30, -29);
    g.quadraticCurveTo(20, -30, 14, -22);
    g.quadraticCurveTo(17, -18, 16, -13);
    g.closePath(); g.fill();
    g.fillStyle = PAL.white;
    g.beginPath(); g.roundRect(-19, -20, 38, 9, 4.5); g.fill();
    circ(g, 31, -28, 5.2, PAL.white);
    g.restore();
  }

  /* ---------- SNĚHULÁK ---------- */
  function drawSnowman(g, x, y, s, rot) {
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s);
    // tělo
    circ(g, 0, 24, 22, PAL.white);
    circ(g, 0, 0, 16, PAL.white);
    circ(g, 0, -20, 12, PAL.white);
    g.strokeStyle = 'rgba(150,128,96,.4)';
    g.lineWidth = 1.4;
    g.beginPath(); g.arc(0, 24, 22, -0.8, 0.8); g.stroke();
    g.beginPath(); g.arc(0, 0, 16, -0.8, 0.8); g.stroke();
    // knoflíky
    circ(g, 0, 9, 2.2, PAL.ink);
    circ(g, 0, 17, 2.2, PAL.ink);
    circ(g, 0, 25, 2.2, PAL.ink);
    // šála
    g.fillStyle = PAL.red;
    g.beginPath(); g.roundRect(-13, -12, 26, 7, 3.5); g.fill();
    g.beginPath(); g.roundRect(6, -9, 7, 18, 3); g.fill();
    g.fillStyle = PAL.redDark;
    g.fillRect(-12, -8.5, 24, 1.6);
    // obličej
    circ(g, -4, -22, 1.7, PAL.ink);
    circ(g, 4, -22, 1.7, PAL.ink);
    g.fillStyle = PAL.orange;
    g.beginPath(); g.moveTo(-1, -19); g.lineTo(12, -17); g.lineTo(-1, -15); g.closePath(); g.fill();
    circ(g, -4, -14.5, 1.1, PAL.ink);
    circ(g, 0, -13.5, 1.1, PAL.ink);
    circ(g, 4, -14.5, 1.1, PAL.ink);
    // cylindr
    g.fillStyle = PAL.ink;
    g.beginPath(); g.roundRect(-11, -44, 22, 14, 2); g.fill();
    g.beginPath(); g.roundRect(-16, -32, 32, 5, 2.5); g.fill();
    g.fillStyle = PAL.red;
    g.fillRect(-11, -35.5, 22, 4.5);
    // větvičky
    g.strokeStyle = PAL.brown;
    g.lineWidth = 2.6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-15, -2); g.lineTo(-32, -12);
    g.moveTo(-26, -8); g.lineTo(-30, -18);
    g.moveTo(-26, -8); g.lineTo(-36, -5);
    g.stroke();
    g.beginPath();
    g.moveTo(15, -2); g.lineTo(32, -12);
    g.moveTo(26, -8); g.lineTo(30, -18);
    g.moveTo(26, -8); g.lineTo(36, -5);
    g.stroke();
    g.restore();
  }

  /* ---------- SOB ---------- */
  function drawReindeer(g, x, y, s, rot) {
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s);
    // nohy
    g.fillStyle = PAL.brown;
    g.beginPath(); g.roundRect(-20, 28, 7, 22, 3); g.fill();
    g.beginPath(); g.roundRect(-8, 30, 7, 20, 3); g.fill();
    g.beginPath(); g.roundRect(6, 30, 7, 20, 3); g.fill();
    g.beginPath(); g.roundRect(17, 28, 7, 22, 3); g.fill();
    g.fillStyle = PAL.ink;
    g.fillRect(-20, 46, 7, 4); g.fillRect(-8, 46, 7, 4);
    g.fillRect(6, 46, 7, 4); g.fillRect(17, 46, 7, 4);
    // tělo
    ell(g, 0, 18, 26, 17, PAL.tan);
    circ(g, -27, 10, 5, PAL.white);
    // šála
    g.fillStyle = PAL.red;
    g.beginPath(); g.roundRect(-10, 4, 24, 8, 4); g.fill();
    g.beginPath(); g.roundRect(6, 10, 8, 17, 3); g.fill();
    // parohy
    g.strokeStyle = PAL.brownDark;
    g.lineWidth = 3.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(20, -22); g.quadraticCurveTo(18, -42, 24, -50);
    g.moveTo(21, -34); g.lineTo(13, -42);
    g.moveTo(22, -41); g.lineTo(31, -47);
    g.stroke();
    g.beginPath();
    g.moveTo(13, -20); g.quadraticCurveTo(6, -38, 10, -48);
    g.moveTo(9, -32); g.lineTo(2, -40);
    g.stroke();
    // ucho
    ell(g, 14, -24, 6, 9, PAL.brown, -0.5);
    // hlava
    ell(g, 24, -12, 14, 12, PAL.tan);
    ell(g, 37, -8, 8, 7, PAL.tan);
    // oko
    circ(g, 26, -15, 2.1, PAL.ink);
    circ(g, 25.4, -15.7, 0.8, PAL.white);
    // červený nos
    circ(g, 43, -8, 4.2, PAL.red);
    circ(g, 42, -9, 1.3, 'rgba(255,255,255,.75)');
    circ(g, 28, -8, 2.6, PAL.blush);
    g.restore();
  }

  /* ---------- DÁREČEK ---------- */
  function drawGift(g, x, y, s, rot, boxColor, ribbonColor) {
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s);
    g.fillStyle = boxColor;
    g.beginPath(); g.roundRect(-24, -6, 48, 38, 5); g.fill();
    g.beginPath(); g.roundRect(-28, -14, 56, 14, 4); g.fill();
    g.fillStyle = 'rgba(0,0,0,.16)';
    g.fillRect(-24, 0, 48, 2.5);
    g.fillStyle = ribbonColor;
    g.fillRect(-5, -14, 10, 46);
    g.fillRect(-24, 8, 48, 9);
    ell(g, -11, -22, 11, 7, ribbonColor, -0.45);
    ell(g, 11, -22, 11, 7, ribbonColor, 0.45);
    circ(g, 0, -20, 6, PAL.gold);
    circ(g, -2, -22, 2, 'rgba(255,255,255,.55)');
    circ(g, 16, 24, 1.6, 'rgba(255,255,255,.85)');
    circ(g, -17, 30, 1.4, 'rgba(255,255,255,.7)');
    g.restore();
  }

  /* ---------- OZDOBA NA STROMEK ---------- */
  function drawOrnament(g, x, y, r, color) {
    g.save(); g.translate(x, y);
    g.strokeStyle = PAL.goldDark;
    g.lineWidth = r * 0.12;
    g.beginPath(); g.arc(0, -r * 1.45, r * 0.25, Math.PI, 0); g.stroke();
    g.fillStyle = PAL.goldDark;
    g.beginPath(); g.roundRect(-r * 0.28, -r * 1.3, r * 0.56, r * 0.4, 2); g.fill();
    circ(g, 0, 0, r, color);
    g.fillStyle = 'rgba(255,255,255,.5)';
    g.beginPath();
    g.ellipse(-r * 0.32, -r * 0.32, r * 0.18, r * 0.34, -0.6, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = r * 0.14;
    g.beginPath(); g.arc(0, 0, r * 0.82, 0.35, 1.25); g.stroke();
    g.restore();
  }

  /* ---------- CÉÉČKO + BOBULE ---------- */
  function drawHolly(g, x, y, s, rot) {
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s, s);
    const leaves = [[-9, 0, -0.5], [9, 0, 0.5], [0, -6, 0]];
    for (const l of leaves) {
      g.save(); g.translate(l[0], l[1]); g.rotate(l[2]);
      g.fillStyle = PAL.green;
      g.beginPath();
      g.moveTo(0, 12);
      g.quadraticCurveTo(-15, -2, 0, -18);
      g.quadraticCurveTo(15, -2, 0, 12);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.35)';
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(0, 10); g.lineTo(0, -14); g.stroke();
      g.restore();
    }
    circ(g, -4, 6, 4.6, PAL.red);
    circ(g, 4, 5, 4.6, PAL.red);
    circ(g, 0, 11, 4.2, PAL.redDark);
    circ(g, -5.4, 4.6, 1.3, 'rgba(255,255,255,.6)');
    g.restore();
  }

  /* ---------- RUČNĚ PSANÝ NÁPIS VZORU ---------- */
  function drawScript(g, x, y, rot) {
    g.save(); g.translate(x, y); g.rotate(rot || 0);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = "700 31px Caveat, 'Segoe Script', 'Comic Sans MS', cursive";
    g.fillStyle = PAL.red;
    g.fillText('Veselé', 0, -13);
    g.fillStyle = PAL.greenDark;
    g.fillText('Vánoce', 0, 15);
    g.strokeStyle = PAL.gold;
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-34, 36); g.quadraticCurveTo(0, 44, 34, 36);
    g.stroke();
    sparkleStar(g, -54, -8, 5.5, PAL.gold);
    sparkleStar(g, 55, 5, 4.5, PAL.gold);
    g.restore();
  }

  /* ---------- ROZMÍSTĚNÍ MOTIVŮ V JEDNÉ DLAŽDICI (300×300) ---------- */
  function drawBase(g) {
    // jemné tečky / konfety
    const dots = [
      [28, 32, 2, PAL.gold], [104, 128, 2.2, PAL.red], [214, 136, 2, PAL.green],
      [268, 54, 1.8, PAL.red], [16, 116, 1.8, PAL.green], [132, 210, 2.2, PAL.gold],
      [186, 152, 1.8, PAL.red], [286, 178, 2, PAL.green], [94, 272, 2, PAL.red],
      [184, 34, 2.2, PAL.goldLight], [242, 130, 1.8, PAL.gold], [34, 274, 1.8, PAL.green],
      [116, 66, 1.8, PAL.redLight], [158, 118, 1.7, PAL.greenLight], [274, 244, 1.8, PAL.gold],
      [66, 160, 1.8, PAL.gold], [200, 280, 2, PAL.red], [284, 292, 1.6, PAL.green]
    ];
    for (const d of dots) circ(g, d[0], d[1], d[2], d[3]);

    // sněžné vločky
    flake(g, 132, 84, 7, 'rgba(47,112,72,.65)');
    flake(g, 286, 96, 6, 'rgba(217,165,32,.8)');
    flake(g, 20, 184, 6.5, 'rgba(47,112,72,.6)');
    flake(g, 196, 290, 6, 'rgba(198,40,40,.55)');
    flake(g, 112, 224, 5.5, 'rgba(217,165,32,.75)');

    // hvězdičky
    sparkleStar(g, 122, 22, 5, PAL.gold);
    sparkleStar(g, 176, 232, 4.5, PAL.gold);
    sparkleStar(g, 282, 78, 5, PAL.gold);
    sparkleStar(g, 28, 238, 4, PAL.gold);
    sparkleStar(g, 202, 118, 3.8, 'rgba(217,165,32,.9)');
    sparkleStar(g, 100, 150, 3.5, 'rgba(217,165,32,.9)');
    sparkleStar(g, 284, 190, 4, PAL.gold);
    sparkleStar(g, 128, 292, 4, PAL.gold);

    // hlavní motivy
    drawTree(g, 58, 62, 0.92, -0.08);
    drawSnowman(g, 212, 66, 0.85, 0.05);
    drawScript(g, 152, 168, -0.09);
    drawSanta(g, 68, 214, 0.95, -0.04);
    drawReindeer(g, 226, 205, 0.82, 0.02);
    drawGift(g, 138, 260, 0.82, -0.06, PAL.red, PAL.goldLight);
    drawGift(g, 250, 272, 0.62, 0.1, PAL.green, PAL.goldLight);

    // ozdoby
    drawOrnament(g, 148, 48, 10, PAL.red);
    drawOrnament(g, 170, 88, 8, PAL.greenLight);
    drawOrnament(g, 280, 128, 10, PAL.red);
    drawOrnament(g, 22, 150, 10, PAL.green);
    drawOrnament(g, 186, 252, 8, PAL.redLight);
    drawOrnament(g, 278, 34, 8, PAL.red);

    // cesmína
    drawHolly(g, 108, 34, 0.8, -0.2);
    drawHolly(g, 258, 28, 0.72, 0.3);
    drawHolly(g, 40, 286, 0.8, 0.15);
    drawHolly(g, 170, 134, 0.62, -0.3);
  }

  /* Vytvoří čtvercovou dlaždici vzoru (S = velikost v px).
     Motivy mají okolo sebe dostatečný okraj, takže se dlaždice
     dají opakovat ve stejné orientaci bez viditelných švů
     a nápisy zůstanou vždy čitelné. */
  function makeTile(base, res) {
    const S = Math.round(base * res);
    const cell = document.createElement('canvas');
    cell.width = S; cell.height = S;
    const cg = cell.getContext('2d');
    cg.fillStyle = PAL.cream;
    cg.fillRect(0, 0, S, S);
    cg.save();
    cg.scale(S / 300, S / 300);
    drawBase(cg);
    cg.restore();
    return cell;
  }

  window.WrappingPattern = { makeTile: makeTile, drawBase: drawBase, PAL: PAL };
})();
