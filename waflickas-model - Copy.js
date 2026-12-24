/* Waflickas — hlavní postava.
   Rozhraní požadované hrou:
     new WaflickasModel(x, y, w, h)
     M.x, M.y, M.w, M.h, M.facing (1|-1), M.anim ('idle'|'run'|'jump'|'fall'),
     M.vx, M.vy, M.on, M.moving, M.speed, M.frame
     M.look  — volitelný vzhled (bunda, kalhoty, boty, vlasy, pokrývka hlavy)
     M.draw(ctx, time, dt)
   window.WaflickasANIM = {IDLE, RUN, JUMP, FALL}

   Kreslí se v lokálních souřadnicích, chodidla na y = 0, postava hledí doprava
   (zrcadlení řeší hra přes ctx.scale). Styl je jednolitý: žádné tvrdé obrysy,
   bunda a kapuce jsou jedna tkanina, vlasy jeden měkký celek. Kapuce i prameny
   vlasů mají fyziku (Verlet + constrainty, vítr podle rychlosti, gravitace,
   tlumení, turbulence). */
(function () {
  'use strict';

  var SKIN   = '#e9bb93', SKIN_L = '#f7d8b6', SKIN_D = '#cd976c';
  var BLUSH  = 'rgba(226,124,124,.42)';
  var EYE    = '#3f9e63', EYE_D  = '#276b43';

  // výchozí vzhled — stejný jako dřív, jen v jedné struktuře
  var DEF = {
    jacket: { l: '#f5f0e5', b: '#e6e0d3', d: '#c8c1b0', s: '#35343e', pattern: 'zebra' },
    pants:  { l: '#414b62', b: '#333b4f', d: '#242a3a' },
    shoes:  { l: '#8f3a34', d: '#662623' },
    hair:   { l: '#35353f', b: '#191921', d: '#0a0a0e' },
    head:   { kind: 'band', c1: '#9c3d38', c2: '#732a28' },
    piercing: { kind: 'none', c1: '#d8d8d8', c2: '#9a9a9a' }
  };

  // proporce: hlava ~32 % výšky, nohy dosáhnou na y = 0
  var HEADR = 2.30, HEADY = -12.15, SHO = -9.40, HIP = -5.50, TW = 2.90;
  var NECKY = -9.95;

  var LK = DEF; // aktuální vzhled pro tento snímek

  function merge(base, over) {
    var o = {}, k;
    for (k in base) o[k] = base[k];
    if (over) for (k in over) if (over[k] != null) o[k] = over[k];
    return o;
  }

  function resolveLook(l) {
    l = l || {};
    return {
      jacket: merge(DEF.jacket, l.jacket),
      pants:  merge(DEF.pants, l.pants),
      shoes:  merge(DEF.shoes, l.shoes),
      hair:   merge(DEF.hair, l.hair),
      head:   merge(DEF.head, l.head),
      piercing: merge(DEF.piercing, l.piercing)
    };
  }

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); }
    else {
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

  function mkChain(n, x, y, step) {
    var a = [], i;
    for (i = 0; i < n; i++) a.push({ x: x, y: y + i * step, px: x, py: y + i * step });
    return a;
  }

  function simulate(chain, ax, ay, rest, damp, grav, windX, windY, turb, t, phase) {
    var n = chain.length, i, it, p;
    chain[0].x = ax; chain[0].y = ay; chain[0].px = ax; chain[0].py = ay;
    for (i = 1; i < n; i++) {
      p = chain[i];
      var vx = (p.x - p.px) * damp;
      var vy = (p.y - p.py) * damp;
      p.px = p.x; p.py = p.y;
      var f = 0.35 + 0.65 * (i / (n - 1));
      p.x += vx + windX * f + Math.sin(t * 6.5 + i * 1.7 + phase) * turb;
      p.y += vy + grav + windY + Math.cos(t * 5.1 + i * 1.9 + phase) * turb * 0.6;
    }
    for (it = 0; it < 5; it++) {
      for (i = 1; i < n; i++) {
        var a = chain[i - 1], b = chain[i];
        var dx = b.x - a.x, dy = b.y - a.y;
        var d = Math.sqrt(dx * dx + dy * dy) || 0.0001;
        var diff = (d - rest) / d;
        if (i === 1) { b.x -= dx * diff; b.y -= dy * diff; }
        else {
          a.x += dx * diff * 0.35; a.y += dy * diff * 0.35;
          b.x -= dx * diff * 0.65; b.y -= dy * diff * 0.65;
        }
      }
      chain[0].x = ax; chain[0].y = ay;
    }
  }

  function ribbonSides(chain, w0, w1) {
    var L = [], R = [], n = chain.length, i;
    for (i = 0; i < n; i++) {
      var a = chain[Math.max(0, i - 1)], b = chain[Math.min(n - 1, i + 1)];
      var dx = b.x - a.x, dy = b.y - a.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 0.0001;
      dx /= len; dy /= len;
      var w = w0 + (w1 - w0) * (i / (n - 1));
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

  function WaflickasModel(x, y, w, h) {
    this.x = x || 0;
    this.y = (y == null) ? -10 : y;
    this.w = w || 13;
    this.h = h || 14.5;
    this.facing = 1;
    this.anim = 'idle';
    this.vx = 0; this.vy = 0; this.on = 0;
    this.moving = false; this.speed = 0; this.frame = 0;
    this.look = null;

    this._hood = mkChain(4, -1.5, SHO + 0.4, 0.80);
    this._hair = mkChain(5, -1.9, HEADY + 0.9, 0.68);
    this._str1 = mkChain(4, 1.5, HEADY - 0.2, 1.0);
    this._str2 = mkChain(4, -2.0, HEADY + 0.1, 1.0);
    this._squash = 0;
    this._bob = 0;
    this._runBlend = 0;
  }

  WaflickasModel.prototype.draw = function (ctx, time, dt) {
    var t = time || 0;
    var anim = this.anim || 'idle';
    var air = anim === 'jump' || anim === 'fall';
    var running = anim === 'run' || (!air && this.moving);
    var sp = Math.min(2.4, Math.abs(this.vx || 0));
    var dir = this.facing < 0 ? -1 : 1;
    var localV = (this.vx || 0) * dir;
    var phase = (this.frame || 0);

    // plynulý náběh běhu — nohy se nerozjedou trhnutím
    this._runBlend += ((running ? 1 : 0) - this._runBlend) * 0.22;
    var rb = this._runBlend;

    LK = resolveLook(this.look);

    ctx.save();
    try {
      // stín pod nohama
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.beginPath(); ctx.ellipse(0, 0.55, 4.6, 1.5, 0, 0, 7); ctx.fill();

      // squash & stretch podle svislé rychlosti
      var stretch = air ? Math.max(-0.14, Math.min(0.14, (this.vy || 0) * 0.013)) : 0;
      this._squash += (stretch - this._squash) * 0.25;
      ctx.scale(1 - this._squash * 0.26, 1 + this._squash * 0.46);

      // síly pro látku a vlasy
      var windX = -0.06 - localV * 0.60;
      var windHair = -localV * 0.55;
      var lift = air ? 0.10 : Math.min(0.46, sp * 0.15);
      var turbHood = 0.05 + sp * 0.045;
      var turbHair = 0.035 + sp * 0.03;
      var gravHood = Math.max(-0.04, 0.10 - lift * 0.16);
      var gravHair = Math.max(-0.14, 0.055 - lift * 0.5);

      simulate(this._hood, -1.5, SHO + 0.4, 0.80, 0.90, gravHood,
               windX * 0.35, -lift * 0.05, turbHood, t, 0.0);
      simulate(this._hair, -1.9, HEADY + 0.9, 0.68, 0.92, gravHair * 1.9,
               windHair * 0.8, -lift * 0.06, turbHair * 0.7, t, 1.1);
      simulate(this._str1, 1.55, HEADY - 0.1, 1.0, 0.91, gravHair * 1.4,
               windHair * 1.05, -lift * 0.12, turbHair, t, 2.3);
      simulate(this._str2, -2.05, HEADY + 0.2, 1.0, 0.91, gravHair * 1.4,
               windHair * 1.05, -lift * 0.12, turbHair, t, 3.7);

      var lean = running ? 0.09 : (air ? 0.03 : 0);
      var bob = running ? Math.sin(phase * 2) * 0.30 * rb : Math.sin(t * 2.0) * 0.18;
      this._bob += (bob - this._bob) * 0.4;

      // za tělem: kapuce a dlouhé vlasy
      drawHood(ctx, this._hood);
      drawHair(ctx, this._hair, 1.15, 0.30);
      drawHair(ctx, this._str1, 1.15, 0.35);
      drawHair(ctx, this._str2, 1.15, 0.35);

      // tělo
      ctx.save();
      try {
        ctx.translate(0, this._bob * 0.3);
        if (lean) ctx.rotate(lean * dir);

        var legSwing = 0, armSwing = 0, tuck = 0, raise = 0;
        if (anim === 'jump') { tuck = 1; raise = 1; }
        else if (anim === 'fall') { tuck = 0.55; raise = 0.6; }
        else if (running) {
          legSwing = Math.sin(phase) * (0.34 + sp * 0.10) * rb;
          armSwing = Math.sin(phase + Math.PI) * (0.38 + sp * 0.09) * rb;
        }

        // zadní končetiny (tmavší, ale stejný materiál)
        drawLeg(ctx, -1.2, -legSwing, tuck, true);
        drawArm(ctx, -1, -armSwing, raise, true);

        // trup — bunda
        drawTorso(ctx);

        // přední končetiny
        drawLeg(ctx, 1.2, legSwing, tuck, false);
        drawArm(ctx, 1, armSwing, raise, false);

        // krk, hlava, vlasy
        drawHead(ctx, t, sp);
      } finally {
        ctx.restore();
      }
    } catch (e) {
      // postava nikdy nesmí shodit snímek
    } finally {
      ctx.restore();
    }
  };

  function drawTorso(ctx) {
    var J = LK.jacket;
    var h = HIP - SHO + 0.35;

    // jemný stín pod bundou, aby trup nesplýval s pozadím
    ctx.fillStyle = 'rgba(40,36,52,.18)';
    rr(ctx, -TW - 0.15, SHO + 0.25, TW * 2 + 0.3, h + 0.2, 2.2);
    ctx.fill();

    // bunda
    ctx.fillStyle = lg(ctx, -TW, 0, TW, 0, [
      [0, J.d], [0.30, J.l], [0.62, J.b], [1, J.d]
    ]);
    rr(ctx, -TW, SHO, TW * 2, h, 2.2);
    ctx.fill();

    // vzor + jemné prohloubení uprostřed
    ctx.save();
    rr(ctx, -TW, SHO, TW * 2, h, 2.2);
    ctx.clip();
    drawPattern(ctx, J, -TW, SHO, TW * 2, h, 'torso');
    // spodní stín a horní světlo — měkké, žádný plastový odlesk
    ctx.globalAlpha = 1;
    ctx.fillStyle = lg(ctx, 0, SHO, 0, HIP, [
      [0, 'rgba(255,255,255,.16)'],
      [0.45, 'rgba(255,255,255,0)'],
      [1, 'rgba(60,55,70,.16)']
    ]);
    ctx.fillRect(-TW, SHO, TW * 2, h);
    // zip
    ctx.strokeStyle = 'rgba(90,84,74,.35)';
    ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(0.1, SHO + 0.6); ctx.lineTo(0.1, HIP + 0.1); ctx.stroke();
    ctx.restore();

    // límec kapuce (stejná tkanina)
    ctx.fillStyle = lg(ctx, -2.6, 0, 2.6, 0, [[0, J.d], [0.45, J.l], [1, J.d]]);
    rr(ctx, -2.65, SHO - 0.75, 5.3, 1.75, 0.9);
    ctx.fill();
    ctx.fillStyle = 'rgba(70,64,80,.10)';
    rr(ctx, -1.5, SHO + 0.45, 3.0, 0.5, 0.25);
    ctx.fill();

    // pásek
    ctx.fillStyle = 'rgba(70,62,66,.35)';
    ctx.fillRect(-TW + 0.2, HIP - 0.9, TW * 2 - 0.4, 0.55);
    ctx.fillStyle = 'rgba(230,224,211,.55)';
    ctx.fillRect(-0.6, HIP - 1.0, 1.2, 0.75);
  }

  function drawPattern(ctx, J, x, y, w, h, where) {
    if (J.pattern === 'plain') return;
    ctx.lineCap = 'round';
    if (J.pattern === 'candy') {
      // cukrová hůl — šikmé pruhy
      ctx.strokeStyle = J.s;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.05;
      for (var cx = x - h; cx < x + w + h; cx += 2.2) {
        ctx.beginPath();
        ctx.moveTo(cx, y + h);
        ctx.lineTo(cx + h * 0.75, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      return;
    }
    if (J.pattern === 'stars') {
      ctx.fillStyle = J.s;
      ctx.globalAlpha = 0.55;
      for (var sy = y + 0.9; sy < y + h; sy += 1.7) {
        for (var sx = x + 0.8; sx < x + w; sx += 2.1) {
          var off = ((Math.round(sy * 10) % 2) ? 0.9 : 0);
          ctx.beginPath(); ctx.arc(sx + off, sy, 0.22, 0, 7); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      return;
    }
    if (J.pattern === 'snow') {
      ctx.fillStyle = J.s;
      ctx.globalAlpha = 0.35;
      for (var wy = y + 1.2; wy < y + h; wy += 2.6) {
        for (var wx = x + 1.2; wx < x + w; wx += 3.1) {
          ctx.beginPath(); ctx.arc(wx, wy, 0.24, 0, 7); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      return;
    }
    // zebra — měkké vodorovné pruhy
    ctx.strokeStyle = J.s;
    ctx.globalAlpha = 0.80;
    ctx.lineWidth = where === 'arm' ? 0.7 : 0.85;
    for (var yy = y + 1.1; yy < y + h + 0.4; yy += 1.5) {
      ctx.beginPath();
      ctx.moveTo(x - 0.4, yy);
      ctx.quadraticCurveTo(x + w / 2, yy + 0.55, x + w + 0.4, yy - 0.2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawLeg(ctx, x, swing, tuck, back) {
    var P = LK.pants, S = LK.shoes;
    ctx.save();
    ctx.translate(x, HIP);
    ctx.rotate(swing);
    if (tuck) ctx.translate(0, -tuck * 0.55);
    if (back) ctx.globalAlpha = 0.88;

    // nohavice
    ctx.fillStyle = lg(ctx, 0, 0, 0, 4.2, [[0, P.l], [0.5, P.b], [1, P.d]]);
    rr(ctx, -0.87, -0.2, 1.74, 3.9 - (tuck ? tuck * 0.5 : 0), 0.8);
    ctx.fill();

    // bota
    var fy = 3.45 - (tuck ? tuck * 0.5 : 0);
    ctx.fillStyle = lg(ctx, 0, fy, 0, fy + 1.4, [[0, S.l], [1, S.d]]);
    rr(ctx, -1.1, fy, 2.2, 1.4, 0.55);
    ctx.fill();
    ctx.fillStyle = '#ded7ca';
    ctx.globalAlpha = (back ? 0.45 : 0.6);
    ctx.fillRect(-1.1, fy + 1.22, 2.2, 0.22);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawArm(ctx, side, swing, up, back) {
    var J = LK.jacket;
    ctx.save();
    ctx.translate(side * (TW - 0.55), SHO + 0.75);
    var ang = swing;
    if (up) ang = side * (0.75 + up * 0.35);
    ctx.rotate(ang);
    if (back) ctx.globalAlpha = 0.9;

    // rukáv
    ctx.fillStyle = lg(ctx, 0, 0, 0, 3.1, [[0, J.l], [1, J.d]]);
    rr(ctx, -0.72, -0.15, 1.44, 3.05, 0.7);
    ctx.fill();
    ctx.save();
    rr(ctx, -0.72, -0.15, 1.44, 3.05, 0.7);
    ctx.clip();
    drawPattern(ctx, J, -0.72, -0.15, 1.44, 3.2, 'arm');
    ctx.restore();
    ctx.globalAlpha = back ? 0.8 : 1;

    // ruka
    ctx.fillStyle = SKIN;
    ctx.beginPath(); ctx.arc(0, 3.15, 0.66, 0, 7); ctx.fill();
    ctx.restore();
  }

  function drawHead(ctx, t, sp) {
    var H = LK.hair;
    // mašle čelenky vzadu (za vlasy)
    drawBandTails(ctx, t, sp);
    // krk
    ctx.fillStyle = SKIN_D;
    rr(ctx, -0.72, NECKY, 1.44, 1.5, 0.6);
    ctx.fill();

    // zadní hmota vlasů (jeden celek, pod hlavou)
    ctx.fillStyle = lg(ctx, 0, HEADY - HEADR, 0, HEADY + HEADR + 2.6, [
      [0, H.l], [0.5, H.b], [1, H.d]
    ]);
    ctx.beginPath();
    ctx.ellipse(-0.2, HEADY + 0.3, HEADR + 0.45, HEADR + 0.72, 0, 0, 7);
    ctx.fill();
    // prodloužení vlasů dozadu k ramenům
    ctx.beginPath();
    ctx.moveTo(-HEADR - 0.35, HEADY - 0.3);
    ctx.quadraticCurveTo(-HEADR - 1.15, HEADY + 2.6, -HEADR + 0.2, HEADY + 4.0);
    ctx.quadraticCurveTo(-0.2, HEADY + 2.2, -0.1, HEADY - 0.4);
    ctx.closePath();
    ctx.fill();

    // obličej
    ctx.fillStyle = lg(ctx, 0, HEADY - HEADR, 0, HEADY + HEADR, [
      [0, SKIN_L], [0.65, SKIN], [1, SKIN_D]
    ]);
    ctx.beginPath(); ctx.arc(0, HEADY + 0.16, HEADR, 0, 7); ctx.fill();

    // ucho (vzadu)
    ctx.fillStyle = SKIN_D;
    ctx.beginPath(); ctx.ellipse(-HEADR + 0.25, HEADY + 0.55, 0.62, 0.85, -0.2, 0, 7); ctx.fill();

    drawBangs(ctx, t, sp);
    drawFace(ctx, t);
    drawHeadwear(ctx, t, sp);
  }

  function drawBangs(ctx, t, sp) {
    var H = LK.hair;
    var sway = Math.sin(t * 3.2) * (0.10 + sp * 0.08);
    var topY = HEADY - HEADR - 0.42;
    ctx.fillStyle = lg(ctx, 0, topY, 0, HEADY + 1.4, [
      [0, H.l], [0.45, H.b], [1, H.d]
    ]);
    ctx.beginPath();
    ctx.moveTo(-HEADR - 0.28, HEADY - 0.25);
    ctx.quadraticCurveTo(-HEADR - 0.15, topY, 0, topY);
    ctx.quadraticCurveTo(HEADR + 0.15, topY, HEADR + 0.28, HEADY - 0.25);
    // pravá strana ofiny se špičkami
    ctx.lineTo(HEADR + 0.05, HEADY + 0.1);
    ctx.quadraticCurveTo(HEADR - 0.45, HEADY + 1.05, HEADR - 1.0, HEADY - 0.25);
    ctx.quadraticCurveTo(0.85 + sway, HEADY + 1.15, 0.25 + sway, HEADY - 0.35);
    ctx.quadraticCurveTo(-0.45 + sway, HEADY + 1.0, -1.05, HEADY - 0.3);
    ctx.quadraticCurveTo(-1.75, HEADY + 0.55, -HEADR - 0.05, HEADY + 0.05);
    ctx.closePath();
    ctx.fill();

    // boční prameny spadající k líci
    ctx.beginPath();
    ctx.moveTo(-HEADR - 0.15, HEADY - 0.5);
    ctx.quadraticCurveTo(-HEADR - 0.75, HEADY + 1.7, -HEADR + 0.25, HEADY + 2.55);
    ctx.quadraticCurveTo(-HEADR + 0.6, HEADY + 1.3, -HEADR + 0.55, HEADY + 0.15);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(HEADR + 0.15, HEADY - 0.5);
    ctx.quadraticCurveTo(HEADR + 0.75, HEADY + 1.7, HEADR - 0.25, HEADY + 2.55);
    ctx.quadraticCurveTo(HEADR - 0.6, HEADY + 1.3, HEADR - 0.55, HEADY + 0.15);
    ctx.closePath(); ctx.fill();
  }

  function drawFace(ctx, t) {
    var blink = (t % 4.2) < 0.13;
    var eyeY = HEADY + 0.62;
    var ex = 0.86;
    if (!blink) {
      // bělmo
      ctx.fillStyle = '#f8f5ef';
      ctx.beginPath(); ctx.ellipse(-ex, eyeY, 0.62, 0.74, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(ex, eyeY, 0.62, 0.74, 0, 0, 7); ctx.fill();
      // duhovka
      ctx.fillStyle = EYE;
      ctx.beginPath(); ctx.arc(-ex + 0.06, eyeY + 0.04, 0.42, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(ex + 0.06, eyeY + 0.04, 0.42, 0, 7); ctx.fill();
      ctx.fillStyle = EYE_D;
      ctx.beginPath(); ctx.arc(-ex + 0.06, eyeY + 0.16, 0.22, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(ex + 0.06, eyeY + 0.16, 0.22, 0, 7); ctx.fill();
      ctx.fillStyle = '#0d1f16';
      ctx.beginPath(); ctx.arc(-ex + 0.06, eyeY + 0.14, 0.13, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(ex + 0.06, eyeY + 0.14, 0.13, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.arc(-ex - 0.08, eyeY - 0.12, 0.12, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(ex - 0.08, eyeY - 0.12, 0.12, 0, 7); ctx.fill();
    } else {
      ctx.strokeStyle = LK.hair.b; ctx.lineWidth = 0.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-ex - 0.5, eyeY); ctx.lineTo(-ex + 0.5, eyeY); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex - 0.5, eyeY); ctx.lineTo(ex + 0.5, eyeY); ctx.stroke();
    }

    // obočí
    ctx.strokeStyle = LK.hair.b;
    ctx.lineWidth = 0.38;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-ex - 0.55, eyeY - 0.95); ctx.lineTo(-ex + 0.35, eyeY - 1.05); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex - 0.35, eyeY - 1.05); ctx.lineTo(ex + 0.55, eyeY - 0.95); ctx.stroke();

    // nos
    ctx.fillStyle = SKIN_D;
    ctx.beginPath(); ctx.arc(0.1, HEADY + 1.18, 0.16, 0, 7); ctx.fill();

    // ústa
    ctx.strokeStyle = '#a8525a';
    ctx.lineWidth = 0.3;
    ctx.beginPath(); ctx.arc(0.08, HEADY + 1.55, 0.44, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();

    // septum piercing (volitelné)
    var PC = (LK && LK.piercing) || DEF.piercing;
    if (PC && PC.kind === 'septum') {
      ctx.save();
      ctx.strokeStyle = PC.c1 || '#d8d8d8';
      ctx.lineWidth = 0.18;
      ctx.beginPath();
      ctx.arc(0.08, HEADY + 1.42, 0.34, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      // malé kuličky na koncích
      ctx.fillStyle = PC.c2 || PC.c1 || '#9a9a9a';
      ctx.beginPath(); ctx.arc(-0.22, HEADY + 1.52, 0.07, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(0.38, HEADY + 1.52, 0.07, 0, 7); ctx.fill();
      ctx.restore();
    }

    // rtěnka / tváře – roztomilý detail
    ctx.fillStyle = BLUSH;
    ctx.beginPath(); ctx.ellipse(-1.5, HEADY + 1.15, 0.46, 0.28, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(1.5, HEADY + 1.15, 0.46, 0.28, 0, 0, 7); ctx.fill();
  }

  /* ---------- pokrývky hlavy ---------- */

  function drawHeadwear(ctx, t, sp) {
    var H = LK.head || DEF.head;
    var kind = H.kind || 'band';
    if (kind === 'none') return;
    if (kind === 'santa') return drawSanta(ctx, H, t, sp);
    if (kind === 'beanie') return drawBeanie(ctx, H, t, sp);
    if (kind === 'earmuffs') return drawEarmuffs(ctx, H, t, sp);
    if (kind === 'star') return drawStarClip(ctx, H, t, sp);
    if (kind === 'crown') return drawCrown(ctx, H, t, sp);
    return drawBand(ctx, H, t, sp);
  }

  function drawBandTails(ctx, t, sp) {
    var H = LK.head || DEF.head;
    if ((H.kind || 'band') !== 'band') return;
    var y0 = HEADY - 1.35, sw = Math.sin(t * 4) * 0.18 + sp * 0.22;
    ctx.fillStyle = H.c2;
    ctx.beginPath();
    ctx.moveTo(-HEADR + 0.15, y0 + 0.1);
    ctx.quadraticCurveTo(-HEADR - 0.85, y0 - 0.05 + sw, -HEADR - 1.15, y0 + 0.7 + sw);
    ctx.quadraticCurveTo(-HEADR - 0.55, y0 + 0.75, -HEADR + 0.1, y0 + 0.75);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = H.c1;
    ctx.beginPath();
    ctx.moveTo(-HEADR + 0.05, y0 + 0.35);
    ctx.quadraticCurveTo(-HEADR - 0.7, y0 + 0.45 + sw, -HEADR - 0.9, y0 + 1.25 + sw);
    ctx.quadraticCurveTo(-HEADR - 0.4, y0 + 1.0, -HEADR - 0.02, y0 + 0.9);
    ctx.closePath(); ctx.fill();
  }

  function drawBand(ctx, H, t, sp) {
    var y0 = HEADY - 1.35, h = 0.9;
    ctx.save();
    ctx.beginPath(); ctx.arc(0, HEADY + 0.16, HEADR + 0.10, 0, 7); ctx.clip();
    ctx.fillStyle = lg(ctx, 0, y0, 0, y0 + h, [
      [0, H.c1], [0.45, H.c1], [1, H.c2]
    ]);
    ctx.beginPath();
    ctx.moveTo(-HEADR - 0.4, y0);
    ctx.quadraticCurveTo(0, y0 - 0.35, HEADR + 0.4, y0);
    ctx.lineTo(HEADR + 0.4, y0 + h);
    ctx.quadraticCurveTo(0, y0 + h - 0.3, -HEADR - 0.4, y0 + h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.42)';
    ctx.lineWidth = 0.22;
    ctx.beginPath();
    ctx.moveTo(-HEADR - 0.4, y0 + 0.12);
    ctx.quadraticCurveTo(0, y0 - 0.2, HEADR + 0.4, y0 + 0.12);
    ctx.stroke();
    ctx.restore();

    // uzel na boku
    ctx.fillStyle = H.c2;
    ctx.beginPath(); ctx.arc(-HEADR + 0.02, y0 + 0.5, 0.42, 0, 7); ctx.fill();
  }

  function drawSanta(ctx, H, t, sp) {
    var topY = HEADY - HEADR - 2.5;
    var sway = Math.sin(t * 2.6) * (0.12 + sp * 0.2);
    // kužel
    ctx.fillStyle = lg(ctx, -3, topY, 3, HEADY, [
      [0, H.c1], [0.6, H.c1], [1, H.c2]
    ]);
    ctx.beginPath();
    ctx.moveTo(-HEADR - 0.25, HEADY - 1.15);
    ctx.quadraticCurveTo(-HEADR + 0.3, topY + 1.0, -0.6 + sway, topY);
    ctx.quadraticCurveTo(HEADR - 0.4, topY + 1.4, HEADR + 0.25, HEADY - 1.15);
    ctx.closePath();
    ctx.fill();
    // bílý lem
    ctx.fillStyle = '#fbf7ef';
    rr(ctx, -HEADR - 0.35, HEADY - 1.85, HEADR * 2 + 0.7, 1.15, 0.55);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,190,175,.35)';
    rr(ctx, -HEADR - 0.35, HEADY - 0.95, HEADR * 2 + 0.7, 0.3, 0.15);
    ctx.fill();
    // bambule
    ctx.fillStyle = '#fbf7ef';
    ctx.beginPath(); ctx.arc(-0.6 + sway, topY + 0.1, 0.78, 0, 7); ctx.fill();
  }

  function drawBeanie(ctx, H, t, sp) {
    var topY = HEADY - HEADR - 1.55;
    var sway = Math.sin(t * 2.2) * (0.06 + sp * 0.12);
    // čepice
    ctx.fillStyle = lg(ctx, 0, topY, 0, HEADY - 0.4, [
      [0, H.c1], [0.65, H.c1], [1, H.c2]
    ]);
    ctx.beginPath();
    ctx.moveTo(-HEADR - 0.1, HEADY - 1.05);
    ctx.quadraticCurveTo(-HEADR - 0.2, topY, 0, topY);
    ctx.quadraticCurveTo(HEADR + 0.2, topY, HEADR + 0.1, HEADY - 1.05);
    ctx.closePath();
    ctx.fill();
    // ohrnutý lem
    ctx.fillStyle = H.c2;
    rr(ctx, -HEADR - 0.3, HEADY - 1.5, HEADR * 2 + 0.6, 1.05, 0.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.lineWidth = 0.22;
    for (var i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(-HEADR + i * 0.85, HEADY - 1.35);
      ctx.lineTo(-HEADR + i * 0.85, HEADY - 0.55);
      ctx.stroke();
    }
    // bambule
    ctx.fillStyle = '#fbf7ef';
    ctx.beginPath(); ctx.arc(sway, topY - 0.45, 0.72, 0, 7); ctx.fill();
  }

  function drawEarmuffs(ctx, H, t, sp) {
    // oblouk přes temeno
    ctx.strokeStyle = H.c1;
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.arc(0, HEADY + 0.1, HEADR + 0.55, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    // mušle
    ctx.fillStyle = H.c1;
    ctx.beginPath(); ctx.ellipse(-HEADR - 0.15, HEADY + 0.55, 0.85, 1.0, -0.15, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(HEADR + 0.15, HEADY + 0.55, 0.85, 1.0, 0.15, 0, 7); ctx.fill();
    ctx.fillStyle = H.c2;
    ctx.beginPath(); ctx.ellipse(-HEADR - 0.15, HEADY + 0.55, 0.45, 0.6, -0.15, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(HEADR + 0.15, HEADY + 0.55, 0.45, 0.6, 0.15, 0, 7); ctx.fill();
  }

  function drawStarClip(ctx, H, t, sp) {
    var x = HEADR - 0.55, y = HEADY - 1.65;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 2 + 1) * 0.12);
    star(ctx, 0, 0, 0.95, 0.45, H.c1);
    star(ctx, 0, 0, 0.5, 0.24, H.c2);
    ctx.restore();
  }

  function drawCrown(ctx, H, t, sp) {
    var y = HEADY - HEADR - 0.15;
    ctx.fillStyle = H.c1;
    ctx.beginPath();
    ctx.moveTo(-1.7, y);
    ctx.lineTo(-1.45, y - 1.5);
    ctx.lineTo(-0.7, y - 0.6);
    ctx.lineTo(0, y - 1.9);
    ctx.lineTo(0.7, y - 0.6);
    ctx.lineTo(1.45, y - 1.5);
    ctx.lineTo(1.7, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = H.c2;
    ctx.fillRect(-1.7, y - 0.15, 3.4, 0.45);
    ctx.fillStyle = '#f7f1e2';
    ctx.beginPath(); ctx.arc(0, y - 1.55, 0.28, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(-1.4, y - 1.15, 0.22, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(1.4, y - 1.15, 0.22, 0, 7); ctx.fill();
  }

  function star(ctx, cx, cy, R, r, color) {
    var i, a;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (i = 0; i < 10; i++) {
      a = -Math.PI / 2 + i * Math.PI / 5;
      var rad = (i % 2) ? r : R;
      var px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawHood(ctx, chain) {
    var J = LK.jacket;
    var o = ribbonSides(chain, 1.45, 0.30);
    var tip = chain[chain.length - 1];
    ctx.save();
    ribbonPath(ctx, o);
    ctx.fillStyle = lg(ctx, -4, SHO - 2, 2, SHO + 4, [
      [0, J.b], [0.55, J.d], [1, J.d]
    ]);
    ctx.fill();
    ctx.clip();
    if (J.pattern === 'zebra' || J.pattern === 'candy') {
      ctx.strokeStyle = J.s;
      ctx.globalAlpha = 0.70;
      ctx.lineWidth = 0.9;
      ctx.lineCap = 'round';
      for (var i = 1; i < o.n - 1; i++) {
        ctx.beginPath();
        ctx.moveTo(o.L[i].x, o.L[i].y);
        ctx.lineTo(o.R[i].x, o.R[i].y);
        ctx.stroke();
      }
    }
    // stín u kořene kapuce
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(55,50,64,.12)';
    ctx.fillRect(-5, SHO - 3, 6, 4);
    ctx.restore();

    // zakulacená špička
    ctx.fillStyle = J.d;
    ctx.beginPath(); ctx.arc(tip.x, tip.y, 0.32, 0, 7); ctx.fill();
  }

  function drawHair(ctx, chain, w0, w1) {
    var H = LK.hair;
    var o = ribbonSides(chain, w0, w1);
    var tip = chain[chain.length - 1];
    ctx.save();
    ribbonPath(ctx, o);
    ctx.fillStyle = lg(ctx, 0, chain[0].y, 0, tip.y + 3, [
      [0, H.l], [0.45, H.b], [1, H.d]
    ]);
    ctx.fill();
    ctx.clip();
    // měkký odlesk po levé straně pramene
    ctx.strokeStyle = H.l;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (var i = 0; i < o.n; i++) {
      var p = o.L[i];
      if (i) ctx.lineTo(p.x + 0.5, p.y + 0.4); else ctx.moveTo(p.x + 0.5, p.y + 0.4);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  var root = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : this);
  root.WaflickasModel = WaflickasModel;
  root.WaflickasANIM = { IDLE: 'idle', RUN: 'run', JUMP: 'jump', FALL: 'fall' };
})();
