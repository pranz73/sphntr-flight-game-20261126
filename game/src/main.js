/* Ridge Runner Rescue — game loop, missions, scoring, sound.
   One job: wire input, physics, world and rendering into a playable game. */

var RR = window.RR || (window.RR = {});

RR.Audio = (function () {
  var ctx = null;
  var master = null;
  var engineOsc = null;
  var engineGain = null;

  function ensure() {
    if (ctx) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.12;
      master.connect(ctx.destination);
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 52;
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      return true;
    } catch (e) {
      return false;
    }
  }

  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
  }

  function setEngine(throttle, flying) {
    if (!ctx || !engineOsc) return;
    try {
      engineOsc.frequency.value = 48 + throttle * 46;
      engineGain.gain.value = flying ? 0.045 + throttle * 0.05 : 0;
    } catch (e) { /* sound is garnish, never a crash */ }
  }

  function tone(freq, when, dur) {
    if (!ctx) return;
    try {
      var o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.5, ctx.currentTime + when);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + dur);
      o.connect(g);
      g.connect(master);
      o.start(ctx.currentTime + when);
      o.stop(ctx.currentTime + when + dur);
    } catch (e) { /* sound is garnish, never a crash */ }
  }

  function noiseBurst(dur, freq) {
    if (!ctx) return;
    try {
      var len = Math.floor(ctx.sampleRate * dur);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ctx.createBufferSource();
      src.buffer = buf;
      var f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = freq;
      var g = ctx.createGain();
      g.gain.value = 0.7;
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start();
    } catch (e) { /* sound is garnish, never a crash */ }
  }

  return {
    unlock: unlock,
    setEngine: setEngine,
    chime: function () { tone(880, 0, 0.18); tone(1318, 0.09, 0.25); },
    thud: function () { noiseBurst(0.18, 320); },
    crashSound: function () { noiseBurst(0.7, 900); tone(70, 0, 0.5); },
    click: function () { tone(660, 0, 0.07); }
  };
})();

RR.Main = (function () {
  var C = RR.Config;
  var input = RR.Input;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var world = RR.World.buildWorld();
  var plane = RR.Physics.createPlane();

  var state = {
    ctx: ctx,
    world: world,
    plane: plane,
    mode: 'title',
    mission: 'rings',
    objective: 'Ring course — thread the glowing rings',
    score: 0,
    nextRing: 0,
    ringsPassed: 0,
    delivered: 0,
    cratesLeft: 3,
    crates: [],
    timer: 0,
    beaconReached: false,
    messages: [],
    time: 0,
    frozen: false,
    crashReason: '',
    resultLines: []
  };

  function say(text) {
    state.messages.push({ text: text, life: 2.4 });
    if (state.messages.length > 3) state.messages.shift();
  }

  function startMission(id) {
    world = RR.World.buildWorld();
    plane = RR.Physics.createPlane();
    state.world = world;
    state.plane = plane;
    state.mission = id;
    state.mode = 'flying';
    state.score = 0;
    state.nextRing = 0;
    state.ringsPassed = 0;
    state.delivered = 0;
    state.cratesLeft = 3;
    state.crates = [];
    state.beaconReached = false;
    state.messages = [];
    state.timer = id === 'landing' ? C.LANDING_TIME_LIMIT : 0;
    state.objective = C.MISSIONS[id].name + ' — ' + C.MISSIONS[id].blurb;
    say(C.MISSIONS[id].name + ' — good flying, pilot.');
    RR.Audio.click();
  }

  function backToTitle() {
    world = RR.World.buildWorld();
    plane = RR.Physics.createPlane();
    state.world = world;
    state.plane = plane;
    state.mode = 'title';
    state.mission = 'rings';
    state.objective = 'Ring course — thread the glowing rings';
    state.score = 0;
    state.crates = [];
    state.messages = [];
    state.timer = 0;
    state.beaconReached = false;
  }

  function finishMission() {
    var fuelBonus = Math.round(plane.fuel * 2);
    var timeBonus = state.mission === 'landing' ? Math.round(state.timer * 2) : 0;
    var total = state.score + fuelBonus + timeBonus;
    state.resultLines = [
      C.MISSIONS[state.mission].name + ' — flown clean.',
      'Flying score  ' + state.score,
      'Fuel bonus  +' + fuelBonus + (timeBonus ? '    Time bonus  +' + timeBonus : ''),
      'Total  ' + total
    ];
    state.score = total;
    state.mode = 'complete';
    RR.Audio.chime();
  }

  function update(dt) {
    // A staged screenshot never moves: no physics, no input, no clock.
    if (state.frozen) return;

    var click = input.consumeClick();

    if (state.mode === 'title') {
      if (input.pressed('Digit1')) startMission('rings');
      else if (input.pressed('Digit2')) startMission('supply');
      else if (input.pressed('Digit3')) startMission('landing');
      else if (input.pressed('Enter')) startMission('rings');
      if (click) {
        var cards = RR.Render.menuRects(state);
        for (var i = 0; i < cards.length; i++) {
          var c = cards[i];
          if (click.x >= c.x && click.x <= c.x + c.w && click.y >= c.y && click.y <= c.y + c.h) {
            startMission(c.id);
            break;
          }
        }
      }
      return;
    }

    if (state.mode === 'paused') {
      if (input.pressed('KeyP') || input.pressed('Escape')) state.mode = 'flying';
      if (input.pressed('KeyM')) backToTitle();
      return;
    }

    if (state.mode === 'crashed' || state.mode === 'complete') {
      if (input.pressed('KeyR')) startMission(state.mission);
      if (input.pressed('KeyM')) backToTitle();
      return;
    }

    // Flying, or rolling on the strip after a landing.
    if (input.pressed('KeyP') || input.pressed('Escape')) {
      state.mode = 'paused';
      return;
    }
    if (input.pressed('KeyM')) {
      backToTitle();
      return;
    }
    if (input.pressed('KeyR')) {
      startMission(state.mission);
      return;
    }
    if (input.pressed('KeyT') && plane.landed) {
      plane.throttle = 0.8;
      say('Rolling — pull up gently.');
    }
    if (input.pressed('KeyF') && !plane.landed && state.cratesLeft > 0) {
      state.crates.push(RR.Physics.dropCrate(plane));
      state.cratesLeft--;
      say('Crate away!');
      RR.Audio.thud();
    }

    var events = RR.Physics.updatePlane(plane, input, world, dt);
    var crateEvents = RR.Physics.updateCrates(state.crates, world, dt);

    if (events.ringPassed >= 0) {
      state.score += 100;
      state.ringsPassed++;
      state.nextRing = state.ringsPassed;
      say('Ring ' + (events.ringPassed + 1) + '!  +100');
      RR.Audio.chime();
      if (state.mission === 'rings' && state.ringsPassed >= world.rings.length) {
        finishMission();
        return;
      }
    }
    if (events.ringMissed >= 0) {
      say('Missed ring ' + (events.ringMissed + 1) + ' — circle back.');
    }
    if (events.beacon) {
      state.beaconReached = true;
      say('Beacon Ridge passed — bring her home.');
      RR.Audio.chime();
    }
    if (crateEvents.delivered >= 0) {
      state.score += 150;
      state.delivered++;
      say(world.outposts[crateEvents.delivered].name + ' supplied!  +150');
      RR.Audio.chime();
      if (state.mission === 'supply' && state.delivered >= 3) {
        finishMission();
        return;
      }
    } else if (crateEvents.missed) {
      say('Crate missed the outpost.');
    }
    if (events.landed) {
      plane.fuel = C.FUEL_MAX;
      plane.damage = 0;
      plane.speed = 0;
      plane.throttle = 0;
      RR.Audio.thud();
      if (state.mission === 'landing' && state.beaconReached) {
        say('Down safe on the strip!');
        finishMission();
        return;
      }
      state.mode = 'landed';
      say('Landed — tank full, airframe patched.');
    }
    if (events.crashed) {
      state.crashReason = plane.damage >= C.DAMAGE_MAX && plane.y <= world.groundHeight(plane.x, plane.z)
        ? 'The valley keeps what it catches.'
        : 'Came down too hard.';
      state.mode = 'crashed';
      RR.Audio.crashSound();
      RR.Audio.setEngine(0, false);
      return;
    }

    // The timed landing's clock only runs while airborne.
    if (state.mission === 'landing' && state.mode === 'flying' && !plane.landed) {
      state.timer -= dt;
      if (state.timer <= 0) {
        state.timer = 0;
        state.crashReason = 'Out of time — the strip went dark before you landed.';
        state.mode = 'crashed';
        RR.Audio.crashSound();
        return;
      }
    }

    // A liftoff after a refuel stop returns to flying.
    if (state.mode === 'landed' && !plane.landed) {
      state.mode = 'flying';
    }

    // Toasts fade.
    for (var i = state.messages.length - 1; i >= 0; i--) {
      state.messages[i].life -= dt;
      if (state.messages[i].life <= 0) state.messages.splice(i, 1);
    }

    RR.Audio.setEngine(plane.throttle, !plane.landed && !plane.crashed);
  }

  function frame(now) {
    var dt = 0;
    if (!state.frozen) {
      dt = Math.min((now - (frame.last || now)) / 1000, 0.05);
      state.time += dt;
    }
    frame.last = now;
    update(dt);
    RR.Render.draw(state);
    input.endFrame();
    if (!window.__rrReady) window.__rrReady = true;
    requestAnimationFrame(frame);
  }

  RR.Input.attach(canvas);

  // A ?shot= parameter parks the game for a screenshot; otherwise title.
  var shot = RR.Shots.param();
  if (shot !== null && shot !== '') {
    RR.Shots.stage(state, shot);
  }
  document.title = 'Ridge Runner Rescue — a bush-plane rescue game';
  requestAnimationFrame(frame);

  return { state: state, startMission: startMission };
})();
