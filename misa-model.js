/* MisaModel - adult woman NPC for Level 4.
 * Interface compatible with other level 4 models:
 *   new MisaModel(x, y, w, h)
 *   M.x, M.y, M.w, M.h, M.facing (1|-1), M.anim ('idle'|'run'|'jump'|'fall')
 *   M.vx, M.vy, M.on, M.moving, M.speed, M.frame
 *   M.look - optional look
 *   M.draw(ctx, time, dt)
 *
 * Local coords, feet at y = 0, facing right by default.
 */

(function () {
  'use strict';

  var SKIN    = '#f3d6bf';
  var SKIN_L  = '#f8e4d4';
  var SKIN_D  = '#dcb08f';
  var BLUSH   = 'rgba(214,120,120,.28)';
  var FRECKLE = 'rgba(170,110,90,.35)';
  var EYE     = '#4a372f';
  var EYE_L   = '#7a5a4a';
  var HAIR    = '#8a5a3a';
  var HAIR_D  = '#5f3a24';
  var HAIR_L  = '#b07a57';
  var DRESS   = '#1f1f23';
  var DRESS_D = '#141417';
  var DRESS_L = '#34343a';
  var ACCENT  = '#d8b36a';

  var HEADR = 2.25;
  var HEADY = -12.9;
  var NECKY = -10.65;
  var SHO   = -9.75;
  var HIP   = -5.6;
  var TW    = 2.35;

  var DEF = {
    dress: { l: DRESS_L, b: DRESS, d: DRESS_D },
    hair:  { l: HAIR_L, b: HAIR, d: HAIR_D },
    shoes: { l: '#3a2a24', d: '#1f1714' },
    skin:  { l: SKIN_L, b: SKIN, d: SKIN_D }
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
      dress: merge(DEF.dress, l.dress),
      hair:  merge(DEF.hair, l.hair),
      shoes: merge(DEF.shoes, l.shoes),
      skin:  merge(DEF.skin, l.skin)
    };
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); }
    else {
      r = Math.min(r, w/2, h/2);
      ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
      ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
    }
  }
  function lg(ctx, x0,y0,x1,y1, stops){ var g=ctx.createLinearGradient(x0,y0,x1,y1), i; for(i=0;i<stops.length;i++) g.addColorStop(stops[i][0],stops[i][1]); return g; }

  function MisaModel(x,y,w,h){
    this.x = x||0;
    this.y = (y==null)?-10:y;
    this.w = w||13;
    this.h = h||18.5; // adult woman, taller than kids
    this.facing = 1;
    this.anim = 'idle';
    this.vx = 0; this.vy = 0; this.on = 0;
    this.moving = false; this.speed = 0; this.frame = 0;
    this.look = null;
    this._bob = 0; this._runBlend = 0;
  }

  MisaModel.prototype.draw = function(ctx, time, dt){
    var t = time || 0;
    var anim = this.anim || 'idle';
    var air = anim === 'jump' || anim === 'fall';
    var running = anim === 'run' || (!air && this.moving);
    var phase = this.frame || 0;
    this._runBlend += ((running?1:0) - this._runBlend) * 0.2;
    var rb = this._runBlend;
    var bob = Math.sin(t*2.2)*0.08 + Math.sin(phase*0.8)*0.06*rb;
    var sway = Math.sin(phase*0.8)*0.18*rb;
    var L = resolveLook(this.look);

    ctx.save();
    ctx.translate(0, bob);

    // legs
    var legSwing = Math.sin(phase*0.9)*1.2*rb;
    function leg(x, swing, back){
      ctx.save(); ctx.translate(x, HIP); ctx.rotate(swing*0.06);
      ctx.fillStyle = SKIN_D; rr(ctx,-0.55,0,1.1,3.3,0.45); ctx.fill();
      // shoe
      ctx.fillStyle = back?L.shoes.d:L.shoes.l; rr(ctx,-0.85,2.9,1.9,0.85,0.35); ctx.fill();
      ctx.restore();
    }
    leg(-0.85, legSwing, true);
    leg(0.85, -legSwing, false);

    // dress / body (black loose dress with V neck)
    ctx.save();
    ctx.translate(sway*0.2, 0);
    // skirt
    ctx.fillStyle = lg(ctx,-3,SHO,3,0,[[0,L.dress.l],[1,L.dress.b]]);
    rr(ctx,-3.2,SHO+2.2,6.4,7.6,1.4); ctx.fill();
    // slight waist gather
    ctx.strokeStyle='rgba(255,255,255,.08)'; ctx.lineWidth=0.4;
    for(var i=-2;i<=2;i++){ ctx.beginPath(); ctx.moveTo(i*0.7, SHO+3.2); ctx.lineTo(i*0.75, SHO+5.2); ctx.stroke(); }
    // bodice
    ctx.fillStyle = lg(ctx,-2.2,SHO,2.2,HIP+1,[[0,L.dress.l],[1,L.dress.d]]);
    rr(ctx,-2.4,SHO,4.8,4.8,1.0); ctx.fill();
    // V neck
    ctx.fillStyle = SKIN;
    ctx.beginPath(); ctx.moveTo(-0.9,SHO+0.2); ctx.lineTo(0,SHO+2.6); ctx.lineTo(0.9,SHO+0.2); ctx.closePath(); ctx.fill();
    // neckline edge
    ctx.strokeStyle='rgba(255,255,255,.18)'; ctx.lineWidth=0.35;
    ctx.beginPath(); ctx.moveTo(-1.1,SHO+0.2); ctx.lineTo(0,SHO+2.8); ctx.lineTo(1.1,SHO+0.2); ctx.stroke();

    // arms (short/ruffled sleeves)
    function arm(side){
      var s = side; // -1 left, 1 right
      var swing = Math.sin(phase*0.9 + (s>0?Math.PI:0))*1.0*rb;
      var hold = (!running && !air && s>0) ? -0.35 : 0; // right hand can hold spray bottle
      ctx.save(); ctx.translate(s*2.2, SHO+0.8); ctx.rotate(swing*0.08 + hold);
      // sleeve
      ctx.fillStyle = L.dress.b; rr(ctx,-0.85, -0.2, 1.7, 1.8, 0.7); ctx.fill();
      // ruffle
      ctx.strokeStyle='rgba(255,255,255,.16)'; ctx.lineWidth=0.35;
      ctx.beginPath(); ctx.moveTo(-0.8,1.45); ctx.quadraticCurveTo(0,1.9,0.8,1.45); ctx.stroke();
      // forearm
      ctx.fillStyle = SKIN; rr(ctx,-0.55,1.2,1.1,2.4,0.45); ctx.fill();
      // hand
      ctx.fillStyle = SKIN_L; ctx.beginPath(); ctx.arc(0,3.8,0.55,0,Math.PI*2); ctx.fill();

      // optional small spray bottle in right hand when idle
      if(s>0 && !running && !air){
        ctx.save(); ctx.translate(0.45,4.2); ctx.rotate(0.2);
        ctx.fillStyle='#3a3f46'; rr(ctx,-0.35,-1.8,0.7,2.2,0.18); ctx.fill();
        ctx.fillStyle='#dfe7ef'; ctx.fillRect(-0.32,-1.6,0.64,0.7);
        ctx.fillStyle='#8fb0c8'; ctx.fillRect(0.1,-2.2,0.35,0.5);
        ctx.fillStyle='#2a2d33'; ctx.fillRect(-0.15,-2.4,0.28,0.25);
        ctx.restore();
      }
      ctx.restore();
    }
    arm(-1); arm(1);
    ctx.restore();

    // neck
    ctx.fillStyle = SKIN; rr(ctx,-0.55,NECKY,1.1,1.6,0.35); ctx.fill();

    // head
    ctx.save();
    ctx.translate(0, HEADY);
    // hair back bun
    ctx.fillStyle = L.hair.d;
    ctx.beginPath(); ctx.ellipse(-1.9,0.2,1.15,1.25,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = L.hair.b;
    ctx.beginPath(); ctx.ellipse(-1.85,0.1,0.9,1.0,0,0,Math.PI*2); ctx.fill();

    // face
    ctx.fillStyle = lg(ctx,-2.2,-2.4,2.2,2.8,[[0,L.skin.l],[1,L.skin.b]]);
    ctx.beginPath(); ctx.arc(0,0,HEADR,0,Math.PI*2); ctx.fill();

    // hair top/front (smoothed)
    ctx.fillStyle = L.hair.b;
    ctx.beginPath();
    ctx.moveTo(-2.3,-0.2);
    ctx.quadraticCurveTo(-2.1,-2.4,0,-2.7);
    ctx.quadraticCurveTo(2.1,-2.4,2.2,-0.3);
    ctx.quadraticCurveTo(1.7,-1.5,0,-1.7);
    ctx.quadraticCurveTo(-1.5,-1.5,-2.1,-0.1);
    ctx.closePath(); ctx.fill();
    // side strands
    ctx.strokeStyle = L.hair.d; ctx.lineWidth=0.35;
    ctx.beginPath(); ctx.moveTo(-1.8,-0.6); ctx.quadraticCurveTo(-1.5,-1.8,-0.2,-2.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1.8,-0.5); ctx.quadraticCurveTo(1.4,-1.8,0.2,-2.2); ctx.stroke();

    // earring (small golden/metal)
    ctx.strokeStyle=ACCENT; ctx.lineWidth=0.35;
    ctx.beginPath(); ctx.arc(2.05,0.55,0.32,0.2,Math.PI*1.2); ctx.stroke();
    ctx.fillStyle='#f3d98a'; ctx.beginPath(); ctx.arc(1.95,0.82,0.18,0,Math.PI*2); ctx.fill();

    // blush / freckles
    ctx.fillStyle = BLUSH;
    ctx.beginPath(); ctx.ellipse(-1.05,0.55,0.55,0.32,0,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(1.05,0.55,0.55,0.32,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = FRECKLE;
    [[-1.2,0.55],[-0.95,0.72],[-0.75,0.5],[1.0,0.5],[1.2,0.68],[0.8,0.72]].forEach(function(p){ ctx.fillRect(p[0],p[1],0.12,0.12); });

    // eyes
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(-0.75,-0.05,0.42,0.34,0,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.75,-0.05,0.42,0.34,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = EYE;
    ctx.beginPath(); ctx.arc(-0.65,0,0.2,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(0.85,0,0.2,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(-0.72,-0.1,0.1,0.1); ctx.fillRect(0.78,-0.1,0.1,0.1);

    // eyebrows
    ctx.strokeStyle = '#6a4a35'; ctx.lineWidth=0.28;
    ctx.beginPath(); ctx.moveTo(-1.2,-0.65); ctx.quadraticCurveTo(-0.75,-0.85,-0.3,-0.68); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.3,-0.68); ctx.quadraticCurveTo(0.75,-0.85,1.2,-0.65); ctx.stroke();

    // nose
    ctx.strokeStyle='rgba(120,80,60,.35)'; ctx.lineWidth=0.22;
    ctx.beginPath(); ctx.moveTo(0.05,-0.2); ctx.quadraticCurveTo(0.2,0.35,-0.05,0.45); ctx.stroke();

    // friendly smile
    ctx.strokeStyle='#8a4a4a'; ctx.lineWidth=0.3;
    ctx.beginPath(); ctx.quadraticCurveTo(0,1.05,0.85,0.75); ctx.quadraticCurveTo(0,0.9,-0.85,0.75); ctx.stroke();
    ctx.strokeStyle='#b06a6a'; ctx.lineWidth=0.24;
    ctx.beginPath(); ctx.arc(0,0.78,0.45,0.1,Math.PI-0.1); ctx.stroke();

    ctx.restore(); // head
    ctx.restore(); // bob
  };

  window.MisaModel = MisaModel;
})();