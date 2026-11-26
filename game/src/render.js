/* Ridge Runner Rescue — canvas drawing.
   One job: sky, terrain, plane, rings, instruments and menus on one canvas. */

var RR = window.RR || (window.RR = {});

RR.Render = (function () {
  var C = RR.Config;
  var W = 1280;
  var H = 720;
  var PLANE_SX = 486;
  var HORIZON_Y = 396;
  var V_SCALE = 1.35;
  var PX_M = W / 2600;
  var clamp = RR.World.clamp;

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  // World point -> screen point. The plane sits fixed; the valley scrolls.
  function project(state, x, alt, z) {
    var camAlt = state.plane.y - 55;
    return {
      x: PLANE_SX + (x - state.plane.x) * PX_M + (z || 0) * 0.4,
      y: HORIZON_Y - (alt - camAlt) * V_SCALE
    };
  }

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = C.COLORS.hudPanel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 210, 122, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawSky(ctx, state) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, C.COLORS.skyTop);
    g.addColorStop(0.55, C.COLORS.skyMid);
    g.addColorStop(1, C.COLORS.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Sun, fixed in the sky so the valley keeps one light.
    ctx.fillStyle = C.COLORS.sun;
    ctx.beginPath();
    ctx.arc(1050, 92, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 243, 196, 0.35)';
    ctx.beginPath();
    ctx.arc(1050, 92, 52, 0, Math.PI * 2);
    ctx.fill();

    // Clouds ride on the camera, never on the clock.
    var camX = state.plane.x;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    for (var i = 0; i < state.world.clouds.length; i++) {
      var cl = state.world.clouds[i];
      var cx = mod(cl.seedX - camX * 0.12, 1600) - 160;
      var cy = 92 + (cl.y - 520) * 0.25;
      for (var p = 0; p < cl.puffs; p++) {
        ctx.beginPath();
        ctx.ellipse(cx + p * 34 * cl.scale, cy + (p % 2) * 7, 30 * cl.scale, 15 * cl.scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function ridgeLine(ctx, state, parallax, baseY, amp, color, seedA, seedB) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (var sx = 0; sx <= W; sx += 16) {
      var wx = state.plane.x * parallax + (sx - PLANE_SX) / PX_M;
      var h = 300 + amp * Math.sin(wx / 900 + seedA) + amp * 0.45 * Math.sin(wx / 311 + seedB);
      ctx.lineTo(sx, baseY - h * 0.32);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawTerrain(ctx, state) {
    var world = state.world;
    var camX = state.plane.x;
    var x0 = Math.floor(camX - 1100);
    var x1 = camX + 2400;

    // Valley floor.
    ctx.beginPath();
    ctx.moveTo(-20, H + 20);
    for (var x = x0; x <= x1; x += 25) {
      var p = project(state, x, world.terrainHeight(x), 0);
      ctx.lineTo(p.x, p.y);
    }
    ctx.lineTo(W + 20, H + 20);
    ctx.closePath();
    var g = ctx.createLinearGradient(0, HORIZON_Y - 220, 0, H);
    g.addColorStop(0, C.COLORS.groundHigh);
    g.addColorStop(0.45, C.COLORS.ground);
    g.addColorStop(1, '#3d5a33');
    ctx.fillStyle = g;
    ctx.fill();

    // Snow line where the ridge runs high.
    ctx.strokeStyle = C.COLORS.snow;
    ctx.lineWidth = 5;
    ctx.beginPath();
    var penDown = false;
    for (var sx = x0; sx <= x1; sx += 25) {
      var h = world.terrainHeight(sx);
      var q = project(state, sx, h, 0);
      if (h > 300) {
        if (!penDown) { ctx.moveTo(q.x, q.y); penDown = true; }
        else ctx.lineTo(q.x, q.y);
      } else if (penDown) {
        ctx.stroke();
        ctx.beginPath();
        penDown = false;
      }
    }
    if (penDown) ctx.stroke();

    // River ribbons where the floor runs low.
    ctx.fillStyle = C.COLORS.river;
    for (var i = 0; i < world.riverSpans.length; i++) {
      var span = world.riverSpans[i];
      ctx.beginPath();
      var started = false;
      for (var rx = span.x0; rx <= span.x1; rx += 25) {
        var rp = project(state, rx, world.terrainHeight(rx) + 1.5, 0);
        if (!started) { ctx.moveTo(rp.x, rp.y); started = true; }
        else ctx.lineTo(rp.x, rp.y);
      }
      for (var rx2 = span.x1; rx2 >= span.x0; rx2 -= 25) {
        var rp2 = project(state, rx2, world.terrainHeight(rx2) - 3, 0);
        ctx.lineTo(rp2.x, rp2.y);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawPines(ctx, state) {
    var world = state.world;
    for (var i = 0; i < world.pines.length; i++) {
      var t = world.pines[i];
      if (t.x < state.plane.x - 1100 || t.x > state.plane.x + 2400) continue;
      var ground = world.groundHeight(t.x, t.z);
      var p = project(state, t.x, ground, t.z);
      var s = t.size * (1 - Math.abs(t.z) / 500) * 0.9;
      if (s < 4 || p.y > H + 30) continue;
      var shade = Math.floor(46 * t.shade);
      ctx.fillStyle = 'rgb(30, ' + (70 + shade) + ', 40)';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - s * 1.7);
      ctx.lineTo(p.x - s * 0.55, p.y);
      ctx.lineTo(p.x + s * 0.55, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = C.COLORS.pineSnow;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - s * 1.7);
      ctx.lineTo(p.x - s * 0.2, p.y - s * 1.15);
      ctx.lineTo(p.x + s * 0.2, p.y - s * 1.15);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5a3d24';
      ctx.fillRect(p.x - 1.5, p.y - 2, 3, 5);
    }
  }

  function drawRunway(ctx, state) {
    var R = C.RUNWAY;
    var a = project(state, R.x0, R.alt, 0);
    var b = project(state, R.x1, R.alt, 0);
    ctx.fillStyle = C.COLORS.runway;
    ctx.fillRect(a.x, a.y - 4, b.x - a.x, 10);
    ctx.fillStyle = C.COLORS.runwayLine;
    var dashCount = 8;
    for (var i = 0; i < dashCount; i++) {
      var dx = a.x + ((b.x - a.x) * (i + 0.5)) / dashCount;
      ctx.fillRect(dx - 9, a.y - 1, 18, 3);
    }
    // Windsock at the strip's near end, leaning with the valley wind.
    var w = project(state, R.x0 + 40, R.alt, 55);
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w.x, w.y);
    ctx.lineTo(w.x, w.y - 34);
    ctx.stroke();
    ctx.fillStyle = C.COLORS.windsock;
    ctx.beginPath();
    ctx.moveTo(w.x, w.y - 34);
    ctx.lineTo(w.x + 26, w.y - 28);
    ctx.lineTo(w.x, w.y - 22);
    ctx.closePath();
    ctx.fill();
    var label = project(state, (R.x0 + R.x1) / 2, R.alt, 0);
    if (label.y < 640) {
      ctx.fillStyle = C.COLORS.hudText;
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RIDGE STRIP', label.x, label.y + 26);
    }
  }

  function drawOutposts(ctx, state) {
    for (var i = 0; i < state.world.outposts.length; i++) {
      var o = state.world.outposts[i];
      var ground = state.world.groundHeight(o.x, o.z);
      var p = project(state, o.x, ground, o.z);
      if (p.x < -80 || p.x > W + 80) continue;
      // Cabin.
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(p.x - 22, p.y - 26, 44, 26);
      ctx.fillStyle = '#8a5a35';
      ctx.beginPath();
      ctx.moveTo(p.x - 26, p.y - 26);
      ctx.lineTo(p.x, p.y - 40);
      ctx.lineTo(p.x + 26, p.y - 26);
      ctx.closePath();
      ctx.fill();
      // Red-cross supply tent.
      ctx.fillStyle = o.done ? '#7dff9a' : '#e8e4da';
      ctx.fillRect(p.x + 30, p.y - 18, 24, 18);
      ctx.fillStyle = o.done ? '#1d7a3a' : '#c0392b';
      ctx.fillRect(p.x + 39, p.y - 15, 6, 12);
      ctx.fillRect(p.x + 36, p.y - 12, 12, 6);
      // Chimney smoke, frozen in place when staging a screenshot.
      var drift = state.frozen ? 0 : Math.sin(state.time * 1.4 + i) * 3;
      ctx.fillStyle = 'rgba(230, 230, 230, 0.7)';
      ctx.beginPath();
      ctx.arc(p.x - 14 + drift, p.y - 48, 5, 0, Math.PI * 2);
      ctx.arc(p.x - 12 + drift * 2, p.y - 58, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.COLORS.hudText;
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(o.name + (o.done ? '  ✓' : ''), p.x, p.y - 66);
    }
  }

  function drawRings(ctx, state) {
    for (var i = 0; i < state.world.rings.length; i++) {
      var ring = state.world.rings[i];
      var p = project(state, ring.x, ring.y, ring.z);
      if (p.x < -120 || p.x > W + 120) continue;
      var isNext = state.mission === 'rings' && i === state.nextRing;
      var rad = ring.r * V_SCALE;
      var glow = ring.passed ? C.COLORS.ringDone : (isNext ? C.COLORS.ring : 'rgba(255, 217, 74, 0.45)');
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(0.62, 1);
      if (isNext) {
        ctx.strokeStyle = 'rgba(255, 217, 74, 0.25)';
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.arc(0, 0, rad + 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = glow;
      ctx.lineWidth = isNext ? 6 : 4;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = glow;
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), 0, 0);
      ctx.restore();
      ctx.textBaseline = 'alphabetic';
    }
  }

  function drawCrates(ctx, state) {
    for (var i = 0; i < state.crates.length; i++) {
      var c = state.crates[i];
      var p = project(state, c.x, c.y, c.z);
      if (p.x < -40 || p.x > W + 40) continue;
      if (!c.landed) {
        // Parachute canopy above the falling crate.
        ctx.fillStyle = '#e8543f';
        ctx.beginPath();
        ctx.arc(p.x, p.y - 22, 13, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#5a3d24';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x - 12, p.y - 22);
        ctx.lineTo(p.x, p.y - 6);
        ctx.lineTo(p.x + 12, p.y - 22);
        ctx.stroke();
      }
      ctx.fillStyle = '#a4713d';
      ctx.fillRect(p.x - 7, p.y - 6, 14, 12);
      ctx.strokeStyle = '#5a3d24';
      ctx.strokeRect(p.x - 7, p.y - 6, 14, 12);
    }
  }

  function drawPlane(ctx, state) {
    var plane = state.plane;
    var p = project(state, plane.x, plane.y, plane.z);
    var ground = state.world.groundHeight(plane.x, plane.z);

    // Soft shadow on the ground when flying low.
    var agl = plane.y - ground;
    if (agl < 90 && !plane.landed) {
      var sp = project(state, plane.x, ground, plane.z);
      ctx.fillStyle = 'rgba(0, 0, 0, ' + (0.25 * (1 - agl / 90)).toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y + 2, 42, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-plane.pitch * Math.PI / 180);
    if (plane.crashed) ctx.rotate(0.5);

    // Propeller: a blurred disc and two blades turning with speed.
    var prop = state.frozen ? 0.6 : plane.propAngle;
    ctx.fillStyle = 'rgba(40, 40, 40, 0.25)';
    ctx.beginPath();
    ctx.ellipse(46, 0, 5, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b2f36';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(46, -24 * Math.cos(prop));
    ctx.lineTo(46, 24 * Math.cos(prop));
    ctx.stroke();

    // Fuselage, nose to the right.
    ctx.fillStyle = C.COLORS.planeRed;
    ctx.beginPath();
    ctx.ellipse(0, 0, 44, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.COLORS.planeWhite;
    ctx.fillRect(-34, -9, 52, 5);

    // Cabin windows, lit from inside.
    ctx.fillStyle = '#bfe3f2';
    ctx.fillRect(2, -8, 12, 7);
    ctx.fillRect(16, -8, 10, 7);

    // High wing and tail.
    ctx.fillStyle = C.COLORS.planeWhite;
    ctx.fillRect(-14, -22, 40, 6);
    ctx.fillStyle = C.COLORS.planeRed;
    ctx.beginPath();
    ctx.moveTo(-44, -2);
    ctx.lineTo(-44, -20);
    ctx.lineTo(-30, -8);
    ctx.closePath();
    ctx.fill();

    // Tundra gear when it is down.
    if (plane.gearDown) {
      ctx.fillStyle = '#22252a';
      ctx.beginPath();
      ctx.arc(-16, 14, 6, 0, Math.PI * 2);
      ctx.arc(18, 14, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#22252a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, 8);
      ctx.lineTo(-16, 12);
      ctx.moveTo(18, 8);
      ctx.lineTo(18, 12);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDial(ctx, x, y, r, label, valueText, frac) {
    ctx.fillStyle = 'rgba(6, 18, 30, 0.8)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.COLORS.hudAmber;
    ctx.lineWidth = 2;
    ctx.stroke();
    for (var i = 0; i <= 10; i++) {
      var a = -Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4));
      ctx.lineTo(x + Math.cos(a) * (r - 10), y + Math.sin(a) * (r - 10));
      ctx.stroke();
    }
    var na = -Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = C.COLORS.hudGreen;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(na) * (r - 13), y + Math.sin(na) * (r - 13));
    ctx.stroke();
    ctx.fillStyle = C.COLORS.hudAmber;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y + r - 12);
    ctx.fillStyle = 'rgba(6, 18, 30, 0.8)';
    ctx.fillRect(x - 32, y + r + 3, 64, 19);
    ctx.fillStyle = C.COLORS.hudText;
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(valueText, x, y + r + 16);
  }

  function drawHud(ctx, state) {
    var plane = state.plane;
    var speedKmh = Math.round(plane.speed * 3.6);
    var heading = Math.round(mod(plane.heading, 360));

    // Instruments, lit: altimeter and airspeed dials.
    drawDial(ctx, 62, 66, 44, 'ALT m', String(Math.round(plane.y)), clamp(plane.y / 600, 0, 1));
    drawDial(ctx, 168, 66, 44, 'SPD km/h', String(speedKmh), clamp(plane.speed / C.MAX_SPEED, 0, 1));

    // Compass strip with heading.
    panel(ctx, 440, 18, 400, 52);
    ctx.fillStyle = C.COLORS.hudAmber;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HDG ' + heading + '°', 640, 38);
    var points = [['N', 0], ['E', 90], ['S', 180], ['W', 270]];
    ctx.fillStyle = C.COLORS.hudText;
    ctx.font = '13px sans-serif';
    for (var i = 0; i < points.length; i++) {
      var deg = points[i][1];
      var off = mod(deg - heading + 540, 360) - 180;
      if (Math.abs(off) > 130) continue;
      var cx = 640 + off * 1.35;
      ctx.fillText(points[i][0], cx, 60);
    }
    ctx.fillStyle = C.COLORS.hudRed;
    ctx.fillRect(638, 44, 4, 18);

    // Fuel, damage and score.
    panel(ctx, 1064, 18, 196, 96);
    ctx.fillStyle = C.COLORS.hudAmber;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('FUEL', 1076, 38);
    ctx.fillStyle = plane.fuel < 20 ? C.COLORS.hudRed : C.COLORS.hudGreen;
    ctx.fillRect(1076, 44, 172 * clamp(plane.fuel / C.FUEL_MAX, 0, 1), 10);
    ctx.strokeStyle = C.COLORS.hudText;
    ctx.strokeRect(1076, 44, 172, 10);
    ctx.fillStyle = C.COLORS.hudAmber;
    ctx.fillText('DMG', 1076, 74);
    ctx.fillStyle = plane.damage > 60 ? C.COLORS.hudRed : C.COLORS.hudGreen;
    ctx.fillRect(1076, 80, 172 * clamp(plane.damage / C.DAMAGE_MAX, 0, 1), 10);
    ctx.strokeStyle = C.COLORS.hudText;
    ctx.strokeRect(1076, 80, 172, 10);
    ctx.fillStyle = C.COLORS.hudText;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('SCORE ' + state.score, 1076, 106);

    // Mission line: what the pilot owes the valley. The title screen
    // carries its own words, so the HUD line stays off it.
    if (state.mode !== 'title') {
      panel(ctx, 420, 86, 440, 46);
      ctx.fillStyle = C.COLORS.hudText;
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.objective, 640, 100);
      if (state.mission === 'rings') {
        ctx.fillStyle = C.COLORS.hudAmber;
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText('Rings ' + state.ringsPassed + ' / ' + state.world.rings.length, 640, 122);
      }
      if (state.mission === 'supply') {
        ctx.fillStyle = C.COLORS.hudAmber;
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText('Delivered ' + state.delivered + ' / 3   Crates left ' + state.cratesLeft, 640, 122);
      }
      if (state.mission === 'landing' && state.timer > 0) {
        ctx.fillStyle = state.timer < 30 ? C.COLORS.hudRed : C.COLORS.hudAmber;
        ctx.font = 'bold 15px sans-serif';
        var mins = Math.floor(state.timer / 60);
        var secs = Math.floor(state.timer % 60);
        ctx.fillText('Land in ' + mins + ':' + (secs < 10 ? '0' : '') + secs +
          (state.beaconReached ? '  ·  Beacon passed' : '  ·  Pass Beacon Ridge'), 640, 122);
      }
    }

    // Warnings that answer at every speed.
    if (!plane.landed && plane.speed < C.STALL_SPEED && !plane.crashed) {
      var blink = state.frozen ? true : Math.floor(state.time * 3) % 2 === 0;
      if (blink) {
        ctx.fillStyle = C.COLORS.hudRed;
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText('STALL — NOSE DOWN, ADD THROTTLE', 640, 170);
      }
    }
    if (plane.fuel < 20 && plane.fuel > 0) {
      ctx.fillStyle = C.COLORS.hudRed;
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('LOW FUEL', 640, 196);
    }

    // Toasts: short-lived news from the flight.
    ctx.font = 'bold 20px sans-serif';
    for (var m = 0; m < state.messages.length; m++) {
      var msg = state.messages[m];
      var alpha = clamp(msg.life / 1.2, 0, 1);
      ctx.fillStyle = 'rgba(234, 246, 255, ' + alpha.toFixed(2) + ')';
      ctx.fillText(msg.text, 640, 240 + m * 28);
    }

    // Controls hint along the bottom.
    ctx.fillStyle = 'rgba(234, 246, 255, 0.85)';
    ctx.font = '13px sans-serif';
    ctx.fillText('↑↓/W S pitch · ←→/A D bank · Shift/Ctrl throttle · Space airbrake · F drop crate · R reset · P pause', 640, 700);
  }

  function drawTitle(ctx, state) {
    ctx.fillStyle = 'rgba(6, 20, 34, 0.45)';
    ctx.fillRect(0, 0, W, 240);
    ctx.fillStyle = C.COLORS.hudText;
    ctx.textAlign = 'center';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText('RIDGE RUNNER RESCUE', 640, 92);
    ctx.fillStyle = C.COLORS.hudAmber;
    ctx.font = '20px sans-serif';
    ctx.fillText('A bush-plane rescue run over the valley — rings, supply drops, one strip home.', 640, 126);

    var cards = menuRects(state);
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      var m = C.MISSIONS[card.id];
      panel(ctx, card.x, card.y, card.w, card.h);
      ctx.fillStyle = C.COLORS.hudAmber;
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText((i + 1) + '. ' + m.name, 640, card.y + 32);
      ctx.fillStyle = C.COLORS.hudText;
      ctx.font = '16px sans-serif';
      ctx.fillText(m.blurb, 640, card.y + 60);
    }
    ctx.fillStyle = C.COLORS.hudText;
    ctx.font = '15px sans-serif';
    ctx.fillText('Click a mission, or press 1, 2 or 3 — then fly with the arrow keys.', 640, 660);
  }

  function menuRects(state) {
    var ids = ['rings', 'supply', 'landing'];
    var out = [];
    for (var i = 0; i < ids.length; i++) {
      out.push({ id: ids[i], x: 410, y: 300 + i * 100, w: 460, h: 84 });
    }
    return out;
  }

  function drawOverlay(ctx, title, lines, hint) {
    ctx.fillStyle = 'rgba(6, 20, 34, 0.62)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = C.COLORS.hudText;
    ctx.textAlign = 'center';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(title, 640, 280);
    ctx.font = '19px sans-serif';
    for (var i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], 640, 330 + i * 30);
    }
    ctx.fillStyle = C.COLORS.hudAmber;
    ctx.font = '16px sans-serif';
    ctx.fillText(hint, 640, 330 + lines.length * 30 + 26);
  }

  function draw(state) {
    var ctx = state.ctx;
    drawSky(ctx, state);
    ridgeLine(ctx, state, 0.3, HORIZON_Y - 40, 90, C.COLORS.farRidge, 2.1, 0.7);
    ridgeLine(ctx, state, 0.55, HORIZON_Y + 10, 70, C.COLORS.nearRidge, 0.9, 2.6);
    drawTerrain(ctx, state);
    drawPines(ctx, state);
    drawRunway(ctx, state);
    drawOutposts(ctx, state);
    drawRings(ctx, state);
    drawCrates(ctx, state);
    drawPlane(ctx, state);
    drawHud(ctx, state);

    if (state.mode === 'title') drawTitle(ctx, state);
    if (state.mode === 'paused') {
      drawOverlay(ctx, 'PAUSED', ['The valley waits. The fuel does not.'], 'P resume · M menu');
    }
    if (state.mode === 'crashed') {
      drawOverlay(ctx, 'CRASHED', [state.crashReason, 'Score ' + state.score], 'R fly again · M menu');
    }
    if (state.mode === 'complete') {
      drawOverlay(ctx, 'MISSION COMPLETE', state.resultLines, 'R fly again · M menu');
    }
    if (state.mode === 'landed') {
      ctx.fillStyle = C.COLORS.hudText;
      ctx.textAlign = 'center';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('Landed — tank full, airframe patched. Press T to take off again.', 640, 300);
    }
  }

  return {
    draw: draw,
    menuRects: menuRects,
    WIDTH: W,
    HEIGHT: H
  };
})();
