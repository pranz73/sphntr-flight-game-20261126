/* Ridge Runner Rescue — the flight model.
   One job: lift, drag, throttle, turns, landing and crash detection. */

var RR = window.RR || (window.RR = {});

RR.Physics = (function () {
  var C = RR.Config;
  var clamp = RR.World.clamp;

  function createPlane() {
    return {
      x: C.RUNWAY.x0 + 150,
      y: C.RUNWAY.alt,
      z: 0,
      speed: 0,
      pitch: 0,
      bank: 0,
      heading: 90,
      throttle: 0,
      fuel: C.FUEL_MAX,
      damage: 0,
      gearDown: true,
      landed: true,
      crashed: false,
      vy: 0,
      vz: 0,
      propAngle: 0
    };
  }

  // Advance the plane one step. Returns the events this step produced.
  function updatePlane(plane, input, world, dt) {
    var events = {
      ringPassed: -1,
      ringMissed: -1,
      landed: false,
      crashed: false,
      beacon: false
    };
    if (plane.crashed) return events;

    var prevX = plane.x;

    // Throttle: Shift up, Ctrl down. Dead engine burns nothing.
    var engineOn = plane.fuel > 0;
    if (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) {
      plane.throttle = clamp(plane.throttle + C.THROTTLE_RATE * dt, 0, 1);
    }
    if (input.isDown('ControlLeft') || input.isDown('ControlRight')) {
      plane.throttle = clamp(plane.throttle - C.THROTTLE_RATE * dt, 0, 1);
    }
    if (!engineOn) plane.throttle = 0;

    // Pitch: Up/W climbs, Down/S descends. Bank: Left/Right slides across.
    var pitchTarget = 0;
    if (input.isDown('ArrowUp') || input.isDown('KeyW')) pitchTarget = C.PITCH_MAX;
    if (input.isDown('ArrowDown') || input.isDown('KeyS')) pitchTarget = -C.PITCH_MAX;
    var pitchRate = C.PITCH_RATE * dt;
    plane.pitch += clamp(pitchTarget - plane.pitch, -pitchRate, pitchRate);

    var bankTarget = 0;
    if (input.isDown('ArrowLeft') || input.isDown('KeyA')) bankTarget = -C.BANK_MAX;
    if (input.isDown('ArrowRight') || input.isDown('KeyD')) bankTarget = C.BANK_MAX;
    var bankRate = C.BANK_RATE * dt;
    plane.bank += clamp(bankTarget - plane.bank, -bankRate, bankRate);

    // Speed chases the throttle; the airbrake sheds it fast.
    var targetSpeed = C.MIN_SPEED + (C.MAX_SPEED - C.MIN_SPEED) * plane.throttle;
    var accel = plane.speed < targetSpeed ? 9 : 5;
    plane.speed += clamp(targetSpeed - plane.speed, -accel * dt, accel * dt);
    if (input.isDown('Space')) {
      plane.speed = Math.max(C.MIN_SPEED, plane.speed - C.AIRBRAKE_DRAG * dt);
    }

    // Lift and sink: slow flight sinks, a stalled wing sinks hard.
    var pitchRad = plane.pitch * Math.PI / 180;
    var climb = plane.speed * Math.sin(pitchRad);
    var sink = 0;
    if (plane.speed < C.STALL_SPEED) {
      sink = (C.STALL_SPEED - plane.speed) * 0.55;
    }
    plane.vy = climb - sink;

    // Lateral slide follows the bank; heading follows the slide.
    var vzTarget = (plane.bank / C.BANK_MAX) * C.LATERAL_MAX;
    plane.vz += clamp(vzTarget - plane.vz, -30 * dt, 30 * dt);
    plane.z = clamp(plane.z + plane.vz * dt, -C.VALLEY_HALF_WIDTH, C.VALLEY_HALF_WIDTH);
    var forward = Math.max(plane.speed * Math.cos(pitchRad), 0.1);
    plane.heading = 90 + Math.atan2(plane.vz, forward) * 180 / Math.PI;

    // Fuel: the engine drinks in proportion to throttle.
    if (engineOn && plane.throttle > 0) {
      plane.fuel = Math.max(
        0,
        plane.fuel - (C.FUEL_BURN_BASE + C.FUEL_BURN_THROTTLE * plane.throttle) * dt
      );
    }

    plane.propAngle += (2 + plane.speed * 1.6) * dt;

    var ground = world.groundHeight(plane.x, plane.z);

    if (plane.landed) {
      // Rolling on the strip: throttle builds speed, pitch lifts her off.
      plane.x += plane.speed * dt;
      plane.y = ground;
      plane.vy = 0;
      if (plane.speed > C.TAKEOFF_SPEED && plane.pitch > 2) {
        plane.landed = false;
      }
    } else {
      plane.x += forward * dt;
      plane.y += plane.vy * dt;

      // Rings: crossing a ring's x-line scores or misses on the y/z gap.
      for (var i = 0; i < world.rings.length; i++) {
        var ring = world.rings[i];
        if (!ring.passed && prevX < ring.x && plane.x >= ring.x) {
          var dy = plane.y - ring.y;
          var dz = plane.z - ring.z;
          var gap = Math.sqrt(dy * dy + dz * dz);
          if (gap <= ring.r) {
            ring.passed = true;
            events.ringPassed = i;
          } else {
            events.ringMissed = i;
          }
        }
      }

      // Beacon for the timed landing: fly past Beacon Ridge.
      if (prevX < C.BEACON_X && plane.x >= C.BEACON_X) events.beacon = true;

      // Ground contact: runway landing, rough touchdown, or crash.
      if (plane.y <= ground) {
        var onRunway = plane.x >= C.RUNWAY.x0 && plane.x <= C.RUNWAY.x1 &&
          Math.abs(plane.z - C.RUNWAY.z) < 60;
        if (onRunway && plane.gearDown && plane.vy >= -C.HARD_LANDING_SINK &&
            plane.speed <= C.LANDING_MAX_SPEED) {
          plane.y = ground;
          plane.vy = 0;
          plane.pitch = 0;
          plane.landed = true;
          events.landed = true;
        } else if (plane.vy < -C.CRASH_SINK || plane.speed > 55) {
          plane.y = ground;
          plane.crashed = true;
          plane.damage = C.DAMAGE_MAX;
          events.crashed = true;
        } else {
          plane.y = ground + 1;
          plane.vy = Math.abs(plane.vy) * 0.3;
          plane.damage = Math.min(C.DAMAGE_MAX, plane.damage + 12);
          if (plane.damage >= C.DAMAGE_MAX) {
            plane.crashed = true;
            events.crashed = true;
          }
        }
      }
    }

    // World edge: the valley ends, turn the flight around gently.
    if (plane.x > C.WORLD_LENGTH - 100) {
      plane.x = C.WORLD_LENGTH - 100;
      plane.speed = Math.min(plane.speed, 30);
    }
    if (plane.x < 0) plane.x = 0;

    return events;
  }

  function dropCrate(plane) {
    return {
      x: plane.x,
      y: plane.y - 4,
      z: plane.z,
      vx: plane.speed,
      vy: -2,
      landed: false,
      delivered: false
    };
  }

  // Falling crates: parachute drag, then a landing verdict per outpost.
  function updateCrates(crates, world, dt) {
    var events = { delivered: -1, missed: false };
    for (var i = 0; i < crates.length; i++) {
      var c = crates[i];
      if (c.landed) continue;
      c.vy = Math.max(c.vy - 22 * dt, -14);
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vx *= (1 - 0.4 * dt);
      var ground = world.groundHeight(c.x, c.z);
      if (c.y <= ground) {
        c.y = ground;
        c.landed = true;
        for (var j = 0; j < world.outposts.length; j++) {
          var o = world.outposts[j];
          if (!o.done && Math.abs(c.x - o.x) < 70 && Math.abs(c.z - o.z) < 70) {
            o.done = true;
            c.delivered = true;
            events.delivered = j;
          }
        }
        if (!c.delivered) events.missed = true;
      }
    }
    return events;
  }

  return {
    createPlane: createPlane,
    updatePlane: updatePlane,
    dropCrate: dropCrate,
    updateCrates: updateCrates
  };
})();
