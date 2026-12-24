/* Anežka — 8letá holčička (Postava C).
 * Rozhraní kompatibilní s WaflickasModel:
 *   new AnežkaModel(x, y, w, h)
 *   M.x, M.y, M.w, M.h, M.facing (1|-1), M.anim ('idle'|'run'|'jump'|'fall'),
 *   M.vx, M.vy, M.on, M.moving, M.speed, M.frame
 *   M.look — volitelný vzhled (jacket, pants, shoes, hair, head)
 *   M.randomizeShorts() — přepne náhodnou variantu kraťasů
 *   M.draw(ctx, time, dt)
 *
 * Lokální souřadnice, chodidla na y = 0, postava hledí doprava.
 * Styl: cute kido — větší hlava, menší tělíčko, culík přes Verlet řetěz,
 * růžové tričko, náhodné kraťasy, brýle.
 */

(function () {
  'use strict';

  // ---------- barvy ----------
  var SKIN    = '#f7d8b8';
  var SKIN_L  = '#fce8d4';
  var SKIN_D  = '#e2b792';
  var BLUSH   = 'rgba(235, 118, 128, 0.42)';
  var EYE     = '#45a5e5';
  var EYE_D   = '#17385c';
  var GLASSES = '#28282c';
  var HAIR_L  = '#ffe57f';
  var HAIR_B  = '#ffd54f';
  var HAIR_D  = '#c99e24';
  var SHIRT_L = '#ff9ec2';
  var SHIRT_B = '#f472a2';
  var SHIRT_D = '#d45384';
  var SHOES_L = '#ffa726';
  var SHOES_D = '#ef6c00';

  var SHORTS_PRESETS = [
    { l: '#6ca6e8', b: '#4f8ad4', d: '#396ba8', pattern: 'none' },
    { l: '#5cd6c6', b: '#36b5a5', d: '#238c7f', pattern: 'none' },
    { l: '#b892f2', b: '#976be0', d: '#734ab8', pattern: 'none' },
    { l: '#ffd166', b: '#f2b838', d: '#c99118', pattern: 'none' },
    { l: '#ff8fab', b: '#fb6f92', d: '#d44b6e', pattern: 'stripes' },
    { l: '#7bdff2', b: '#52c4db', d: '#359bb0', pattern: 'plaid' }
  ];

  // ---------- proporce (roztomilé dětské proporce — větší hlava, menší tělíčko) ----------
  var HEADR = 2.18;
  var HEADY = -10.55;
  var NECKY = -8.85;
  var SHO   = -8.10;
  var HIP   = -4.75;
  var TW    = 2.05;

  var DEF = {
    jacket: { l: SHIRT_L, b: SHIRT_B, d: SHIRT_D, s: '#ffd54f', pattern: 'none' },
    pants:  { l: SHORTS_PRESETS[0].l, b: SHORTS_PRESETS[0].b, d: SHORTS_PRESETS[0].d, pattern: 'none' },
    shoes:  { l: SHOES_L, d: SHOES_D },
    hair:   { l: HAIR_L, b: HAIR_B, d: HAIR_D },
    head:   { kind: 'glasses', c1: '#28282c', c2: '#1a1a1d' }
  };

  function pickRandomShorts(excludePreset) {
    var pool = SHORTS_PRESETS.filter(function (p) {
      return !excludePreset || p.b !== excludePreset.b;
    });
    if (!pool.length) pool = SHORTS_PRESETS;
    var chosen = pool[Math.floor(Math.random() * pool.length)];
    return { l: chosen.l, b: chosen.b, d: chosen.d, pattern: chosen.pattern };
  }

  function merge(base, over) {
    var o = {}, k;
    for (k in base) o[k] = base[k];
    if (over) for (k in over) if (over[k] != null) o[k] = over[k];
    return o;
  }

  function resolveLook(l, fallbackShorts) {
    l = l || {};
    var pantsBase = fallbackShorts || DEF.pants;
    return {
      jacket: merge(DEF.jacket, l.jacket),
      pants:  merge(pantsBase, l.pants),
      shoes:  merge(DEF.shoes, l.shoes),
      hair:   merge(DEF.hair, l.hair),
      head:   merge(DEF.head, l.head)
    };
  }

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
    } else {
      r = Math.min(r, w / 2, h / 2);
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
  }

  function lg(ctx, x0, y0, x1, y1, stops) {
    var g = ctx.createLinearGradient(x0, y0, x1, y1), i;
    for (i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }

  function mkChain(n, x, y, dxStep, dyStep) {
    var a = [], i;
    for (i = 0; i < n; i++) {
      a.push({
        x: x + i * dxStep,
        y: y + i * dyStep,
        px: x + i * dxStep,
        py: y + i * dyStep
      });
    }
    return a;
  }

  function simulate(chain, ax, ay, rest, damp, grav, windX, windY, turb, t, phase) {
    var n = chain.length, i, it, p;
    chain[0].x = ax;
    chain[0].y = ay;
    chain[0].px = ax;
    chain[0].py = ay;

    for (i = 1; i < n; i++) {
      p = chain[i];
      var vx = (p.x - p.px) * damp;
      var vy = (p.y - p.py) * damp;
      p.px = p.x;
      p.py = p.y;
      var f = 0.3 + 0.7 * (i / (n - 1));
      p.x += vx + windX * f + Math.sin(t * 6.2 + i * 1.45 + phase) * turb;
      p.y += vy + grav + windY + Math.cos(t * 4.8 + i * 1.75 + phase) * turb * 0.65;
    }

    for (it = 0; it < 5; it++) {
      for (i = 1; i < n; i++) {
        var a = chain[i - 1], b = chain[i];
        var dx = b.x - a.x, dy = b.y - a.y;
        var d = Math.sqrt(dx * dx + dy * dy) || 0.0001;
        var diff = (d - rest) / d;
        if (i === 1) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.32;
          a.y += dy * diff * 0.32;
          b.x -= dx * diff * 0.68;
          b.y -= dy * diff * 0.68;
        }
      }
      chain[0].x = ax;
      chain[0].y = ay;
    }
  }

  function ribbonSides(chain, w0, w1) {
    var L = [], R = [], n = chain.length, i;
    for (i = 0; i < n; i++) {
      var a = chain[Math.max(0, i - 1)], b = chain[Math.min(n - 1, i + 1)];
      var dx = b.x - a.x, dy = b.y - a.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 0.0001;
      dx /= len;
      dy /= len;
      var ratio = i / (n - 1);
      var taper = Math.sin(Math.min(1, ratio * 1.15) * Math.PI * 0.78 + 0.22);
      var w = (w0 + (w1 - w0) * ratio) * taper;
      L.push({ x: chain[i].x - dy * w, y: chain[i].y + dx * w });
      R.push({ x: chain[i].x + dy * w, y: chain[i].y - dx * w });
    }
    return { L: L, R: R, n: n };
  }

  function ribbonPath(ctx, o) {
    ctx.beginPath();
    ctx.moveTo(o.L[0].x, o.L[0].y);
    for (var i = 1; i < o.n; i++) ctx.lineTo(o.L[i].x, o.L[i].y);
    for (var j = o.n - 1; j >= 0; j--) ctx.lineTo(o.R[j].x, o.R[j].y);
    ctx.closePath();
  }

  function AnežkaModel(x, y, w, h) {
    this.x = x || 0;
    this.y = (y == null) ? -10 : y;
    this.w = w || 12;
    this.h = h || 13.0;
    this.facing = 1;
    this.anim = 'idle';
    this.vx = 0;
    this.vy = 0;
    this.on = 0;
    this.moving = false;
    this.speed = 0;
    this.frame = 0;
    this.look = null;

    this._randomShorts = pickRandomShorts(null);

    // culík (ponytail) — hlavní řetěz + jemný vrchní pramen
    this._ponytail = mkChain(6, -HEADR - 0.15, HEADY - 0.65, -0.34, 0.52);
    this._ponyTop  = mkChain(4, -HEADR - 0.10, HEADY - 0.85, -0.32, 0.36);

    this._squash = 0;
    this._bob = 0;
    this._runBlend = 0;
  }

  AnežkaModel.prototype.randomizeShorts = function () {
    this._randomShorts = pickRandomShorts(this._randomShorts);
    if (this.look && this.look.pants) {
      this.look.pants = {
        l: this._randomShorts.l,
        b: this._randomShorts.b,
        d: this._randomShorts.d,
        pattern: this._randomShorts.pattern
      };
    }
    return this._randomShorts;
  };

  AnežkaModel.prototype.draw = function (ctx, time, dt) {
    var t = time || 0;
    var anim = this.anim || 'idle';
    var air = anim === 'jump' || anim === 'fall';
    var running = anim === 'run' || (!air && this.moving);
    var sp = Math.min(2.6, Math.abs(this.vx || 0));
    var dir = this.facing < 0 ? -1 : 1;
    var localV = (this.vx || 0) * dir;
    var phase = (this.frame || 0);

    this._runBlend += ((running ? 1 : 0) - this._runBlend) * 0.24;
    var rb = this._runBlend;

    var LK = resolveLook(this.look, this._randomShorts);

    ctx.save();
    try {
      // měkký stín pod nohama
      ctx.fillStyle = 'rgba(28, 24, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(0, 0.45, 3.4, 0.95, 0, 0, Math.PI * 2);
      ctx.fill();

      // squash & stretch
      var stretch = air ? Math.max(-0.15, Math.min(0.15, (this.vy || 0) * 0.014)) : 0;
      this._squash += (stretch - this._squash) * 0.26;
      ctx.scale(1 - this._squash * 0.25, 1 + this._squash * 0.44);

      // fyzika culíku — vlaje dozadu proti směru pohybu
      var windX = -0.14 - localV * 0.72 - (running ? 0.14 : 0);
      var lift = air ? 0.18 : Math.min(0.55, sp * 0.18 + rb * 0.12);
      var turb = 0.04 + sp * 0.035;
      var grav = Math.max(-0.12, 0.095 - lift * 0.48);

      simulate(
        this._ponytail,
        -HEADR - 0.12,
        HEADY - 0.65,
        0.72,
        0.90,
        grav,
        windX,
        -lift * 0.14,
        turb,
        t,
        1.2
      );

      simulate(
        this._ponyTop,
        -HEADR - 0.08,
        HEADY - 0.88,
        0.62,
        0.89,
        grav * 0.8,
        windX * 1.12,
        -lift * 0.20,
        turb * 0.9,
        t,
        2.5
      );

      var lean = running ? 0.11 : (air ? 0.04 : 0);
      var bob = running ? Math.abs(Math.sin(phase * 1.8)) * -0.34 * rb : Math.sin(t * 2.3) * 0.16;
      this._bob += (bob - this._bob) * 0.38;

      // culík vykreslený za hlavou/tělem
      drawPonytail(ctx, this._ponytail, this._ponyTop, LK);

      ctx.save();
      try {
        ctx.translate(0, this._bob * 0.45);
        if (lean) ctx.rotate(lean * dir);

        var legSwing = 0, armSwing = 0, tuck = 0, raise = 0;
        if (anim === 'jump') {
          tuck = 1;
          raise = 1;
        } else if (anim === 'fall') {
          tuck = 0.55;
          raise = 0.65;
        } else if (running) {
          legSwing = Math.sin(phase) * (0.38 + sp * 0.11) * rb;
          armSwing = Math.sin(phase + Math.PI) * (0.42 + sp * 0.10) * rb;
        } else {
          armSwing = Math.sin(t * 2.2) * 0.04;
        }

        // zadní noha a zadní ruka
        drawLeg(ctx, -0.85, -legSwing, tuck, true, LK);
        drawArm(ctx, -1, -armSwing, raise, true, LK);

        // růžové tričko + kraťasy
        drawShirt(ctx, LK);
        drawShorts(ctx, LK);

        // přední noha a přední ruka
        drawLeg(ctx, 0.85, legSwing, tuck, false, LK);
        drawArm(ctx, 1, armSwing, raise, false, LK);

        // hlava, ofina, obličej a brýle
        drawHead(ctx, t, sp, LK);
      } finally {
        ctx.restore();
      }
    } catch (e) {}
    finally {
      ctx.restore();
    }
  };

  function drawPonytail(ctx, mainChain, topChain, LK) {
    var H = LK.hair;
    var anchor = mainChain[0];

    // hlavní culík
    var oMain = ribbonSides(mainChain, 1.08, 0.22);
    var tipMain = mainChain[mainChain.length - 1];
    ctx.save();
    ribbonPath(ctx, oMain);
    ctx.fillStyle = lg(ctx, anchor.x - 2, anchor.y - 1, tipMain.x + 1, tipMain.y + 2.5, [
      [0, H.l],
      [0.45, H.b],
      [1, H.d]
    ]);
    ctx.fill();
    ctx.restore();

    // horní nadýchaný pramínek culíku
    var oTop = ribbonSides(topChain, 0.72, 0.16);
    var tipTop = topChain[topChain.length - 1];
    ctx.save();
    ribbonPath(ctx, oTop);
    ctx.fillStyle = lg(ctx, anchor.x - 1.5, anchor.y - 1.2, tipTop.x + 1, tipTop.y + 1.8, [
      [0, H.l],
      [0.65, H.b],
      [1, H.d]
    ]);
    ctx.fill();
    ctx.restore();

    // roztomilá gumička u kořene culíku
    ctx.fillStyle = '#ff6b9d';
    ctx.beginPath();
    ctx.ellipse(anchor.x + 0.08, anchor.y + 0.04, 0.42, 0.56, -0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffa8c5';
    ctx.beginPath();
    ctx.arc(anchor.x + 0.02, anchor.y - 0.12, 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawShirt(ctx, LK) {
    var J = LK.jacket;
    var shirtBottom = HIP - 0.85;
    var h = shirtBottom - SHO;

    // růžové tričko s jemným rozšířením dolů
    ctx.fillStyle = lg(ctx, -TW, SHO, TW, SHO, [
      [0, J.d],
      [0.32, J.l],
      [0.68, J.b],
      [1, J.d]
    ]);
    ctx.beginPath();
    ctx.moveTo(-TW + 0.25, SHO + 0.15);
    ctx.quadraticCurveTo(-TW - 0.22, SHO + h * 0.55, -TW - 0.08, shirtBottom);
    ctx.lineTo(TW + 0.08, shirtBottom);
    ctx.quadraticCurveTo(TW + 0.22, SHO + h * 0.55, TW - 0.25, SHO + 0.15);
    ctx.closePath();
    ctx.fill();

    // jemný kulatý výstřih / límeček
    ctx.fillStyle = '#ffc2d9';
    ctx.beginPath();
    ctx.moveTo(-1.05, SHO + 0.15);
    ctx.quadraticCurveTo(0, SHO + 1.05, 1.05, SHO + 0.15);
    ctx.quadraticCurveTo(0, SHO + 0.55, -1.05, SHO + 0.15);
    ctx.closePath();
    ctx.fill();

    // malý roztomilý detail uprostřed trička (srdíčko / hvězdička)
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(0.32, SHO + 1.72, 0.34, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawShorts(ctx, LK) {
    var P = LK.pants;
    var topY = HIP - 0.95;
    var botY = HIP + 0.75;
    var w = TW + 0.05;

    ctx.save();

    // tvar kraťasů s rozkrokem uprostřed
    ctx.fillStyle = lg(ctx, -w, topY, w, topY, [
      [0, P.d],
      [0.35, P.l],
      [0.7, P.b],
      [1, P.d]
    ]);

    ctx.beginPath();
    ctx.moveTo(-w + 0.05, topY);
    ctx.lineTo(w - 0.05, topY);
    ctx.lineTo(w + 0.15, botY);
    ctx.lineTo(0.35, botY);
    ctx.lineTo(0, topY + 1.05);
    ctx.lineTo(-0.35, botY);
    ctx.lineTo(-w - 0.15, botY);
    ctx.closePath();
    ctx.fill();

    // volitelný vzor na kraťasech
    if (P.pattern === 'stripes') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 0.22;
      for (var sx = -w + 0.4; sx <= w - 0.4; sx += 0.75) {
        ctx.beginPath();
        ctx.moveTo(sx, topY + 0.1);
        ctx.lineTo(sx, botY - 0.1);
        ctx.stroke();
      }
    } else if (P.pattern === 'plaid') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 0.2;
      for (var px = -w + 0.45; px <= w - 0.45; px += 0.85) {
        ctx.beginPath();
        ctx.moveTo(px, topY + 0.1);
        ctx.lineTo(px, botY - 0.1);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-w, topY + 0.75);
      ctx.lineTo(w, topY + 0.75);
      ctx.stroke();
    }

    // pas kraťasů
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(-w + 0.1, topY, (w - 0.1) * 2, 0.34);

    ctx.restore();
  }

  function drawLeg(ctx, x, swing, tuck, back, LK) {
    var S = LK.shoes;
    ctx.save();
    ctx.translate(x, HIP + 0.2);
    ctx.rotate(swing);
    if (tuck) ctx.translate(0, -tuck * 0.55);
    if (back) ctx.globalAlpha = 0.86;

    var legLen = 3.1 - (tuck ? tuck * 0.45 : 0);

    // dětská nožička (pleť)
    ctx.fillStyle = lg(ctx, 0, 0, 0, legLen, [
      [0, SKIN_D],
      [0.35, SKIN],
      [1, SKIN_L]
    ]);
    rr(ctx, -0.52, -0.1, 1.04, legLen, 0.5);
    ctx.fill();

    // ponožka
    ctx.fillStyle = '#ffffff';
    rr(ctx, -0.54, legLen - 0.85, 1.08, 0.75, 0.28);
    ctx.fill();

    // roztomilá dětská botička
    var fy = legLen - 0.22;
    ctx.fillStyle = lg(ctx, -0.75, fy, 0.95, fy + 1.05, [
      [0, S.l],
      [1, S.d]
    ]);
    rr(ctx, -0.72, fy, 1.65, 1.02, 0.48);
    ctx.fill();

    // bílá podrážka
    ctx.fillStyle = '#fff8ee';
    rr(ctx, -0.72, fy + 0.82, 1.65, 0.26, 0.14);
    ctx.fill();

    ctx.restore();
  }

  function drawArm(ctx, side, swing, up, back, LK) {
    var J = LK.jacket;
    ctx.save();
    ctx.translate(side * (TW - 0.22), SHO + 0.45);

    var ang = swing;
    if (up) ang = side * 0.95;
    ctx.rotate(ang);
    if (back) ctx.globalAlpha = 0.9;

    // krátký rukávek růžového trička
    ctx.fillStyle = lg(ctx, 0, 0, 0, 1.25, [
      [0, J.l],
      [1, J.d]
    ]);
    rr(ctx, -0.56, -0.15, 1.12, 1.25, 0.52);
    ctx.fill();

    // zbytek ručky v odstínu pleti
    ctx.fillStyle = lg(ctx, 0, 0.9, 0, 2.75, [
      [0, SKIN],
      [1, SKIN_D]
    ]);
    rr(ctx, -0.42, 0.95, 0.84, 1.75, 0.42);
    ctx.fill();

    // malá ručka
    ctx.fillStyle = SKIN;
    ctx.beginPath();
    ctx.arc(0, 2.72, 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawHead(ctx, t, sp, LK) {
    var H = LK.hair;

    // krk
    ctx.fillStyle = SKIN_D;
    rr(ctx, -0.58, NECKY, 1.16, 1.25, 0.55);
    ctx.fill();

    // zadní nadýchaná část vlásků
    ctx.fillStyle = lg(ctx, 0, HEADY - HEADR - 0.3, 0, HEADY + HEADR + 1.8, [
      [0, H.l],
      [0.55, H.b],
      [1, H.d]
    ]);
    ctx.beginPath();
    ctx.ellipse(-0.18, HEADY + 0.08, HEADR + 0.38, HEADR + 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    // roztomilý kulatější dětský obličej
    ctx.fillStyle = lg(ctx, 0, HEADY - HEADR, 0, HEADY + HEADR, [
      [0, SKIN_L],
      [0.62, SKIN],
      [1, SKIN_D]
    ]);
    ctx.beginPath();
    ctx.ellipse(0.04, HEADY + 0.14, HEADR * 1.03, HEADR * 0.98, 0, 0, Math.PI * 2);
    ctx.fill();

    // ouško
    ctx.fillStyle = SKIN_D;
    ctx.beginPath();
    ctx.ellipse(-HEADR + 0.16, HEADY + 0.45, 0.44, 0.68, -0.15, 0, Math.PI * 2);
    ctx.fill();

    drawFace(ctx, t);
    drawBangs(ctx, t, sp, LK);
    drawHeadwear(ctx, t, sp, LK);
  }

  function drawBangs(ctx, t, sp, LK) {
    var H = LK.hair;
    var sway = Math.sin(t * 3.1) * (0.07 + sp * 0.05);
    var topY = HEADY - HEADR - 0.35;

    ctx.fillStyle = lg(ctx, 0, topY, 0, HEADY + 0.65, [
      [0, H.l],
      [0.55, H.b],
      [1, H.d]
    ]);

    ctx.beginPath();
    ctx.moveTo(-HEADR - 0.25, HEADY - 0.15);
    ctx.quadraticCurveTo(-HEADR - 0.05, topY, 0.05, topY);
    ctx.quadraticCurveTo(HEADR + 0.15, topY, HEADR + 0.28, HEADY - 0.15);
    ctx.lineTo(HEADR + 0.12, HEADY + 0.15);
    ctx.quadraticCurveTo(HEADR - 0.35, HEADY + 0.45, HEADR - 0.85, HEADY - 0.55);
    ctx.quadraticCurveTo(0.55 + sway, HEADY + 0.22, 0.08 + sway, HEADY - 0.65);
    ctx.quadraticCurveTo(-0.38 + sway, HEADY + 0.18, -0.92, HEADY - 0.52);
    ctx.quadraticCurveTo(-1.55, HEADY + 0.25, -HEADR - 0.08, HEADY + 0.12);
    ctx.closePath();
    ctx.fill();

    // jemné boční pramínky u tváří
    ctx.beginPath();
    ctx.moveTo(-HEADR - 0.08, HEADY - 0.25);
    ctx.quadraticCurveTo(-HEADR - 0.42, HEADY + 1.15, -HEADR + 0.12, HEADY + 1.75);
    ctx.quadraticCurveTo(-HEADR + 0.35, HEADY + 0.85, -HEADR + 0.35, HEADY + 0.1);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(HEADR + 0.12, HEADY - 0.25);
    ctx.quadraticCurveTo(HEADR + 0.35, HEADY + 1.05, HEADR - 0.12, HEADY + 1.55);
    ctx.quadraticCurveTo(HEADR - 0.35, HEADY + 0.75, HEADR - 0.35, HEADY + 0.1);
    ctx.closePath();
    ctx.fill();
  }

  function drawFace(ctx, t) {
    var blink = (t % 4.4) < 0.13;
    var eyeY = HEADY + 0.55;
    var ex = 0.82;

    if (!blink) {
      // bělmo
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(-ex + 0.05, eyeY, 0.54, 0.64, 0, 0, Math.PI * 2);
      ctx.ellipse(ex + 0.05, eyeY, 0.54, 0.64, 0, 0, Math.PI * 2);
      ctx.fill();

      // velké roztomilé modré oči
      ctx.fillStyle = EYE;
      ctx.beginPath();
      ctx.arc(-ex + 0.12, eyeY + 0.04, 0.38, 0, Math.PI * 2);
      ctx.arc(ex + 0.12, eyeY + 0.04, 0.38, 0, Math.PI * 2);
      ctx.fill();

      // tmavá zornička
      ctx.fillStyle = EYE_D;
      ctx.beginPath();
      ctx.arc(-ex + 0.14, eyeY + 0.08, 0.21, 0, Math.PI * 2);
      ctx.arc(ex + 0.14, eyeY + 0.08, 0.21, 0, Math.PI * 2);
      ctx.fill();

      // jiskřičky v očích
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-ex + 0.02, eyeY - 0.12, 0.13, 0, Math.PI * 2);
      ctx.arc(ex + 0.02, eyeY - 0.12, 0.13, 0, Math.PI * 2);
      ctx.arc(-ex + 0.24, eyeY + 0.18, 0.06, 0, Math.PI * 2);
      ctx.arc(ex + 0.24, eyeY + 0.18, 0.06, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = HAIR_D;
      ctx.lineWidth = 0.28;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-ex - 0.42, eyeY + 0.04);
      ctx.lineTo(-ex + 0.48, eyeY + 0.04);
      ctx.moveTo(ex - 0.42, eyeY + 0.04);
      ctx.lineTo(ex + 0.48, eyeY + 0.04);
      ctx.stroke();
    }

    // jemné obočí
    ctx.strokeStyle = HAIR_D;
    ctx.lineWidth = 0.24;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-ex - 0.38, eyeY - 0.88);
    ctx.quadraticCurveTo(-ex + 0.05, eyeY - 1.02, -ex + 0.42, eyeY - 0.86);
    ctx.moveTo(ex - 0.42, eyeY - 0.86);
    ctx.quadraticCurveTo(ex + 0.05, eyeY - 1.02, ex + 0.38, eyeY - 0.88);
    ctx.stroke();

    // roztomilý nosík
    ctx.fillStyle = SKIN_D;
    ctx.beginPath();
    ctx.arc(0.12, HEADY + 1.02, 0.14, 0, Math.PI * 2);
    ctx.fill();

    // veselý úsměv
    ctx.strokeStyle = '#c84b66';
    ctx.lineWidth = 0.26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0.10, HEADY + 1.24, 0.36, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // tvářenky
    ctx.fillStyle = BLUSH;
    ctx.beginPath();
    ctx.ellipse(-1.28, HEADY + 1.08, 0.42, 0.25, 0, 0, Math.PI * 2);
    ctx.ellipse(1.38, HEADY + 1.08, 0.42, 0.25, 0, 0, Math.PI * 2);
    ctx.fill();

    // tenké roztomilé brýle (žádné tlusté černé fleky)
    ctx.strokeStyle = GLASSES;
    ctx.lineWidth = 0.18;
    ctx.beginPath();
    ctx.arc(-ex + 0.06, eyeY + 0.02, 0.62, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(ex + 0.06, eyeY + 0.02, 0.62, 0, Math.PI * 2);
    ctx.stroke();

    // nosník
    ctx.beginPath();
    ctx.moveTo(-ex + 0.68, eyeY + 0.02);
    ctx.lineTo(ex - 0.56, eyeY + 0.02);
    ctx.stroke();

    // tenká nožička brýlí
    ctx.lineWidth = 0.14;
    ctx.beginPath();
    ctx.moveTo(-HEADR + 0.2, HEADY + 0.55);
    ctx.lineTo(-ex - 0.56, eyeY + 0.06);
    ctx.stroke();
  }

  function drawHeadwear(ctx, t, sp, LK) {
    var H = LK.head || DEF.head;
    if ((H.kind || 'glasses') === 'band') {
      drawBand(ctx, H, t, sp);
    }
  }

  function drawBand(ctx, H, t, sp) {
    var y0 = HEADY - 1.35, h = 0.82;
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, HEADY + 0.16, HEADR + 0.08, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = lg(ctx, 0, y0, 0, y0 + h, [[0, H.c1], [0.5, H.c1], [1, H.c2]]);
    ctx.fillRect(-HEADR - 0.4, y0, (HEADR + 0.4) * 2, h);
    ctx.restore();
  }

  function drawHair(ctx, chain, w0, w1, LK) {
    var H = LK.hair;
    var o = ribbonSides(chain, w0, w1);
    var tip = chain[chain.length - 1];
    ctx.save();
    ribbonPath(ctx, o);
    ctx.fillStyle = lg(ctx, 0, chain[0].y, 0, tip.y + 2.8, [
      [0, H.l],
      [0.45, H.b],
      [1, H.d]
    ]);
    ctx.fill();
    ctx.restore();
  }

  var root = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : this);
  root.AnežkaModel = AnežkaModel;
})();
