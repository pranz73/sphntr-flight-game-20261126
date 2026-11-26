/* Ridge Runner Rescue — the valley itself.
   One job: build the terrain, rings, outposts, pines and clouds from one
   fixed seed, so the same seed always builds the same valley. */

var RR = window.RR || (window.RR = {});

RR.World = (function () {
  var C = RR.Config;

  // Small deterministic PRNG (mulberry32) — no Math.random anywhere here.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function smoothstep(t) {
    return t * t * (3 - 2 * t);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Value noise over control points every 500 m, smoothed between them.
  function buildHeightField(rand) {
    var step = 500;
    var count = Math.ceil(C.WORLD_LENGTH / step) + 2;
    var points = [];
    for (var i = 0; i < count; i++) {
      points.push(70 + rand() * 260);
    }
    return function (x) {
      var fx = clamp(x, 0, C.WORLD_LENGTH) / step;
      var i = Math.floor(fx);
      var t = smoothstep(fx - i);
      var a = points[i];
      var b = points[Math.min(i + 1, points.length - 1)];
      var ridge = 60 * Math.sin(x / 1700 + 1.3) + 30 * Math.sin(x / 640 + 0.4);
      return a + (b - a) * t + ridge;
    };
  }

  // The runway shelf: terrain blends flat to runway altitude near the strip.
  function flattenForRunway(rawHeight) {
    var x0 = C.RUNWAY.x0 - 250;
    var x1 = C.RUNWAY.x1 + 250;
    return function (x) {
      var h = rawHeight(x);
      var blend = 0;
      if (x > x0 && x < x1) {
        var edge = Math.min(x - x0, x1 - x) / 250;
        blend = smoothstep(clamp(edge, 0, 1));
      }
      return h + (C.RUNWAY.alt - h) * blend;
    };
  }

  function buildWorld() {
    var rand = mulberry32(C.SEED);
    var terrainHeight = flattenForRunway(buildHeightField(rand));

    function groundHeight(x, z) {
      var h = terrainHeight(x);
      var over = (Math.abs(z) - 150) / 110;
      if (over > 0) h += over * over * 160;
      return h;
    }

    // Rings resolve their altitude from the ground below them.
    var rings = C.RINGS.map(function (r) {
      return {
        x: r.x,
        z: r.z,
        r: r.r,
        y: terrainHeight(r.x) + r.agl,
        passed: false
      };
    });

    var outposts = C.OUTPOSTS.map(function (o) {
      return { x: o.x, z: o.z, name: o.name, done: false };
    });

    // Pine forest: seeded positions across the valley floor.
    var pines = [];
    for (var i = 0; i < 240; i++) {
      var px = rand() * C.WORLD_LENGTH;
      var pz = (rand() * 2 - 1) * 240;
      pines.push({
        x: px,
        z: pz,
        size: 14 + rand() * 22,
        shade: 0.75 + rand() * 0.25
      });
    }
    pines.sort(function (a, b) { return a.x - b.x; });

    // Clouds drift with the camera only, never with wall-clock time.
    var clouds = [];
    for (var j = 0; j < 26; j++) {
      clouds.push({
        seedX: rand() * 1600,
        y: 520 + rand() * 220,
        scale: 0.7 + rand() * 0.9,
        puffs: 3 + Math.floor(rand() * 3)
      });
    }

    // River: the stretches where the valley floor runs low and flat.
    var riverSpans = [];
    var spanStart = -1;
    for (var x = 0; x <= C.WORLD_LENGTH; x += 100) {
      var low = terrainHeight(x) < 135;
      if (low && spanStart < 0) spanStart = x;
      if (!low && spanStart >= 0) {
        if (x - spanStart > 400) riverSpans.push({ x0: spanStart, x1: x });
        spanStart = -1;
      }
    }
    if (spanStart >= 0) riverSpans.push({ x0: spanStart, x1: C.WORLD_LENGTH });

    return {
      terrainHeight: terrainHeight,
      groundHeight: groundHeight,
      rings: rings,
      outposts: outposts,
      pines: pines,
      clouds: clouds,
      riverSpans: riverSpans
    };
  }

  return {
    buildWorld: buildWorld,
    clamp: clamp
  };
})();
