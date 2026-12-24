/* JulinkaModel - extracted for game use */
(function () {
      'use strict';

      // ---------- barvy dle popisu ----------
      var SKIN   = '#f5d6b3'; // světlá pleť
      var SKIN_L = '#f7e3cf';
      var SKIN_D = '#e0b896';
      var BLUSH  = 'rgba(226,124,124,.42)';
      var EYE_RING = '#2b6cb0'; // sytější modrý okraj duhovky
      var EYE      = '#4ea8de'; // jasně modrá duhovka
      var EYE_L    = '#90e0ef'; // světle modrý odlesk ve spodní části oka
      var HAIR_L = '#c2a16b';   // světle hnědé / špinavě blond
      var HAIR_B = '#a18254';
      var HAIR_D = '#7d653c';

      // ---------- proporce ----------
      var HEADR = 2.15, HEADY = -11.60, SHO = -8.90, HIP = -5.20, TW = 2.60;
      var NECKY = -9.45;

      var DEF = {
        jacket: { l: '#2b2b2b', b: '#1a1a1a', d: '#111111', s: '#d32f2f', pattern: 'stripes' },
        pants:  { l: '#4a554a', b: '#3a423a', d: '#2d3a2d' },
        shoes:  { l: '#2a2a2a', d: '#1a1a1a' },
        hair:   { l: HAIR_L, b: HAIR_B, d: HAIR_D },
        head:   { kind: 'salad', c1: '#86c232', c2: '#b6e354' }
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

      function JulinkaModel(x, y, w, h) {
        this.x = x || 0;
        this.y = (y == null) ? -10 : y;
        this.w = w || 13;
        this.h = h || 14.0;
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

      JulinkaModel.prototype.draw = function (ctx, time, dt) {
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
          // stín pod nohama
          ctx.fillStyle = 'rgba(0,0,0,.22)';
          ctx.beginPath(); ctx.ellipse(0, 0.55, 4.2, 1.4, 0, 0, 7); ctx.fill();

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
          drawHood(ctx, this._hood, LK);
          drawHair(ctx, this._hair, 1.15, 0.30, LK);
          drawHair(ctx, this._str1, 1.15, 0.35, LK);
          drawHair(ctx, this._str2, 1.15, 0.35, LK);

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

            // zadní končetiny
            drawLeg(ctx, -1.2, -legSwing, tuck, true, LK);
            drawArm(ctx, -1, -armSwing, raise, true, LK);

            // trup — bunda / tričko
            drawTorso(ctx, LK);

            // přední končetiny
            drawLeg(ctx, 1.2, legSwing, tuck, false, LK);
            drawArm(ctx, 1, armSwing, raise, false, LK);

            // krk, hlava, vlasy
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

      function drawHair(ctx, chain, w0, w1, LK) {
        var H = LK.hair;
        var o = ribbonSides(chain, w0, w1);
        ribbonPath(ctx, o);
        ctx.fillStyle = lg(ctx, 0, HEADY - HEADR, 0, HEADY + HEADR + 3.5, [
          [0, H.l], [0.55, H.b], [1, H.d]
        ]);
        ctx.fill();
      }

      function drawTorso(ctx, LK) {
        var J = LK.jacket;
        var h = HIP - SHO + 0.35;

        ctx.fillStyle = 'rgba(40,36,52,.18)';
        rr(ctx, -TW - 0.15, SHO + 0.25, TW * 2 + 0.3, h + 0.2, 2.2);
        ctx.fill();

        ctx.fillStyle = lg(ctx, -TW, 0, TW, 0, [
          [0, J.d], [0.30, J.l], [0.62, J.b], [1, J.d]
        ]);
        rr(ctx, -TW, SHO, TW * 2, h, 2.2);
        ctx.fill();

        ctx.save();
        rr(ctx, -TW, SHO, TW * 2, h, 2.2);
        ctx.clip();
        if (J.pattern === 'stripes') {
          ctx.strokeStyle = J.s;
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = 1.05;
          for (var cx = -TW - h; cx < TW * 2 + h; cx += 2.2) {
            ctx.beginPath();
            ctx.moveTo(cx, SHO + h);
            ctx.lineTo(cx + h * 0.75, SHO);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = lg(ctx, 0, SHO, 0, HIP, [
          [0, 'rgba(255,255,255,.14)'],
          [0.45, 'rgba(255,255,255,0)'],
          [1, 'rgba(60,55,70,.16)']
        ]);
        ctx.fillRect(-TW, SHO, TW * 2, h);
        ctx.strokeStyle = 'rgba(90,84,74,.35)';
        ctx.lineWidth = 0.5;
        ctx.beginPath(); ctx.moveTo(0.1, SHO + 0.6); ctx.lineTo(0.1, HIP + 0.1); ctx.stroke();
        ctx.restore();

        ctx.fillStyle = lg(ctx, -2.6, 0, 2.6, 0, [[0, J.d], [0.45, J.l], [1, J.d]]);
        rr(ctx, -2.65, SHO - 0.75, 5.3, 1.75, 0.9);
        ctx.fill();
        ctx.fillStyle = 'rgba(70,64,80,.10)';
        rr(ctx, -1.5, SHO + 0.45, 3.0, 0.5, 0.25);
        ctx.fill();

        ctx.fillStyle = 'rgba(70,62,66,.35)';
        ctx.fillRect(-TW + 0.2, HIP - 0.9, TW * 2 - 0.4, 0.55);
        ctx.fillStyle = 'rgba(230,224,211,.55)';
        ctx.fillRect(-0.6, HIP - 1.0, 1.2, 0.75);
      }

      function drawLeg(ctx, x, swing, tuck, back, LK) {
        var P = LK.pants, S = LK.shoes;
        ctx.save();
        ctx.translate(x, HIP);
        ctx.rotate(swing);
        if (tuck) ctx.translate(0, -tuck * 0.55);
        if (back) ctx.globalAlpha = 0.88;

        ctx.fillStyle = lg(ctx, 0, 0, 0, 4.2, [[0, P.l], [0.5, P.b], [1, P.d]]);
        rr(ctx, -0.87, -0.2, 1.74, 3.9 - (tuck ? tuck * 0.5 : 0), 0.8);
        ctx.fill();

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

      function drawArm(ctx, side, swing, up, back, LK) {
        var J = LK.jacket;
        ctx.save();
        ctx.translate(side * (TW - 0.55), SHO + 0.75);
        var ang = swing;
        if (up) ang = side * (0.75 + up * 0.35);
        ctx.rotate(ang);
        if (back) ctx.globalAlpha = 0.9;

        ctx.fillStyle = lg(ctx, 0, 0, 0, 3.1, [[0, J.l], [1, J.d]]);
        rr(ctx, -0.72, -0.15, 1.44, 3.05, 0.7);
        ctx.fill();
        ctx.save();
        rr(ctx, -0.72, -0.15, 1.44, 3.05, 0.7);
        ctx.clip();
        if (J.pattern === 'stripes') {
          ctx.strokeStyle = J.s;
          ctx.globalAlpha = 0.70;
          ctx.lineWidth = 0.7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-0.72, 0.5);
          ctx.lineTo(0.72, 0.5);
          ctx.stroke();
        }
        ctx.restore();
        ctx.globalAlpha = back ? 0.8 : 1;

        ctx.fillStyle = SKIN;
        ctx.beginPath(); ctx.arc(0, 3.15, 0.66, 0, 7); ctx.fill();
        ctx.restore();
      }

      function drawHead(ctx, t, sp, LK) {
        var H = LK.hair;
        drawBandTails(ctx, t, sp, LK);

        // krk
        ctx.fillStyle = SKIN_D;
        rr(ctx, -0.72, NECKY, 1.44, 1.5, 0.6);
        ctx.fill();

        // zadní hmota vlasů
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

        drawBangs(ctx, t, sp, LK);
        drawFace(ctx, t);
        drawHeadwear(ctx, t, sp, LK);
      }

      function drawBangs(ctx, t, sp, LK) {
        var H = LK.hair;
        var sway = Math.sin(t * 3.2) * (0.08 + sp * 0.06);
        var topY = HEADY - HEADR - 0.42;

        // kratší ofina s rozestupem uprostřed, aby byly oči a obočí plně vidět
        ctx.fillStyle = lg(ctx, 0, topY, 0, HEADY + 0.4, [
          [0, H.l], [0.55, H.b], [1, H.d]
        ]);
        ctx.beginPath();
        ctx.moveTo(-HEADR - 0.25, HEADY - 0.35);
        ctx.quadraticCurveTo(-HEADR - 0.12, topY, 0, topY);
        ctx.quadraticCurveTo(HEADR + 0.12, topY, HEADR + 0.25, HEADY - 0.35);
        ctx.lineTo(HEADR + 0.05, HEADY - 0.20);
        ctx.quadraticCurveTo(HEADR - 0.55, HEADY + 0.25, HEADR - 1.0, HEADY - 0.85);
        ctx.quadraticCurveTo(0.65 + sway, HEADY + 0.08, 0.15 + sway, HEADY - 0.95);
        ctx.quadraticCurveTo(-0.45 + sway, HEADY + 0.05, -1.05, HEADY - 0.85);
        ctx.quadraticCurveTo(-1.70, HEADY + 0.15, -HEADR - 0.05, HEADY - 0.20);
        ctx.closePath();
        ctx.fill();

        // boční prameny lemující obličej
        ctx.beginPath();
        ctx.moveTo(-HEADR - 0.15, HEADY - 0.5);
        ctx.quadraticCurveTo(-HEADR - 0.72, HEADY + 1.7, -HEADR + 0.25, HEADY + 2.55);
        ctx.quadraticCurveTo(-HEADR + 0.58, HEADY + 1.3, -HEADR + 0.52, HEADY + 0.15);
        ctx.closePath(); ctx.fill();

        ctx.beginPath();
        ctx.moveTo(HEADR + 0.15, HEADY - 0.5);
        ctx.quadraticCurveTo(HEADR + 0.72, HEADY + 1.7, HEADR - 0.25, HEADY + 2.55);
        ctx.quadraticCurveTo(HEADR - 0.58, HEADY + 1.3, HEADR - 0.52, HEADY + 0.15);
        ctx.closePath(); ctx.fill();
      }

      function drawFace(ctx, t) {
        var blink = (t % 4.2) < 0.13;
        var eyeY = HEADY + 0.68;
        var ex = 0.84;

        if (!blink) {
          // větší bělmo pro výraznější pohled
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.ellipse(-ex, eyeY, 0.68, 0.82, 0, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.ellipse(ex, eyeY, 0.68, 0.82, 0, 0, 7); ctx.fill();

          // sytý modrý okraj duhovky
          ctx.fillStyle = EYE_RING;
          ctx.beginPath(); ctx.arc(-ex + 0.06, eyeY + 0.04, 0.52, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.arc(ex + 0.06, eyeY + 0.04, 0.52, 0, 7); ctx.fill();

          // jasně modrá duhovka
          ctx.fillStyle = EYE;
          ctx.beginPath(); ctx.arc(-ex + 0.06, eyeY + 0.06, 0.44, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.arc(ex + 0.06, eyeY + 0.06, 0.44, 0, 7); ctx.fill();

          // světle modrý spodní oblouk duhovky
          ctx.fillStyle = EYE_L;
          ctx.beginPath(); ctx.arc(-ex + 0.06, eyeY + 0.18, 0.28, 0.1 * Math.PI, 0.9 * Math.PI); ctx.fill();
          ctx.beginPath(); ctx.arc(ex + 0.06, eyeY + 0.18, 0.28, 0.1 * Math.PI, 0.9 * Math.PI); ctx.fill();

          // tmavá zornička
          ctx.fillStyle = '#0d1b2a';
          ctx.beginPath(); ctx.arc(-ex + 0.06, eyeY + 0.05, 0.22, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.arc(ex + 0.06, eyeY + 0.05, 0.22, 0, 7); ctx.fill();

          // horní řasy pro zvýraznění očí
          ctx.strokeStyle = '#3b2f2f';
          ctx.lineWidth = 0.26;
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(-ex, eyeY, 0.68, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
          ctx.beginPath(); ctx.arc(ex, eyeY, 0.68, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();

          // hlavní + sekundární odlesk světla
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(-ex - 0.12, eyeY - 0.18, 0.16, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.arc(ex - 0.12, eyeY - 0.18, 0.16, 0, 7); ctx.fill();

          ctx.fillStyle = 'rgba(255,255,255,.85)';
          ctx.beginPath(); ctx.arc(-ex + 0.22, eyeY + 0.20, 0.08, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.arc(ex + 0.22, eyeY + 0.20, 0.08, 0, 7); ctx.fill();
        } else {
          ctx.strokeStyle = HAIR_B; ctx.lineWidth = 0.4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-ex - 0.55, eyeY); ctx.lineTo(-ex + 0.55, eyeY); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(ex - 0.55, eyeY); ctx.lineTo(ex + 0.55, eyeY); ctx.stroke();
        }

        // obočí (nad očima, nezakryté)
        ctx.strokeStyle = HAIR_B;
        ctx.lineWidth = 0.34;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-ex - 0.52, eyeY - 1.02); ctx.lineTo(-ex + 0.35, eyeY - 1.12); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ex - 0.35, eyeY - 1.12); ctx.lineTo(ex + 0.52, eyeY - 1.02); ctx.stroke();

        // nos
        ctx.fillStyle = SKIN_D;
        ctx.beginPath(); ctx.arc(0.08, HEADY + 1.28, 0.15, 0, 7); ctx.fill();

        // ústa
        ctx.strokeStyle = '#a8525a';
        ctx.lineWidth = 0.3;
        ctx.beginPath(); ctx.arc(0.08, HEADY + 1.58, 0.42, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();

        // tváře + jemné pihy
        ctx.fillStyle = BLUSH;
        ctx.beginPath(); ctx.ellipse(-1.48, HEADY + 1.24, 0.44, 0.25, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(1.48, HEADY + 1.24, 0.44, 0.25, 0, 0, 7); ctx.fill();

        ctx.fillStyle = '#c98a5b';
        ctx.globalAlpha = 0.55;
        [
          [-1.55, HEADY + 1.32], [-1.32, HEADY + 1.44],
          [1.55, HEADY + 1.32],  [1.32, HEADY + 1.44]
        ].forEach(function (p) {
          ctx.beginPath(); ctx.arc(p[0], p[1], 0.14, 0, 7); ctx.fill();
        });
        ctx.globalAlpha = 1;
      }

      /* ---------- pokrývky hlavy ---------- */

      function drawHeadwear(ctx, t, sp, LK) {
        var H = LK.head || DEF.head;
        var kind = H.kind || 'band';
        if (kind === 'none') return;
        if (kind === 'band') return drawBand(ctx, H, t, sp);
        if (kind === 'salad') return drawSaladCap(ctx, t, sp);
      }

      function drawBandTails(ctx, t, sp, LK) {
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

        ctx.fillStyle = H.c2;
        ctx.beginPath(); ctx.arc(-HEADR + 0.02, y0 + 0.5, 0.42, 0, 7); ctx.fill();
      }

      function drawCurlyLeaf(ctx, x, y, rx, ry, rot, cDark, cLight, cEdge) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);

        // zvlněný kadeřavý okraj listu salátu (12 laloků kolem obvodu)
        var lobes = 12;
        ctx.beginPath();
        for (var i = 0; i <= lobes * 4; i++) {
          var a = (i / (lobes * 4)) * Math.PI * 2;
          var wave = 1 + 0.20 * Math.sin(a * lobes) + 0.08 * Math.cos(a * (lobes * 2));
          var px = Math.cos(a) * rx * wave;
          var py = Math.sin(a) * ry * wave;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();

        ctx.fillStyle = lg(ctx, 0, ry, 0, -ry, [
          [0, cDark],
          [0.55, cLight],
          [1, cEdge]
        ]);
        ctx.fill();

        // jemný světlejší okraj kadeřavého listu
        ctx.strokeStyle = cEdge;
        ctx.lineWidth = 0.14;
        ctx.stroke();

        // křupavý světlý řapík / žilnatina listu
        ctx.strokeStyle = 'rgba(236, 248, 186, 0.72)';
        ctx.lineWidth = 0.16;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, ry * 0.65);
        ctx.quadraticCurveTo(rx * 0.08, 0, 0, -ry * 0.55);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, ry * 0.15);
        ctx.lineTo(-rx * 0.35, -ry * 0.15);
        ctx.moveTo(0, -ry * 0.05);
        ctx.lineTo(rx * 0.35, -ry * 0.28);
        ctx.stroke();

        ctx.restore();
      }

      function drawSaladCap(ctx, t, sp) {
        // Kadeřavý listový salát posazený vysoko na temeni hlavy (nad obočím i očima)
        var sway = Math.sin(t * 2.6) * (0.08 + sp * 0.05);
        var baseY = HEADY - HEADR + 0.15;

        // 1. Spodní věnec širších tmavších listů obepínajících temeno
        drawCurlyLeaf(ctx, -1.55, baseY - 0.15, 1.05, 0.78, -0.55 + sway * 0.5, '#4f772d', '#70a236', '#a7d149');
        drawCurlyLeaf(ctx,  1.55, baseY - 0.15, 1.05, 0.78,  0.55 + sway * 0.5, '#4f772d', '#70a236', '#a7d149');
        drawCurlyLeaf(ctx, -0.65, baseY - 0.25, 1.12, 0.82, -0.20 + sway * 0.6, '#588128', '#80b918', '#b5e455');
        drawCurlyLeaf(ctx,  0.65, baseY - 0.25, 1.12, 0.82,  0.20 + sway * 0.6, '#588128', '#80b918', '#b5e455');

        // 2. Střední vrstva načechraných listů
        drawCurlyLeaf(ctx, -1.05, baseY - 0.72, 0.98, 0.82, -0.35 + sway, '#6a9923', '#95c623', '#c7f068');
        drawCurlyLeaf(ctx,  1.05, baseY - 0.72, 0.98, 0.82,  0.35 + sway, '#6a9923', '#95c623', '#c7f068');
        drawCurlyLeaf(ctx,  0.00, baseY - 0.62, 1.08, 0.86,  0.05 + sway, '#608c20', '#8ac926', '#bfe860');

        // 3. Vrchní svěží srdíčko salátu (světle žlutozelené kadeřavé listy)
        drawCurlyLeaf(ctx, -0.42, baseY - 1.18, 0.82, 0.74, -0.18 + sway * 1.2, '#7cb518', '#aacc00', '#d8f878');
        drawCurlyLeaf(ctx,  0.45, baseY - 1.14, 0.78, 0.70,  0.22 + sway * 1.2, '#7cb518', '#aacc00', '#d8f878');
        drawCurlyLeaf(ctx,  0.02, baseY - 1.38, 0.68, 0.64,  0.02 + sway * 1.3, '#8ac926', '#bfd200', '#e3fc8d');
      }

      function drawHood(ctx, chain, LK) {
        var J = LK.jacket;
        var o = ribbonSides(chain, 1.45, 0.30);
        ctx.save();
        ribbonPath(ctx, o);
        ctx.fillStyle = lg(ctx, -4, SHO - 2, 2, SHO + 4, [
          [0, J.b], [0.55, J.d], [1, J.d]
        ]);
        ctx.fill();
        ctx.clip();
        if (J.pattern === 'stripes') {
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
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }

      window.JulinkaModel = JulinkaModel;
    })();
