/* Tatínek — dospělý muž (Postava D, Level 4, bez čepice / plešatý).
 * Rozhraní kompatibilní s WaflickasModel:
 *   new TatinekModel(x, y, w, h)
 *   M.x, M.y, M.w, M.h, M.facing (1|-1), M.anim ('idle'|'run'|'jump'|'fall'),
 *   M.vx, M.vy, M.on, M.moving, M.speed, M.frame
 *   M.look — volitelný vzhled (jacket, pants, shoes, hair, head)
 *   M.draw(ctx, time, dt)
 *
 * Lokální souřadnice, chodidla na y = 0, postava hledí doprava.
 */

(function () {
  'use strict';

  var SKIN      = '#f7d8b8';
  var SKIN_L    = '#fce8d4';
  var SKIN_D    = '#e2b792';
  var SKIN_SHINE= 'rgba(255, 250, 242, 0.42)';
  var BLUSH     = 'rgba(200, 160, 140, 0.35)';
  var EYE       = '#3a2e2e';
  var EYE_D     = '#1a120f';
  var HAIR      = '#4a3a32';
  var HAIR_D    = '#2a1e18';
  var JACKET    = '#1a1a1a';
  var JACKET_D  = '#0f0f0f';
  var JACKET_L  = '#2a2a2a';
  var ZIP       = '#f7f3e8';
  var TRIM      = '#b8e62e';
  var PANTS     = '#2a2a2a';
  var PANTS_D   = '#1a1a1a';
  var SHOES     = '#1a120f';
  var SHOES_D   = '#0a0807';

  var HEADR = 2.45;
  var HEADY = -12.30;
  var NECKY = -10.10;
  var SHO   = -9.20;
  var HIP   = -5.60;
  var TW    = 2.85;

  var DEF = {
    jacket: { l: JACKET_L, b: JACKET, d: JACKET_D, s: ZIP, pattern: 'none' },
    pants:  { l: PANTS, b: PANTS_D, d: '#151515', pattern: 'none' },
    shoes:  { l: SHOES, d: SHOES_D },
    hair:   { l: HAIR, b: HAIR_D, d: '#15100d' },
    head:   { kind: 'bald' }
  };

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

  function TatinekModel(x, y, w, h) {
    this.x = x || 0;
    this.y = (y == null) ? -10 : y;
    this.w = w || 15;
    this.h = h || 17.0;
    this.facing = 1;
    this.anim = 'idle';
    this.vx = 0;
    this.vy = 0;
    this.on = 0;
    this.moving = false;
    this.speed = 0;
    this.frame = 0;
    this.look = null;

    this._squash = 0;
    this._bob = 0;
    this._runBlend = 0;
  }

  TatinekModel.prototype.draw = function (ctx, time, dt) {
    var t = time || 0;
    var anim = this.anim || 'idle';
    var air = anim === 'jump' || anim === 'fall';
    var running = anim === 'run' || (!air && this.moving);
    var sp = Math.min(2.6, Math.abs(this.vx || 0));
    var dir = this.facing < 0 ? -1 : 1;
    var phase = (this.frame || 0);

    this._runBlend += ((running ? 1 : 0) - this._runBlend) * 0.24;
    var rb = this._runBlend;

    var LK = resolveLook(this.look);

    ctx.save();
    try {
      // měkký stín pod nohama
      ctx.fillStyle = 'rgba(28, 24, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(0, 0.45, 4.0, 1.05, 0, 0, Math.PI * 2);
      ctx.fill();

      // squash & stretch + orientace
      var stretch = air ? Math.max(-0.15, Math.min(0.15, (this.vy || 0) * 0.014)) : 0;
      this._squash += (stretch - this._squash) * 0.26;
      ctx.scale((1 - this._squash * 0.25) * dir, 1 + this._squash * 0.44);

      var lean = running ? 0.11 : (air ? 0.04 : 0);
      var bob = running ? Math.abs(Math.sin(phase * 1.8)) * -0.34 * rb : Math.sin(t * 2.3) * 0.16;
      this._bob += (bob - this._bob) * 0.38;

      ctx.save();
      try {
        ctx.translate(0, this._bob * 0.45);
        if (lean) ctx.rotate(lean);

        var legSwing = 0, armSwing = 0, tuck = 0, raise = 0;
        if (anim === 'jump') {
          tuck = 1;
          raise = 1;
        } else if (anim === 'fall') {
          tuck = 0.55;
          raise = 0.65;
        } else if (running) {
          legSwing = Math.sin(phase) * (0.40 + sp * 0.10) * rb;
          armSwing = Math.sin(phase + Math.PI) * (0.44 + sp * 0.09) * rb;
        } else {
          armSwing = Math.sin(t * 2.2) * 0.05;
        }

        drawLeg(ctx, -1.1, -legSwing, tuck, true, LK);
        drawArm(ctx, -1, -armSwing, raise, true, LK);
        drawTorso(ctx, LK);
        drawLeg(ctx, 1.1, legSwing, tuck, false, LK);
        drawArm(ctx, 1, armSwing, raise, false, LK);
        drawHead(ctx, t, LK);
      } finally {
        ctx.restore();
      }
    } catch (e) {}
    finally {
      ctx.restore();
    }
  };

  function drawTorso(ctx, LK) {
    var J = LK.jacket;
    var h = HIP - SHO + 0.35;

    ctx.fillStyle = 'rgba(15, 15, 20, 0.20)';
    rr(ctx, -TW - 0.15, SHO + 0.25, TW * 2 + 0.3, h + 0.2, 2.2);
    ctx.fill();

    ctx.fillStyle = lg(ctx, -TW, 0, TW, 0, [
      [0, J.d], [0.35, J.l], [0.68, J.b], [1, J.d]
    ]);
    ctx.beginPath();
    ctx.moveTo(-TW + 0.2, SHO + 0.4);
    ctx.quadraticCurveTo(-TW - 0.3, SHO + h * 0.45, -TW + 0.2, HIP + 0.6);
    ctx.lineTo(TW - 0.2, HIP + 0.6);
    ctx.quadraticCurveTo(TW + 0.3, SHO + h * 0.45, TW - 0.2, SHO + 0.4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = lg(ctx, 0, SHO, 0, HIP, [
      [0, 'rgba(255,255,255,0.10)'],
      [0.5, 'rgba(255,255,255,0)'],
      [1, 'rgba(60,55,70,.14)']
    ]);
    ctx.fillRect(-TW, SHO, TW * 2, h);

    ctx.fillStyle = TRIM;
    ctx.fillRect(TW - 0.55, SHO + 0.6, 0.55, 1.2);
    ctx.fillRect(-TW, SHO + 0.6, 0.55, 1.2);

    ctx.fillStyle = J.s || ZIP;
    ctx.fillRect(-0.22, SHO + 0.5, 0.44, h - 0.4);

    ctx.fillStyle = 'rgba(70,62,66,.35)';
    ctx.fillRect(-TW + 0.2, HIP - 0.8, TW * 2 - 0.4, 0.5);
    ctx.fillStyle = 'rgba(230,224,211,.55)';
    ctx.fillRect(-0.5, HIP - 0.9, 1.0, 0.6);
  }

  function drawLeg(ctx, x, swing, tuck, back, LK) {
    var P = LK.pants;
    var S = LK.shoes;
    ctx.save();
    ctx.translate(x, HIP + 0.2);
    ctx.rotate(swing);
    if (tuck) ctx.translate(0, -tuck * 0.55);
    if (back) ctx.globalAlpha = 0.86;

    var legLen = 3.4 - (tuck ? tuck * 0.45 : 0);

    ctx.fillStyle = lg(ctx, 0, 0, 0, legLen, [
      [0, P.b],
      [0.35, P.l],
      [1, P.d]
    ]);
    rr(ctx, -0.58, -0.1, 1.16, legLen, 0.5);
    ctx.fill();

    var fy = legLen - 0.25;
    ctx.fillStyle = lg(ctx, -0.85, fy, 1.0, fy + 1.1, [
      [0, S.l],
      [1, S.d]
    ]);
    rr(ctx, -0.82, fy, 1.85, 1.05, 0.5);
    ctx.fill();

    ctx.fillStyle = '#e0e0e0';
    rr(ctx, -0.82, fy + 0.85, 1.85, 0.22, 0.12);
    ctx.fill();

    ctx.restore();
  }

  function drawArm(ctx, side, swing, up, back, LK) {
    var J = LK.jacket;
    ctx.save();
    ctx.translate(side * (TW - 0.25), SHO + 0.55);

    var ang = up ? side * 1.0 : swing;
    ctx.rotate(ang);
    if (back) ctx.globalAlpha = 0.9;

    ctx.fillStyle = lg(ctx, 0, 0, 0, 2.75, [
      [0, J.l],
      [1, J.d]
    ]);
    rr(ctx, -0.58, -0.15, 1.16, 2.7, 0.55);
    ctx.fill();

    ctx.fillStyle = TRIM;
    ctx.fillRect(-0.55, 2.1, 1.1, 0.2);

    ctx.fillStyle = lg(ctx, 0, 2.6, 0, 2.95, [
      [0, SKIN],
      [1, SKIN_D]
    ]);
    rr(ctx, -0.44, 2.65, 0.88, 0.3, 0.22);
    ctx.fill();

    ctx.restore();
  }

  function drawHead(ctx, t, LK) {
    var H = LK.hair;

    // krk
    ctx.fillStyle = SKIN_D;
    rr(ctx, -0.62, NECKY, 1.24, 1.3, 0.6);
    ctx.fill();

    // jemný pruh vlasů nízko vzadu u krku (bez čepice, horní část hlavy zůstává holá/plešatá)
    ctx.fillStyle = H.b;
    ctx.beginPath();
    ctx.ellipse(-HEADR + 0.12, HEADY + 0.95, 0.45, 0.95, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // celá plešatá hlava
    ctx.fillStyle = lg(ctx, 0, HEADY - HEADR, 0, HEADY + HEADR, [
      [0, SKIN_L],
      [0.58, SKIN],
      [1, SKIN_D]
    ]);
    ctx.beginPath();
    ctx.ellipse(0, HEADY + 0.1, HEADR * 1.02, HEADR * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();

    // jemný lesk pleše nahoře
    ctx.fillStyle = SKIN_SHINE;
    ctx.beginPath();
    ctx.ellipse(0.15, HEADY - HEADR + 0.62, 1.15, 0.42, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // ouško
    ctx.fillStyle = SKIN_D;
    ctx.beginPath();
    ctx.ellipse(-HEADR + 0.18, HEADY + 0.5, 0.48, 0.72, -0.15, 0, Math.PI * 2);
    ctx.fill();

    drawFace(ctx, t, H);
  }

  function drawFace(ctx, t, H) {
    var blink = (t % 4.4) < 0.13;
    var eyeY = HEADY + 0.5;
    var ex = 0.9;

    if (!blink) {
      ctx.fillStyle = '#f8f5ef';
      ctx.beginPath();
      ctx.ellipse(-ex + 0.06, eyeY, 0.6, 0.7, 0, 0, Math.PI * 2);
      ctx.ellipse(ex + 0.06, eyeY, 0.6, 0.7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = EYE;
      ctx.beginPath();
      ctx.arc(-ex + 0.1, eyeY + 0.03, 0.4, 0, Math.PI * 2);
      ctx.arc(ex + 0.1, eyeY + 0.03, 0.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = EYE_D;
      ctx.beginPath();
      ctx.arc(-ex + 0.12, eyeY + 0.05, 0.22, 0, Math.PI * 2);
      ctx.arc(ex + 0.12, eyeY + 0.05, 0.22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-ex - 0.04, eyeY - 0.1, 0.12, 0, Math.PI * 2);
      ctx.arc(ex - 0.04, eyeY - 0.1, 0.12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = H.d;
      ctx.lineWidth = 0.28;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-ex - 0.45, eyeY + 0.04);
      ctx.lineTo(-ex + 0.52, eyeY + 0.04);
      ctx.moveTo(ex - 0.45, eyeY + 0.04);
      ctx.lineTo(ex + 0.52, eyeY + 0.04);
      ctx.stroke();
    }

    // obočí
    ctx.strokeStyle = H.d;
    ctx.lineWidth = 0.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-ex - 0.4, eyeY - 0.92);
    ctx.quadraticCurveTo(-ex + 0.05, eyeY - 1.05, -ex + 0.45, eyeY - 0.9);
    ctx.moveTo(ex - 0.45, eyeY - 0.9);
    ctx.quadraticCurveTo(ex + 0.05, eyeY - 1.05, ex + 0.4, eyeY - 0.92);
    ctx.stroke();

    // nos
    ctx.fillStyle = SKIN_D;
    ctx.beginPath();
    ctx.arc(0.14, HEADY + 1.0, 0.16, 0, Math.PI * 2);
    ctx.fill();

    // mírný úsměv
    ctx.strokeStyle = '#8a4a3a';
    ctx.lineWidth = 0.28;
    ctx.beginPath();
    ctx.arc(0.12, HEADY + 1.18, 0.34, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // tvářenka
    ctx.fillStyle = BLUSH;
    ctx.beginPath();
    ctx.ellipse(-1.35, HEADY + 1.02, 0.4, 0.24, 0, 0, Math.PI * 2);
    ctx.ellipse(1.45, HEADY + 1.02, 0.4, 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    // strniště / krátké vousy
    ctx.fillStyle = H.d;
    ctx.globalAlpha = 0.72;
    var beardPts = [
      [-ex - 0.28, eyeY + 0.75], [-ex + 0.05, eyeY + 0.82], [ex + 0.28, eyeY + 0.75],
      [-ex - 0.18, HEADY + 1.32], [0.12, HEADY + 1.4], [ex + 0.18, HEADY + 1.32],
      [-ex - 0.05, HEADY + 1.62], [0.12, HEADY + 1.7], [ex + 0.05, HEADY + 1.62]
    ];
    for (var i = 0; i < beardPts.length; i++) {
      ctx.beginPath();
      ctx.arc(beardPts[i][0], beardPts[i][1], 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  var root = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : this);
  root.TatinekModel = TatinekModel;
})();
