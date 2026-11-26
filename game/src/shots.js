/* Ridge Runner Rescue — screenshot staging.
   One job: a ?shot= URL parameter that parks the game in one fixed,
   readable state per screenshot. Nothing here moves with the clock. */

var RR = window.RR || (window.RR = {});

RR.Shots = (function () {
  var C = RR.Config;

  function stage(state, raw) {
    var shot = String(raw || '1').toLowerCase();
    var plane = state.plane;
    state.frozen = true;

    if (shot === '2' || shot === 'play') {
      // Mid-flight, closing on the third ring with the HUD lit.
      var ring = state.world.rings[2];
      state.mode = 'flying';
      state.mission = 'rings';
      state.objective = 'Ring course — thread the glowing rings';
      state.world.rings[0].passed = true;
      state.world.rings[1].passed = true;
      state.ringsPassed = 2;
      state.nextRing = 2;
      state.score = 200;
      plane.x = ring.x - 140;
      plane.y = ring.y;
      plane.z = ring.z;
      plane.speed = 58;
      plane.throttle = 0.72;
      plane.pitch = 3;
      plane.bank = 6;
      plane.fuel = 78;
      plane.damage = 4;
      plane.gearDown = false;
      plane.landed = false;
      plane.propAngle = 0.6;
      state.messages = [{ text: 'Ring 2!  +100', life: 2.2 }];
      return;
    }

    if (shot === '3' || shot === 'end') {
      // Final approach: gear down, strip ahead, clock still running.
      state.mode = 'flying';
      state.mission = 'landing';
      state.objective = 'Timed landing — pass Beacon Ridge, then land';
      state.beaconReached = true;
      state.timer = 62;
      state.score = 150;
      plane.x = C.RUNWAY.x0 - 50;
      plane.y = C.RUNWAY.alt + 80;
      plane.z = 0;
      plane.speed = 38;
      plane.throttle = 0.35;
      plane.pitch = -4;
      plane.bank = 0;
      plane.fuel = 41;
      plane.damage = 0;
      plane.gearDown = true;
      plane.landed = false;
      plane.propAngle = 0.6;
      state.messages = [{ text: 'Beacon passed — bring her home', life: 2.2 }];
      return;
    }

    // Shot 1 (and the default): title screen over the valley, plane on the strip.
    state.mode = 'title';
    state.mission = 'rings';
    state.objective = 'Ring course — thread the glowing rings';
    plane.x = C.RUNWAY.x0 + 150;
    plane.y = C.RUNWAY.alt;
    plane.z = 0;
    plane.speed = 0;
    plane.throttle = 0;
    plane.pitch = 0;
    plane.bank = 0;
    plane.fuel = C.FUEL_MAX;
    plane.damage = 0;
    plane.gearDown = true;
    plane.landed = true;
    plane.propAngle = 0.6;
  }

  function param() {
    var q = new URLSearchParams(window.location.search);
    return q.get('shot');
  }

  return {
    stage: stage,
    param: param
  };
})();
