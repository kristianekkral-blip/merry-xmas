/* TerezaModel - extracted for game use */
(function () {
      'use strict';

      var SKIN   = '#ecd2b6';
      var SKIN_L = '#f6e4d2';
      var SKIN_D = '#cfa37e';
      var BLUSH  = 'rgba(214, 112, 112, 0.36)';
      var EYE_RING = '#3b2b22';
      var EYE      = '#5a4435';
      var EYE_L    = '#9c7a60';
      var HAIR_L = '#f6ecd4';
      var HAIR_B = '#e4be63';
      var HAIR_D = '#b88f38';
      var GOLD_L = '#ffe599';
      var GOLD_B = '#d4a024';
      var CRIMSON_L = '#e63946';
      var CRIMSON_B = '#a41623';

      // Štíhlejší a vyšší proporce maminky
      var HEADR = 2.25, HEADY = -14.85, SHO = -11.75, HIP = -7.35, TW = 2.15;
      var NECKY = -12.55;

      var DEF = {
        jacket: {
          l: '#fcf8f0',
          b: '#e8decb',
          d: '#b8aa94',
          s: '#d62839',
          accent: '#d4a024',
          pattern: 'festive-blazer'
        },
        pants:  { l: '#4c3735', b: '#352423', d: '#211515' },
        shoes:  { l: '#b81d2b', d: '#690b14' },
        hair:   { l: HAIR_L, b: HAIR_B, d: HAIR_D },
        head:   { kind: 'none', c1: '#d4a024', c2: '#b81d2b' }
      };

      var OUTFITS = [
        {
          jacket: { l: '#fcf8f0', b: '#e8decb', d: '#b8aa94', s: '#d62839', accent: '#d4a024', pattern: 'festive-blazer' },
          pants:  { l: '#4c3735', b: '#352423', d: '#211515' },
          shoes:  { l: '#b81d2b', d: '#690b14' },
          head:   { kind: 'none', c1: '#d4a024', c2: '#b81d2b' }
        },
        {
          jacket: { l: '#e84855', b: '#b51727', d: '#6e0b15', s: '#ffd166', accent: '#ffe599', pattern: 'festive-velvet' },
          pants:  { l: '#2b2d36', b: '#1c1e24', d: '#101114' },
          shoes:  { l: '#d4a024', d: '#8f650b' },
          head:   { kind: 'band', c1: '#d4a024', c2: '#b51727' }
        },
        {
          jacket: { l: '#f7f4eb', b: '#d8d1c2', d: '#9c9382', s: '#2d6a4f', accent: '#d4a024', pattern: 'festive-emerald' },
          pants:  { l: '#3c2a2a', b: '#291c1c', d: '#191010' },
          shoes:  { l: '#2d6a4f', d: '#183a2b' },
          head:   { kind: 'none', c1: '#2d6a4f', c2: '#d4a024' }
        }
      ];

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
          p.x += vx + windX * f + Math.sin(t * 6.2 + i * 1.7 + phase) * turb;
          p.y += vy + grav + windY + Math.cos(t * 4.9 + i * 1.9 + phase) * turb * 0.6;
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

      function TerezaModel(x, y, w, h) {
        this.x = x || 0;
        this.y = (y == null) ? -10 : y;
        this.w = w || 13;
        this.h = h || 18.5;
        this.facing = 1;
        this.anim = 'idle';
        this.vx = 0; this.vy = 0; this.on = 0;
        this.moving = false; this.speed = 0; this.frame = 0;
        this.look = null;

        this._hair = mkChain(5, -1.7, HEADY + 0.8, 0.85);
        this._squash = 0;
        this._bob = 0;
        this._runBlend = 0;
      }

      TerezaModel.prototype.draw = function (ctx, time, dt) {
        var t = time || 0;
        var anim = this.anim || 'idle';
        var air = anim === 'jump' || anim === 'fall';
        var running = anim === 'run' || (!air && this.moving);
        var sp = Math.min(2.4, Math.abs(this.vx || 0));
        var dir = this.facing < 0 ? -1 : 1;
        var localV = (this.vx || 0) * dir;
        var phase = (this.frame || 0);

        this._runBlend += ((running ? 1 : 0) - this._runBlend) * 0.22;
        var rb = this._runBlend;

        var LK = resolveLook(this.look);

        ctx.save();
        try {
          var shGrad = ctx.createRadialGradient(0, 0.55, 0.3, 0, 0.55, 4.1);
          shGrad.addColorStop(0, 'rgba(6, 8, 16, 0.45)');
          shGrad.addColorStop(0.7, 'rgba(6, 8, 16, 0.16)');
          shGrad.addColorStop(1, 'rgba(6, 8, 16, 0)');
          ctx.fillStyle = shGrad;
          ctx.beginPath(); ctx.ellipse(0, 0.55, 4.1, 1.3, 0, 0, Math.PI * 2); ctx.fill();

          var stretch = air ? Math.max(-0.14, Math.min(0.14, (this.vy || 0) * 0.013)) : 0;
          this._squash += (stretch - this._squash) * 0.25;
          ctx.scale(1 - this._squash * 0.24, 1 + this._squash * 0.42);

          var windHair = -localV * 0.55;
          var lift = air ? 0.10 : Math.min(0.46, sp * 0.15);
          var turbHair = 0.035 + sp * 0.03;
          var gravHair = Math.max(-0.14, 0.055 - lift * 0.5);

          simulate(this._hair, -1.7, HEADY + 0.8, 0.85, 0.91, gravHair * 1.75,
                   windHair * 0.8, -lift * 0.06, turbHair * 0.7, t, 1.1);

          var lean = running ? 0.07 : (air ? 0.02 : 0);
          var bob = running ? Math.sin(phase * 2) * 0.26 * rb : Math.sin(t * 2.0) * 0.14;
          this._bob += (bob - this._bob) * 0.4;

          drawHair(ctx, this._hair, 1.15, 0.32, LK);

          ctx.save();
          try {
            ctx.translate(0, this._bob * 0.28);
            if (lean) ctx.rotate(lean * dir);

            var legSwing = 0, armSwing = 0, tuck = 0, raise = 0;
            if (anim === 'jump') { tuck = 1; raise = 1; }
            else if (anim === 'fall') { tuck = 0.55; raise = 0.6; }
            else if (running) {
              legSwing = Math.sin(phase) * (0.31 + sp * 0.09) * rb;
              armSwing = Math.sin(phase + Math.PI) * (0.34 + sp * 0.08) * rb;
            }

            drawLeg(ctx, -0.88, -legSwing, tuck, true, LK);
            drawArm(ctx, -1, -armSwing, raise, true, LK);

            drawTorso(ctx, LK);

            drawLeg(ctx, 0.88, legSwing, tuck, false, LK);
            drawArm(ctx, 1, armSwing, raise, false, LK);

            drawHead(ctx, t, sp, LK);
          } finally {
            ctx.restore();
          }
        } catch (e) {
          // postava nikdy nesmí shodit snímek
        } finally {
          ctx.restore();
        }
      };

      function drawTorso(ctx, LK) {
        var J = LK.jacket;
        var h = HIP - SHO + 0.35;

        ctx.fillStyle = 'rgba(15, 18, 28, 0.24)';
        rr(ctx, -TW - 0.12, SHO + 0.28, TW * 2 + 0.24, h + 0.22, 1.85);
        ctx.fill();

        // projmutý štíhlý trup maminky
        ctx.fillStyle = lg(ctx, -TW, 0, TW, 0, [
          [0, J.d], [0.32, J.l], [0.68, J.b], [1, J.d]
        ]);
        ctx.beginPath();
        ctx.moveTo(-TW + 0.12, SHO + 0.2);
        ctx.quadraticCurveTo(0, SHO - 0.15, TW - 0.12, SHO + 0.2);
        ctx.quadraticCurveTo(TW + 0.18, SHO + h * 0.45, TW - 0.42, SHO + h * 0.72);
        ctx.quadraticCurveTo(TW - 0.15, SHO + h, TW - 0.35, SHO + h);
        ctx.lineTo(-TW + 0.35, SHO + h);
        ctx.quadraticCurveTo(-TW + 0.15, SHO + h, -TW + 0.42, SHO + h * 0.72);
        ctx.quadraticCurveTo(-TW - 0.18, SHO + h * 0.45, -TW + 0.12, SHO + 0.2);
        ctx.closePath();
        ctx.fill();

        ctx.save();
        ctx.clip();

        if (J.pattern === 'festive-blazer') {
          ctx.fillStyle = CRIMSON_B;
          ctx.beginPath();
          ctx.moveTo(-1.12, SHO - 0.2);
          ctx.lineTo(1.12, SHO - 0.2);
          ctx.lineTo(0.68, SHO + 1.85);
          ctx.lineTo(-0.68, SHO + 1.85);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = GOLD_B;
          ctx.lineWidth = 0.24;
          ctx.beginPath();
          ctx.moveTo(-1.22, SHO);
          ctx.lineTo(-0.45, SHO + 2.05);
          ctx.moveTo(1.22, SHO);
          ctx.lineTo(0.45, SHO + 2.05);
          ctx.stroke();
        } else if (J.pattern === 'festive-velvet') {
          ctx.strokeStyle = J.s;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 0.22;
          ctx.strokeRect(-TW + 0.32, SHO + 0.35, TW * 2 - 0.64, h - 0.7);
          ctx.globalAlpha = 1;
        } else if (J.pattern === 'festive-emerald') {
          ctx.fillStyle = CRIMSON_L;
          ctx.beginPath();
          ctx.arc(0, SHO + 1.15, 0.48, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = lg(ctx, 0, SHO, 0, HIP, [
          [0, 'rgba(255,255,255,0.22)'],
          [0.48, 'rgba(255,255,255,0)'],
          [1, 'rgba(18,16,26,0.22)']
        ]);
        ctx.fillRect(-TW, SHO, TW * 2, h);

        ctx.strokeStyle = 'rgba(255, 240, 200, 0.32)';
        ctx.lineWidth = 0.3;
        ctx.beginPath();
        ctx.moveTo(-TW + 0.22, SHO + 1.0);
        ctx.lineTo(-TW + 0.22, HIP - 0.5);
        ctx.stroke();
        ctx.restore();

        // zlaté knoflíky
        ctx.fillStyle = J.accent || GOLD_B;
        ctx.beginPath();
        ctx.arc(0.12, SHO + 2.35, 0.22, 0, Math.PI * 2);
        ctx.arc(0.12, SHO + 3.25, 0.22, 0, Math.PI * 2);
        ctx.fill();

        // štíhlý pásek se zlatou sponou
        ctx.fillStyle = CRIMSON_B;
        ctx.fillRect(-TW + 0.35, HIP - 0.95, TW * 2 - 0.7, 0.5);
        ctx.strokeStyle = GOLD_L;
        ctx.lineWidth = 0.2;
        ctx.strokeRect(-0.46, HIP - 1.05, 0.92, 0.72);
      }

      function drawLeg(ctx, x, swing, tuck, back, LK) {
        var P = LK.pants, S = LK.shoes;
        var legLen = 5.35 - (tuck ? tuck * 0.6 : 0);
        ctx.save();
        ctx.translate(x, HIP);
        ctx.rotate(swing);
        if (tuck) ctx.translate(0, -tuck * 0.55);
        if (back) ctx.globalAlpha = 0.88;

        // delší štíhlá noha
        ctx.fillStyle = lg(ctx, -0.65, 0, 0.65, legLen, [[0, P.l], [0.55, P.b], [1, P.d]]);
        rr(ctx, -0.58, -0.2, 1.16, legLen, 0.56);
        ctx.fill();

        // štíhlá bota se zlatým detailem
        var fy = legLen - 0.35;
        ctx.fillStyle = lg(ctx, -0.8, fy, 0.8, fy + 1.25, [[0, S.l], [1, S.d]]);
        rr(ctx, -0.78, fy, 1.85, 1.22, 0.48);
        ctx.fill();

        ctx.fillStyle = GOLD_L;
        ctx.globalAlpha = back ? 0.45 : 0.78;
        ctx.fillRect(-0.45, fy + 0.42, 0.48, 0.2);
        ctx.globalAlpha = 1;
        ctx.restore();
      }

      function drawArm(ctx, side, swing, up, back, LK) {
        var J = LK.jacket;
        var armLen = 3.85;
        ctx.save();
        ctx.translate(side * (TW - 0.32), SHO + 0.72);
        var ang = swing;
        if (up) ang = side * (0.75 + up * 0.35);
        ctx.rotate(ang);
        if (back) ctx.globalAlpha = 0.9;

        // štíhlý rukáv
        ctx.fillStyle = lg(ctx, -0.55, 0, 0.55, armLen, [[0, J.l], [1, J.d]]);
        rr(ctx, -0.5, -0.15, 1.0, armLen, 0.5);
        ctx.fill();

        // zlatá manžeta
        ctx.fillStyle = J.accent || GOLD_B;
        ctx.fillRect(-0.48, armLen - 0.5, 0.96, 0.22);

        // ruka
        ctx.fillStyle = lg(ctx, 0, armLen - 0.3, 0, armLen + 0.65, [[0, SKIN], [1, SKIN_D]]);
        ctx.beginPath();
        ctx.arc(0, armLen + 0.14, 0.52, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      function drawHead(ctx, t, sp, LK) {
        var H = LK.hair;
        drawBandTails(ctx, t, sp, LK);

        // vlasy za hlavou, bez překrytí dolní části obličeje a krku
        ctx.fillStyle = lg(ctx, 0, HEADY - HEADR, 0, HEADY + HEADR + 1.6, [
          [0, H.l], [0.5, H.b], [1, H.d]
        ]);
        ctx.beginPath();
        ctx.arc(-0.15, HEADY - 0.15, HEADR + 0.28, Math.PI * 0.55, Math.PI * 1.95);
        ctx.closePath();
        ctx.fill();

        // čistý štíhlý krk
        ctx.fillStyle = lg(ctx, 0, NECKY, 0, NECKY + 1.75, [[0, SKIN_D], [1, SKIN]]);
        rr(ctx, -0.58, NECKY, 1.16, 1.75, 0.55);
        ctx.fill();

        // obličej
        ctx.fillStyle = lg(ctx, -HEADR * 0.4, HEADY - HEADR, HEADR * 0.6, HEADY + HEADR, [
          [0, SKIN_L], [0.65, SKIN], [1, SKIN_D]
        ]);
        ctx.beginPath();
        ctx.arc(0, HEADY + 0.10, HEADR, 0, Math.PI * 2);
        ctx.fill();

        // ucho
        ctx.fillStyle = SKIN_D;
        ctx.beginPath();
        ctx.ellipse(-HEADR + 0.22, HEADY + 0.52, 0.52, 0.76, -0.15, 0, Math.PI * 2);
        ctx.fill();

        drawBangs(ctx, t, sp, LK);
        drawFace(ctx, t, LK);
        drawHeadwear(ctx, t, sp, LK);

        ctx.strokeStyle = 'rgba(255, 244, 214, 0.35)';
        ctx.lineWidth = 0.26;
        ctx.beginPath();
        ctx.arc(0, HEADY + 0.10, HEADR - 0.06, Math.PI * 0.82, Math.PI * 1.48);
        ctx.stroke();
      }

      function drawBangs(ctx, t, sp, LK) {
        var H = LK.hair;
        var sway = Math.sin(t * 2.8) * (0.07 + sp * 0.04);
        var topY = HEADY - HEADR - 0.35;

        ctx.fillStyle = lg(ctx, 0, topY, 0, HEADY + 0.65, [
          [0, H.l], [0.5, H.b], [1, H.d]
        ]);
        ctx.beginPath();
        ctx.moveTo(-HEADR - 0.22, HEADY - 0.25);
        ctx.quadraticCurveTo(-HEADR - 0.12, topY, 0, topY);
        ctx.quadraticCurveTo(HEADR + 0.12, topY, HEADR + 0.22, HEADY - 0.25);
        ctx.lineTo(HEADR + 0.08, HEADY - 0.05);
        ctx.quadraticCurveTo(HEADR - 0.45, HEADY + 0.5, HEADR - 0.98, HEADY - 0.52);
        ctx.quadraticCurveTo(0.65 + sway, HEADY + 0.32, 0.18 + sway, HEADY - 0.62);
        ctx.quadraticCurveTo(-0.38 + sway, HEADY + 0.32, -0.98, HEADY - 0.52);
        ctx.quadraticCurveTo(-1.58, HEADY + 0.32, -HEADR - 0.08, HEADY - 0.05);
        ctx.closePath();
        ctx.fill();
      }

      function drawEarring(ctx, x, y, t, accent) {
        var swing = Math.sin(t * 3.4 + x) * 0.08;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(swing);

        ctx.strokeStyle = GOLD_L;
        ctx.lineWidth = 0.2;
        ctx.beginPath();
        ctx.moveTo(0, -0.32);
        ctx.lineTo(0, 0.14);
        ctx.stroke();

        ctx.fillStyle = accent || CRIMSON_L;
        ctx.beginPath();
        ctx.moveTo(0, 0.2);
        ctx.bezierCurveTo(-0.38, -0.16, -0.52, 0.22, 0, 0.62);
        ctx.bezierCurveTo(0.52, 0.22, 0.38, -0.16, 0, 0.2);
        ctx.fill();

        ctx.fillStyle = GOLD_L;
        ctx.beginPath();
        ctx.arc(0, 0.84, 0.15, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      function drawFace(ctx, t, LK) {
        var blink = (t % 4.1) < 0.12;
        var eyeY = HEADY + 0.68;
        var ex = 0.85;

        if (!blink) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.ellipse(-ex, eyeY, 0.6, 0.72, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(ex, eyeY, 0.6, 0.72, 0, 0, Math.PI * 2); ctx.fill();

          ctx.fillStyle = EYE_RING;
          ctx.beginPath(); ctx.arc(-ex + 0.05, eyeY + 0.04, 0.45, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(ex + 0.05, eyeY + 0.04, 0.45, 0, Math.PI * 2); ctx.fill();

          ctx.fillStyle = EYE;
          ctx.beginPath(); ctx.arc(-ex + 0.05, eyeY + 0.05, 0.39, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(ex + 0.05, eyeY + 0.05, 0.39, 0, Math.PI * 2); ctx.fill();

          ctx.fillStyle = EYE_L;
          ctx.beginPath(); ctx.arc(-ex + 0.05, eyeY + 0.15, 0.22, 0.1 * Math.PI, 0.9 * Math.PI); ctx.fill();
          ctx.beginPath(); ctx.arc(ex + 0.05, eyeY + 0.15, 0.22, 0.1 * Math.PI, 0.9 * Math.PI); ctx.fill();

          ctx.fillStyle = '#120c09';
          ctx.beginPath(); ctx.arc(-ex + 0.05, eyeY + 0.05, 0.19, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(ex + 0.05, eyeY + 0.05, 0.19, 0, Math.PI * 2); ctx.fill();

          ctx.strokeStyle = '#3a291e';
          ctx.lineWidth = 0.26;
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(-ex, eyeY, 0.6, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
          ctx.beginPath(); ctx.arc(ex, eyeY, 0.6, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(-ex - 0.1, eyeY - 0.15, 0.14, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(ex - 0.1, eyeY - 0.15, 0.14, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.strokeStyle = HAIR_D;
          ctx.lineWidth = 0.38;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-ex - 0.46, eyeY); ctx.lineTo(-ex + 0.46, eyeY);
          ctx.moveTo(ex - 0.46, eyeY); ctx.lineTo(ex + 0.46, eyeY);
          ctx.stroke();
        }

        ctx.strokeStyle = HAIR_D;
        ctx.lineWidth = 0.34;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-ex - 0.48, eyeY - 0.92); ctx.lineTo(-ex + 0.32, eyeY - 1.02);
        ctx.moveTo(ex - 0.32, eyeY - 1.02); ctx.lineTo(ex + 0.48, eyeY - 0.92);
        ctx.stroke();

        ctx.fillStyle = SKIN_D;
        ctx.beginPath();
        ctx.arc(0.06, HEADY + 1.25, 0.14, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#a83846';
        ctx.lineWidth = 0.3;
        ctx.beginPath();
        ctx.arc(0.06, HEADY + 1.58, 0.4, 0.18 * Math.PI, 0.82 * Math.PI);
        ctx.stroke();

        ctx.fillStyle = BLUSH;
        ctx.beginPath();
        ctx.ellipse(-1.38, HEADY + 1.18, 0.42, 0.24, 0, 0, Math.PI * 2);
        ctx.ellipse(1.38, HEADY + 1.18, 0.42, 0.24, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#c4865a';
        ctx.globalAlpha = 0.52;
        [
          [-1.42, HEADY + 1.26], [-1.22, HEADY + 1.38],
          [1.42, HEADY + 1.26],  [1.22, HEADY + 1.38]
        ].forEach(function (p) {
          ctx.beginPath();
          ctx.arc(p[0], p[1], 0.12, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;

        var acc = (LK && LK.jacket && LK.jacket.s) || CRIMSON_L;
        drawEarring(ctx, -HEADR - 0.14, HEADY + 0.9, t, acc);
        drawEarring(ctx,  HEADR + 0.14, HEADY + 0.9, t + 1.2, acc);
      }

      function drawHeadwear(ctx, t, sp, LK) {
        var H = LK.head || DEF.head;
        var kind = H.kind || 'none';
        if (kind === 'none') return;
        if (kind === 'band') return drawBand(ctx, H, t, sp);
      }

      function drawBandTails(ctx, t, sp, LK) {
        var H = LK.head || DEF.head;
        if ((H.kind || 'none') !== 'band') return;
        var y0 = HEADY - 1.3, sw = Math.sin(t * 4) * 0.18 + sp * 0.22;
        ctx.fillStyle = H.c2;
        ctx.beginPath();
        ctx.moveTo(-HEADR + 0.15, y0 + 0.1);
        ctx.quadraticCurveTo(-HEADR - 0.8, y0 - 0.05 + sw, -HEADR - 1.08, y0 + 0.65 + sw);
        ctx.quadraticCurveTo(-HEADR - 0.5, y0 + 0.7, -HEADR + 0.1, y0 + 0.7);
        ctx.closePath(); ctx.fill();
      }

      function drawBand(ctx, H, t, sp) {
        var y0 = HEADY - 1.3, h = 0.8;
        ctx.save();
        ctx.beginPath(); ctx.arc(0, HEADY + 0.10, HEADR + 0.10, 0, Math.PI * 2); ctx.clip();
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
        ctx.restore();
      }

      function drawHair(ctx, chain, w0, w1, LK) {
        var H = LK.hair;
        var o = ribbonSides(chain, w0, w1);
        var tip = chain[chain.length - 1];
        ctx.save();
        ribbonPath(ctx, o);
        ctx.fillStyle = lg(ctx, 0, chain[0].y, 0, tip.y + 3.0, [
          [0, H.l], [0.45, H.b], [1, H.d]
        ]);
        ctx.fill();
        ctx.clip();
        ctx.strokeStyle = H.l;
        ctx.globalAlpha = 0.26;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        for (var i = 0; i < o.n; i++) {
          var p = o.L[i];
          if (i) ctx.lineTo(p.x + 0.4, p.y + 0.32); else ctx.moveTo(p.x + 0.4, p.y + 0.32);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.restore();
      }

      var root = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : this);
      root.TerezaModel = TerezaModel;
    })();
