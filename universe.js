/* UNIVERSE — the living scene (Three.js / WebGL2).

   Four independent kinds of motion, each with its own clock:
     1. camera      drift, breathing dolly, pointer parallax, drag/zoom, focus flights
     2. planets     Keplerian ellipses + axial spin (time eases down while one is hovered)
     3. background  churning nebula, three star depths, linked circles turning in 4D
     4. light       sun surface, corona, pulse, runs of light along threads, dust

   Everything is tuned from the CONFIG block below. */
(() => {
  const TAU = Math.PI * 2;

  const CONFIG = {
    fov: 42,
    introLength: 8.6,          // seconds
    drift: 1,                  // 0 = locked camera, 1 = default, 2 = restless
    bloom: 0.62,
    circles: 1,                // brightness of the linked circles at rest
    sunRadius: 1.75,
    // a: orbit size, e: eccentricity, inc: tilt°, node: tilt direction°, period: seconds, phase: 0–1
    planets: [
      { a: 5.2,  e: .07, inc: 7,   node: 20,  period: 46,  phase: .93, r: .66, spin: .16, tilt: .1,
        type: 0, css: '#ffd778', glow: [1, .60, .16],   A: [.30, .085, .012], B: [.86, .42, .07],  C: [1, .80, .36] },
      { a: 7.7,  e: .12, inc: -9,  node: 75,  period: 83,  phase: .44, r: .78, spin: .09, tilt: .3,
        type: 1, css: '#ff9f7d', glow: [1, .30, .13],   A: [.14, .035, .022], B: [.56, .17, .085], C: [.96, .58, .40] },
      { a: 10.3, e: .06, inc: 5,   node: 200, period: 131, phase: .12, r: .88, spin: .11, tilt: .4,
        type: 2, css: '#73eafa', glow: [.16, .72, 1],   A: [.008, .10, .21],  B: [.05, .38, .43],  C: [.62, .95, .92] },
      { a: 13.1, e: .10, inc: -6,  node: 130, period: 189, phase: .66, r: .94, spin: .06, tilt: .2,
        type: 3, css: '#bba8ff', glow: [.50, .30, 1],   A: [.035, .022, .085], B: [.15, .095, .32], C: [.40, .31, .66] },
      { a: 15.9, e: .08, inc: 8,   node: 310, period: 262, phase: .36, r: 1.08, spin: .08, tilt: .45,
        type: 4, css: '#ff9fc0', glow: [1, .28, .52],   A: [.29, .055, .12],  B: [.80, .27, .38],  C: [1, .77, .76], ring: true },
      // A moon that carries an article: it circles planet `moonOf` (0 = first). List moons after all planets.
      // r and orbit are relative to that planet's radius; period in seconds.
      { moonOf: 1, r: .24, orbit: 2.35, period: 36, css: '#d3dcea' }
    ]
  };

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
  const span = (t, a, b) => smooth((t - a) / (b - a));
  const mix = (a, b, u) => a + (b - a) * u;

  // Repeatable randomness: the universe is the same one on every visit.
  function rng(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function noiseTexture() {
    const N = 64, CELLS = 4, STEP = N / CELLS, data = new Uint8Array(N * N * N * 4), rand = rng(7);
    for (let c = 0; c < 4; c++) {
      const g = new Float32Array(CELLS ** 3 * 3);
      for (let i = 0; i < CELLS ** 3; i++) {
        const z = rand() * 2 - 1, a = rand() * TAU, r = Math.sqrt(1 - z * z);
        g[i * 3] = r * Math.cos(a); g[i * 3 + 1] = r * Math.sin(a); g[i * 3 + 2] = z;
      }
      const f = t => t * t * t * (t * (t * 6 - 15) + 10);
      const dot = (x, y, z, dx, dy, dz) => {
        const i = ((x % CELLS) + (y % CELLS) * CELLS + (z % CELLS) * CELLS * CELLS) * 3;
        return g[i] * dx + g[i + 1] * dy + g[i + 2] * dz;
      };
      let o = c;
      for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) {
        const X = x / STEP, Y = y / STEP, Z = z / STEP, i = X | 0, j = Y | 0, k = Z | 0;
        const u = X - i, v = Y - j, w = Z - k, U = f(u), V = f(v), W = f(w);
        const a = mix(mix(dot(i, j, k, u, v, w), dot(i + 1, j, k, u - 1, v, w), U),
                      mix(dot(i, j + 1, k, u, v - 1, w), dot(i + 1, j + 1, k, u - 1, v - 1, w), U), V);
        const b = mix(mix(dot(i, j, k + 1, u, v, w - 1), dot(i + 1, j, k + 1, u - 1, v, w - 1), U),
                      mix(dot(i, j + 1, k + 1, u, v - 1, w - 1), dot(i + 1, j + 1, k + 1, u - 1, v - 1, w - 1), U), V);
        data[o] = clamp(mix(a, b, W) * .72 + .5) * 255;
      }
    }
    const t = new THREE.Data3DTexture(data, N, N, N);
    t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true;
    return t;
  }

  window.createUniverse = function createUniverse({ canvas, count, reducedMotion, onFrame, onIntroEnd }) {
    const S = window.UNIVERSE_SHADERS;
    const slots = CONFIG.planets.slice(0, count), planetsCfg = slots.filter(c => !(c.moonOf >= 0));

    let renderer = null;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
      renderer.autoClear = false;
    } catch (err) { console.warn('UNIVERSE: WebGL unavailable, using the simple view.', err); }

    /* ---------------- shared state ---------------- */
    const camera = new THREE.PerspectiveCamera(CONFIG.fov, 1, .1, 2400);
    const scene = new THREE.Scene();
    const system = new THREE.Group(); scene.add(system);
    const u = { // uniforms shared by many materials
      uTime: { value: 0 }, uPx: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) },
      uFocus: { value: 30 }, uWidth: { value: 1 }, uPulse: { value: 1 }, uNoise: { value: null },
      uT4: { value: 0 }, uSpread: { value: 1 }, uScale: { value: 6 }
    };
    const amt = { sky: { value: 1 }, stars: { value: 1 }, dust: { value: 1 }, belt: { value: 1 }, fibre: { value: 0 }, bead: { value: 0 }, edge: { value: 0 }, node: { value: 0 }, sun: { value: 1 }, corona: { value: 1 } };

    let W = 1, H = 1, portrait = 0, orbitScale = 1, sizeScale = 1;
    let simTime = 40, orbitTime = 0, orbitRate = 1;
    let fit = 1.05; // slow automatic dolly that keeps every planet in frame
    let introT = reducedMotion ? CONFIG.introLength : 0, introDone = reducedMotion, skipping = false;
    let sunNear = false, sunGlow = 0; // the sun brightens a little while the creator's card is open
    let hover = -1, focus = -1, hold = 0, holding = false;
    const hoverAmt = slots.map(() => 0);
    const user = { yaw: 0, pitch: 0, zoom: 1, tYaw: 0, tPitch: 0, tZoom: 1, mx: 0, my: 0, tmx: 0, tmy: 0 };

    const shader = (o) => new THREE.ShaderMaterial(o);
    const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };

    /* ---------------- orbits (pure maths, needed even without WebGL) ---------------- */
    const planets = planetsCfg.map(cfg => {
      const inc = cfg.inc * Math.PI / 180, node = cfg.node * Math.PI / 180;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(node), 0, Math.sin(node)), inc);
      return {
        cfg, P: new THREE.Vector3(1, 0, 0).applyQuaternion(q), Q: new THREE.Vector3(0, 0, 1).applyQuaternion(q),
        E: 0, pos: new THREE.Vector3(), group: new THREE.Group(), appear: { value: 1 }, hover: { value: 0 },
        head: { value: 0 }, draw: { value: 1 }, gap: { value: 0 }, line: { value: 1 }, ax: { value: 1 }, bx: { value: 1 }
      };
    });
    let moonTime = 0;
    const moons = slots.filter(c => c.moonOf >= 0 && planets[c.moonOf]).map(cfg => ({
      cfg, host: planets[cfg.moonOf], hostIndex: cfg.moonOf, size: cfg.r * planets[cfg.moonOf].cfg.r, pos: new THREE.Vector3(), local: new THREE.Vector3(), hover: { value: 0 }
    }));
    const bodies = [...planets, ...moons]; // one per article, in article order
    const radius = b => (b.host ? b.size : b.cfg.r) * sizeScale;
    function placeMoons() {
      moons.forEach(m => {
        const w = TAU * moonTime / m.cfg.period, R = m.host.cfg.r * sizeScale * m.cfg.orbit;
        m.local.set(Math.cos(w) * R, Math.sin(w) * R * .28, Math.sin(w) * R); m.pos.copy(m.host.pos).add(m.local); m.angle = w;
      });
    }
    function placePlanets() {
      planets.forEach(p => {
        const c = p.cfg, M = TAU * (c.phase + orbitTime / c.period);
        let E = M; // Kepler's equation: planets really do hurry near the sun
        for (let i = 0; i < 4; i++) E -= (E - c.e * Math.sin(E) - M) / (1 - c.e * Math.cos(E));
        const a = c.a * orbitScale, b = a * Math.sqrt(1 - c.e * c.e);
        p.E = E; p.head.value = E % TAU; p.ax.value = a; p.bx.value = b; p.gap.value = c.r * sizeScale / a;
        p.pos.copy(p.P).multiplyScalar((Math.cos(E) - c.e) * a).addScaledVector(p.Q, Math.sin(E) * b);
        p.group.position.copy(p.pos);
      });
    }

    /* ---------------- scene construction ---------------- */
    let post = null; const spinners = [];
    if (renderer) build();

    function strip(n) { // unit ribbon: x = 0..1 along, y = ±1 across
      const v = [], ix = [];
      for (let i = 0; i <= n; i++) { v.push(i / n, -1, 0, i / n, 1, 0); if (i < n) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
      return { v: new THREE.Float32BufferAttribute(v, 3), ix };
    }
    function instanced(n, attrs, cnt) {
      const s = strip(n), g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', s.v); g.setIndex(s.ix);
      for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(attrs[k][0]), attrs[k][1]));
      g.instanceCount = cnt; return g;
    }
    function add(mesh, order, parent = system) { mesh.frustumCulled = false; mesh.renderOrder = order; parent.add(mesh); return mesh; }

    function build() {
      u.uNoise.value = noiseTexture();
      const rand = rng(2026), gauss = () => (rand() + rand() + rand() + rand() - 2) / 1.15;
      const quad = new THREE.PlaneGeometry(2, 2);

      /* sky */
      const nebula = shader({ vertexShader: S.fullscreenV, fragmentShader: S.nebulaF, depthTest: false, depthWrite: false,
        uniforms: { ...u, uR: { value: new THREE.Vector3() }, uU: { value: new THREE.Vector3() }, uF: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() }, uTan: { value: new THREE.Vector2() } } });
      const skyTex = { value: null };
      add(new THREE.Mesh(quad, shader({ vertexShader: S.fullscreenV, fragmentShader: S.skyF, depthTest: false, depthWrite: false, uniforms: { uTex: skyTex, uAmt: amt.sky } })), -100, scene);

      /* stars: near / middle / far shells, plus the dense galactic band */
      const band = new THREE.Vector3(.62, .70, -.30).normalize(), t1 = new THREE.Vector3(1, 0, 0).cross(band).normalize(), t2 = band.clone().cross(t1);
      const tints = [[.62, .76, 1], [.82, .90, 1], [1, .97, .92], [1, .80, .56], [1, .60, .38]];
      const pos = [], col = [], par = [], d = new THREE.Vector3();
      const star = (r, size, bright, inBand) => {
        if (inBand) { const a = rand() * TAU; d.copy(t1).multiplyScalar(Math.cos(a)).addScaledVector(t2, Math.sin(a)).addScaledVector(band, gauss() * .20).normalize(); }
        else { const z = rand() * 2 - 1, a = rand() * TAU, q = Math.sqrt(1 - z * z); d.set(q * Math.cos(a), z, q * Math.sin(a)); }
        const c = tints[Math.min(4, (inBand ? 1 : 0) + (rand() * rand() * 5 | 0))];
        pos.push(d.x * r, d.y * r, d.z * r); col.push(c[0] * bright, c[1] * bright, c[2] * bright);
        par.push(size, rand() * TAU, .3 + rand() * 1.6);
      };
      for (let i = 0; i < 9000; i++) star(900 + rand() * 500, .55 + rand() * .5, .28 + 1.3 * rand() ** 3, true);
      for (let i = 0; i < 6000; i++) star(700 + rand() * 600, .6 + rand() * .6, .40 + 1.9 * rand() ** 4, false);
      for (let i = 0; i < 1500; i++) star(170 + rand() * 260, .8 + rand() * .8, .7 + 2.8 * rand() ** 4, false);
      for (let i = 0; i < 420; i++) star(62 + rand() * 80, 1.0 + rand() * 1.0, 1.0 + 5 * rand() ** 5, false);
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3)); sg.setAttribute('aP', new THREE.Float32BufferAttribute(par, 3));
      add(new THREE.Points(sg, shader({ ...additive, vertexShader: S.starsV, fragmentShader: S.starsF, uniforms: { ...u, uAmt: amt.stars } })), -50, scene);

      /* dust */
      const dp = [], da = []; for (let i = 0; i < 900; i++) { dp.push(rand(), rand(), rand()); da.push(rand(), rand(), rand()); }
      const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); dg.setAttribute('aP', new THREE.Float32BufferAttribute(da, 3));
      add(new THREE.Points(dg, shader({ ...additive, vertexShader: S.dustV, fragmentShader: S.dustF, uniforms: { ...u, uBox: { value: new THREE.Vector3(70, 44, 70) }, uAmt: amt.dust } })), 60, scene);

      /* belt between the third and fourth orbits */
      const bp = []; for (let i = 0; i < 2600; i++) bp.push(11.75 + gauss() * .8, rand() * TAU, gauss() * .34, .04 + .10 * rand() ** 3);
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(2600 * 3), 3)); bg.setAttribute('aP', new THREE.Float32BufferAttribute(bp, 4));
      const belt = add(new THREE.Points(bg, shader({ ...additive, vertexShader: S.beltV, fragmentShader: S.starsF, uniforms: { ...u, uAmt: amt.belt } })), 5);
      belt.userData.scaled = true;

      /* linked circles (Hopf fibration) and the beads of light that travel on them */
      const F = [], B = [], BS = [], tori = [[.32, 26, .8], [.62, 44, .9], [.92, 58, 1], [1.24, 38, .8]];
      let fc = 0;
      tori.forEach(([eta, n, br]) => { for (let i = 0; i < n; i++, fc++) F.push(eta, i / n * TAU, rand(), br * (.35 + .65 * rand())); });
      for (let i = 0; i < 620; i++) { const T = tori[(rand() * 4) | 0]; B.push(T[0], ((rand() * T[1]) | 0) / T[1] * TAU, rand(), rand()); BS.push(.5 + 1.1 * rand() ** 5); }
      add(new THREE.Mesh(instanced(200, { aF: [F, 4] }, fc), shader({ ...additive, side: THREE.DoubleSide, vertexShader: S.fibreV, fragmentShader: S.fibreF, uniforms: { ...u, uWidth: { value: 5 }, uAmt: amt.fibre } })), 10);
      const beadG = new THREE.BufferGeometry(); beadG.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(620 * 3), 3));
      beadG.setAttribute('aF', new THREE.Float32BufferAttribute(B, 4)); beadG.setAttribute('aS', new THREE.Float32BufferAttribute(BS, 1));
      add(new THREE.Points(beadG, shader({ ...additive, vertexShader: S.beadsV, fragmentShader: S.glowF, uniforms: { ...u, uAmt: amt.bead } })), 11);

      /* opening figure: 16 corners, 32 edges of a 4D cube */
      const V = [...Array(16)].map((_, i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]), A = [], Z = [], wE = [];
      V.forEach((v, i) => [1, 2, 4, 8].forEach(bit => { if (!(i & bit)) { A.push(...v); Z.push(...V[i | bit]); wE.push(bit === 8 ? -1 : 1); } }));
      post = { tess: { uGrow: { value: new THREE.Vector4() }, uPress: { value: 0 }, uTS: { value: 2 }, uSpin: { value: 0 } } };
      const edges = add(new THREE.Mesh(instanced(40, { aA: [A, 4], aB: [Z, 4], aW: [wE, 1] }, 32), shader({ ...additive, depthTest: false, side: THREE.DoubleSide, vertexShader: S.edgeV(), fragmentShader: S.edgeF, uniforms: { ...u, ...post.tess, uWidth: { value: 5 }, uAmt: amt.edge } })), 70);
      const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(48), 3)); ng.setAttribute('aA', new THREE.Float32BufferAttribute(V.flat(), 4));
      const nodes = add(new THREE.Points(ng, shader({ ...additive, depthTest: false, vertexShader: S.nodeV(), fragmentShader: S.glowF, uniforms: { ...u, ...post.tess, uAmt: amt.node } })), 71);

      /* sun */
      const ball = new THREE.SphereGeometry(1, 96, 64);
      const sun = add(new THREE.Mesh(ball, shader({ vertexShader: S.sphereV, fragmentShader: S.sunF, uniforms: { ...u, uAmt: amt.sun } })), 0);
      const uSize = { value: 1 }, uRad = { value: 1 };
      const corona = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shader({ ...additive, vertexShader: S.billV, fragmentShader: S.coronaF, uniforms: { ...u, uAmt: amt.corona, uSize, uRad } })), 2);

      /* planets */
      planets.forEach((p, i) => {
        const c = p.cfg, col3 = a => ({ value: new THREE.Vector3(...a) });
        const common = { ...u, uGlow: col3(c.glow), uHover: p.hover, uAmt: p.appear };
        const tilt = new THREE.Group(); tilt.rotation.set(c.tilt, 0, c.tilt * .7); p.group.add(tilt); p.body = new THREE.Group(); tilt.add(p.body);
        const globe = add(new THREE.Mesh(ball, shader({ vertexShader: S.sphereV, fragmentShader: S.planetF, uniforms: { ...common, uType: { value: c.type }, uSeed: { value: i * 5.3 + 1.7 }, uA: col3(c.A), uB: col3(c.B), uC: col3(c.C) } })), 0, p.body);
        spinners.push([globe, c.spin, i * 1.3]);
        const air = add(new THREE.Mesh(ball, shader({ ...additive, side: THREE.BackSide, vertexShader: S.sphereV, fragmentShader: S.atmoF, uniforms: common })), 20, p.body); air.scale.setScalar(1.18);
        if (c.ring) {
          p.ringRad = { value: 1 };
          add(new THREE.Mesh(new THREE.RingGeometry(1.42, 2.37, 128, 1), shader({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: S.sphereV, fragmentShader: S.ringF, uniforms: { ...common, uPos: { value: p.pos }, uRad: p.ringRad } })), 21, tilt);
          p.ring = tilt.children[1]; p.ring.rotation.x = 1.25;
        }
        moons.filter(m => m.host === p).forEach(m => {
          m.mesh = add(new THREE.Mesh(ball, shader({ vertexShader: S.sphereV, fragmentShader: S.planetF, uniforms: { ...common, uHover: m.hover, uType: { value: 1 }, uSeed: { value: 31 }, uA: col3([.10, .10, .11]), uB: col3([.34, .33, .33]), uC: col3([.78, .76, .72]), uGlow: col3([.35, .38, .45]) } })), 0, p.group);
        });
        system.add(p.group);
        const s = strip(320), g = new THREE.BufferGeometry(); g.setAttribute('position', s.v); g.setIndex(s.ix);
        add(new THREE.Mesh(g, shader({ ...additive, side: THREE.DoubleSide, vertexShader: S.orbitV, fragmentShader: S.orbitF, uniforms: { ...u, uWidth: { value: 5.5 }, uP: { value: p.P }, uQ: { value: p.Q }, uAx: p.ax, uBx: p.bx, uE: { value: c.e }, uHead: p.head, uDraw: p.draw, uColor: col3(c.glow), uHover: p.hover, uGap: p.gap, uAmt: p.line } })), 8);
      });

      /* post-processing: HDR frame > light bloom > tone map */
      const half = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
      const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsMesh = new THREE.Mesh(quad); fsMesh.frustumCulled = false;
      const fsScene = new THREE.Scene(); fsScene.add(fsMesh);
      const fs = (f, uniforms, blend) => shader({ vertexShader: S.fullscreenV, fragmentShader: f, uniforms, depthTest: false, depthWrite: false, ...(blend ? { transparent: true, blending: THREE.AdditiveBlending } : {}) });
      Object.assign(post, {
        nebula, skyTex, sun, corona, uSize, uRad, edges, nodes, belt,
        main: new THREE.WebGLRenderTarget(1, 1, { ...half, depthBuffer: true, samples: 4 }),
        sky: new THREE.WebGLRenderTarget(1, 1, half), mips: [0, 1, 2, 3, 4, 5].map(() => new THREE.WebGLRenderTarget(1, 1, half)),
        down: fs(S.downF, { uTex: { value: null }, uPxl: { value: new THREE.Vector2() }, uFirst: { value: 0 } }),
        up: fs(S.upF, { uTex: { value: null }, uPxl: { value: new THREE.Vector2() }, uGain: { value: 1 } }, true),
        comp: fs(S.compositeF, { uTex: { value: null }, uBloom: { value: null }, uTime: u.uTime, uBloomAmt: { value: CONFIG.bloom }, uAsp: { value: 1 } }),
        pass(mat, target) { fsMesh.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }
      });
      skyTex.value = post.sky.texture;
    }

    /* ---------------- size & adaptive quality ---------------- */
    const tiers = [1.75, 1.35, 1, .78, .6]; let tier = 0, slow = 0, frames = 0;
    function resize() {
      W = Math.max(1, canvas.clientWidth || innerWidth); H = Math.max(1, canvas.clientHeight || innerHeight);
      camera.aspect = W / H; camera.updateProjectionMatrix();
      portrait = clamp((1.25 - W / H) / .7);
      orbitScale = mix(1, .60, portrait); sizeScale = mix(1, 1.22, portrait);
      if (!renderer) return;
      const pr = Math.min(window.devicePixelRatio || 1, tiers[tier]), w = Math.round(W * pr), h = Math.round(H * pr);
      renderer.setPixelRatio(pr); renderer.setSize(W, H, false);
      post.main.setSize(w, h);
      const sk = tier < 2 ? .5 : .36; post.sky.setSize(Math.ceil(w * sk), Math.ceil(h * sk));
      post.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
      u.uPx.value = pr * clamp(H / 850, .8, 1.5); u.uRes.value.set(w, h);
      post.comp.uniforms.uAsp.value = W / H;
      system.traverse(o => { const q = o.material && o.material.uniforms && o.material.uniforms.uWidth; if (q) { o.userData.w0 ??= q.value; q.value = o.userData.w0 * pr * clamp(H / 850, .85, 1.4); } });
    }
    function watchSpeed(dt) { // quietly trade resolution for smoothness on slower GPUs
      if (!introDone || dt > .25) return;
      frames++; if (dt > 1 / 38) slow++;
      if (frames >= 70) { if (slow > 40 && tier < tiers.length - 1) { tier++; resize(); } frames = slow = 0; }
    }

    /* ---------------- camera ---------------- */
    const pose = { pos: new THREE.Vector3(0, 10, 34), look: new THREE.Vector3() };
    const from = { pos: new THREE.Vector3(), look: new THREE.Vector3() }; let flight = 1, flightLen = 1;
    const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

    function wideShot(t, out) {
      const k = CONFIG.drift * (reducedMotion ? 0 : 1), open = introDone ? 1 : span(introT, 4.4, CONFIG.introLength);
      // incommensurate sines: the path never visibly repeats
      const yaw = -.30 + k * (.30 * Math.sin(t * .043) + .11 * Math.sin(t * .097 + 1.3)) + user.yaw + user.mx * .075;
      const pitch = clamp(mix(.38, 1.12, portrait) + k * (.085 * Math.sin(t * .061 + .7) + .03 * Math.sin(t * .131)) + user.pitch - user.my * .05, -.15, 1.35);
      const base = mix(33.5, 10.2 / (Math.tan(CONFIG.fov * Math.PI / 360) * Math.min(1, camera.aspect)), portrait) * Math.max(1, 1.45 / Math.max(camera.aspect, 1.25));
      const dist = base * (1 + k * (.085 * Math.sin(t * .052 + 2.1) + .025 * Math.sin(t * .117))) * user.zoom * fit * (1 - hold * .06);
      const y = mix(-.42, yaw, open), p = mix(.10, pitch, open), D = mix(mix(9.5, 16, portrait), dist, open);
      out.look.set(k * .7 * Math.sin(t * .037) * open, mix(0, k * .4 * Math.sin(t * .071) + mix(.7, 0, portrait), open), 0);
      out.pos.set(Math.sin(y) * Math.cos(p) * D, Math.sin(p) * D, Math.cos(y) * Math.cos(p) * D).add(out.look);
    }
    function closeShot(p, t, out) {
      const r = radius(p);
      if (p.host) { // a moon: seen from its outer side, turned towards the light, never from inside its planet
        v1.copy(p.local).normalize(); v2.copy(p.pos).normalize().negate(); v2.addScaledVector(v1, -v2.dot(v1)).addScaledVector(UP, .25).normalize();
        out.pos.copy(p.pos).addScaledVector(v1, r * 3.4).addScaledVector(v2, r * (6.2 + .3 * Math.sin(t * .2)));
      } else {
      v1.copy(p.pos).normalize();                               // sun > planet
      v2.crossVectors(UP, v1).normalize();
      out.pos.copy(p.pos).addScaledVector(v1, -r * 2.6).addScaledVector(v2, r * (6.4 + .4 * Math.sin(t * .2))).addScaledVector(UP, r * (1.7 + .3 * Math.sin(t * .13)));
      }
      // keep the planet beside the reading window, not hidden behind it
      v3.copy(p.pos).sub(out.pos).cross(UP).normalize();
      const shift = r * 6.9 * Math.tan(CONFIG.fov * Math.PI / 360) * camera.aspect * (W > 1100 ? .74 : 0);
      out.look.copy(p.pos).addScaledVector(v3, shift).addScaledVector(UP, W > 1100 ? 0 : -r * 1.9);
    }
    const want = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
    function moveCamera(dt, t) {
      const s = 1 - Math.exp(-dt * 3.2);
      user.yaw += (user.tYaw - user.yaw) * s; user.pitch += (user.tPitch - user.pitch) * s; user.zoom += (user.tZoom - user.zoom) * s;
      const m = 1 - Math.exp(-dt * 1.4); user.mx += (user.tmx - user.mx) * m; user.my += (user.tmy - user.my) * m;
      if (focus >= 0) closeShot(bodies[focus], t, want); else wideShot(t, want);
      if (flight < 1) {
        flight = Math.min(1, flight + dt / flightLen); const e = smooth(flight);
        pose.pos.lerpVectors(from.pos, want.pos, e); pose.look.lerpVectors(from.look, want.look, e);
        pose.pos.y += Math.sin(Math.PI * e) * from.pos.distanceTo(want.pos) * .13;  // rise over the sun, never through it
      } else { pose.pos.copy(want.pos); pose.look.copy(want.look); }
      camera.position.copy(pose.pos); camera.up.copy(UP);
      camera.lookAt(pose.look);
      if (!reducedMotion && focus < 0) camera.rotateZ(Math.sin(t * .029) * .022 * CONFIG.drift);
      camera.updateMatrixWorld();
    }
    function keepInFrame(dt) {
      if (focus >= 0 || flight < 1 || user.tZoom < .97 || (!introDone && introT < 7)) return;
      let over = 0;
      planets.forEach(p => { v1.copy(p.pos).project(camera); over = Math.max(over, Math.abs(v1.x) / mix(.86, .77, portrait), Math.abs(v1.y) / .74); });
      const goal = clamp(fit * over, 1, 1.8);
      fit += (goal - fit) * (1 - Math.exp(-dt * (over > 1 ? 1.1 : .12)));
    }
    function fly(seconds) {
      from.pos.copy(pose.pos); from.look.copy(pose.look);
      flight = reducedMotion ? 1 : 0; flightLen = seconds;
    }

    /* ---------------- opening + light levels ---------------- */
    function stageLight(t) {
      const i = introDone ? 99 : introT;
      const g = post.tess.uGrow.value;
      g.set(span(i, .7, 1.35), span(i, 1.25, 1.9), span(i, 1.8, 2.45), span(i, 2.4, 3.3));
      post.tess.uPress.value = span(i, 3.2, 4.7); post.tess.uSpin.value = .55 + Math.min(i, 9) * .16; post.tess.uTS.value = mix(2.0, 2.25, span(i, 3.2, 5));
      amt.edge.value = .72 * span(i, .7, 1) * (1 - span(i, 4.7, 6.2));
      amt.node.value = mix(.9, .30, span(i, 1, 2.6)) * span(i, 0, .7) * (1 - span(i, 3, 4.4)) * (i < .75 ? 1 / 16 * 5 : mix(5 / 16, 1, span(i, .75, 2.4)));
      post.edges.visible = post.nodes.visible = !introDone;

      const bloomIn = span(i, 4.2, 6.4), settle = span(i, 6.4, 9);
      u.uSpread.value = mix(0, 1, span(i, 4.3, 6.7));
      u.uScale.value = mix(2.7, 6.3 * mix(1, .72, portrait), span(i, 4.8, 8.4)) * (1 + hold * .28);
      const breathe = 1 + .22 * Math.sin(t * .17) + .10 * Math.sin(t * .41 + 1);
      const rest = .050 * CONFIG.circles * breathe * (1 + hold * 2.8);
      amt.fibre.value = mix(.22, rest, settle) * bloomIn * (focus >= 0 ? .75 : 1);
      amt.bead.value = mix(.7, .62 * breathe + hold * .5, settle) * bloomIn;

      const life = span(i, 5.2, 8.2), ignite = span(i, 5.3, 6.9);
      const flash = Math.exp(-(((i - 6.5) / .55) ** 2)) * .75;
      amt.sky.value = mix(.16, 1, life) * (1 + hold * .15); amt.stars.value = mix(.10, 1, life); amt.dust.value = mix(.3, 1, life); amt.belt.value = .75 * span(i, 6.8, 8.8);
      amt.sun.value = ignite * (1 + flash) * (1 + sunGlow * .12); amt.corona.value = ignite * (1 + flash * 1.6) * (1 + sunGlow * .38);
      const r = CONFIG.sunRadius * mix(1, .8, portrait) * mix(.02, 1, span(i, 5.3, 7.4));
      post.sun.visible = post.corona.visible = i > 5.3;
      post.sun.scale.setScalar(r); post.sun.rotation.y = t * .035; post.uRad.value = r; post.uSize.value = r * 6.6;
      // irregular pulse with an occasional stronger surge
      const surge = Math.max(0, Math.sin(t * .23) * Math.sin(t * .071 + 1.1)) ** 5;
      u.uPulse.value = 1 + .045 * Math.sin(t * .83) + .03 * Math.sin(t * 2.07 + .6) + .30 * surge + hold * .12;

      planets.forEach((p, n) => {
        const a = span(i, 6.6 + n * .16, 7.9 + n * .16);
        p.draw.value = span(i, 6.0 + n * .15, 8.0 + n * .15) * 1.06; p.appear.value = a;
        p.body.scale.setScalar(Math.max(.001, p.cfg.r * sizeScale * a * (1 + p.hover.value * .14)));
        if (p.ring) { const s = p.cfg.r * sizeScale * Math.max(a, .001) * (1 + p.hover.value * .14); p.ring.scale.setScalar(s); p.ringRad.value = s; }
      });
      moons.forEach(m => { m.mesh.position.copy(m.local); m.mesh.rotation.y = -m.angle; m.mesh.scale.setScalar(Math.max(.001, radius(m) * m.host.appear.value * (1 + m.hover.value * .3))); });
      spinners.forEach(([m, s, o]) => { m.rotation.y = o + t * s; });
      post.belt.scale.setScalar(orbitScale);
    }

    /* ---------------- frame ---------------- */
    function update(dt) {
      if (!introDone) { introT += dt * (skipping ? 7 : 1); if (introT >= CONFIG.introLength) endIntro(); }
      simTime += dt;
      orbitRate += (((hover >= 0 || sunNear) && focus < 0 ? .10 : 1) - orbitRate) * (1 - Math.exp(-dt * 4));
      if (introT > 5.5) orbitTime += dt * orbitRate;
      hold += ((holding && focus < 0 ? 1 : 0) - hold) * (1 - Math.exp(-dt * (holding ? .9 : 1.5)));
      hoverAmt.forEach((h, i) => { bodies[i].hover.value = hoverAmt[i] = h + ((i === hover || i === focus ? 1 : 0) * (i === focus ? .35 : 1) - h) * (1 - Math.exp(-dt * 6)); });
      planets.forEach((p, i) => { p.line.value += ((i === focus ? 0 : 1) - p.line.value) * (1 - Math.exp(-dt * 2.5)); }); // a planet's own thread steps aside in close-up
      sunGlow += ((sunNear && focus < 0 ? 1 : 0) - sunGlow) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 5));
      u.uTime.value = simTime; u.uT4.value += dt * (.075 + hold * .22) * (introDone ? 1 : 1.8);
      if (introT > 5.5) moonTime += dt * (focus >= 0 && bodies[focus].host ? .06 : orbitRate); // it all but stops while its article is open
      placePlanets(); placeMoons(); moveCamera(dt, simTime);
      keepInFrame(dt);
      u.uFocus.value = camera.position.length();
      if (renderer) stageLight(simTime);
    }
    function render() {
      if (!renderer) return;
      const e = camera.matrixWorld.elements, n = post.nebula.uniforms, t = Math.tan(CONFIG.fov * Math.PI / 360);
      n.uR.value.set(e[0], e[1], e[2]); n.uU.value.set(e[4], e[5], e[6]); n.uF.value.set(-e[8], -e[9], -e[10]); n.uCam.value.copy(camera.position); n.uTan.value.set(t * camera.aspect, t);
      post.pass(post.nebula, post.sky);
      renderer.setRenderTarget(post.main); renderer.clear(); renderer.render(scene, camera);
      const D = post.down.uniforms, U = post.up.uniforms; let src = post.main;
      post.mips.forEach((m, i) => { D.uTex.value = src.texture; D.uPxl.value.set(1 / src.width, 1 / src.height); D.uFirst.value = i ? 0 : 1; post.pass(post.down, m); src = m; });
      for (let i = post.mips.length - 1; i > 0; i--) { const m = post.mips[i]; U.uTex.value = m.texture; U.uPxl.value.set(1 / m.width, 1 / m.height); U.uGain.value = .78; post.pass(post.up, post.mips[i - 1]); }
      post.comp.uniforms.uTex.value = post.main.texture; post.comp.uniforms.uBloom.value = post.mips[0].texture;
      post.pass(post.comp, null);
    }
    function project(v, radius) {
      v1.copy(v).project(camera); const d = camera.position.distanceTo(v);
      return { x: (v1.x * .5 + .5) * W, y: (-v1.y * .5 + .5) * H, r: radius * H / (2 * Math.tan(CONFIG.fov * Math.PI / 360) * d), depth: d, visible: v1.z < 1 };
    }
    const origin = new THREE.Vector3();
    function report() {
      onFrame && onFrame({
        intro: introDone ? 1 : introT / CONFIG.introLength, introT, focus, W, H,
        planets: bodies.map(p => ({ ...project(p.pos, radius(p) * (p.cfg.ring ? 1.5 : 1)), host: p.host ? p.hostIndex : -1 })),
        sun: project(origin, CONFIG.sunRadius * mix(1, .8, portrait))
      });
    }
    function endIntro() { if (introDone) return; introDone = true; introT = 99; onIntroEnd && onIntroEnd(); }

    let last = 0, raf = 0, manual = false;
    function loop(now) {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, .1); watchSpeed((now - last) / 1000); last = now;
      update(dt); render(); report();
    }
    function still() { if (reducedMotion) { update(0); render(); report(); } }
    function start() {
      resize();
      if (reducedMotion) { orbitTime = 6; update(0); for (let i = 0; i < 40; i++) { keepInFrame(.5); moveCamera(0, simTime); } update(0); render(); report(); return; }
      last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }
    window.addEventListener('resize', () => { resize(); still(); });
    document.addEventListener('visibilitychange', () => { if (reducedMotion || manual) return; cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } });

    return {
      hasWebGL: !!renderer, config: CONFIG, start,
      setHover(i) { if (hover !== i) { hover = i; if (reducedMotion) { hoverAmt.forEach((_, k) => { hoverAmt[k] = k === i ? 1 : 0; }); still(); } } },
      setSun(on) { if (sunNear !== on) { sunNear = on; still(); } },
      setFocus(i) { focus = i; hover = -1; if (!reducedMotion) fly(i >= 0 ? 1.7 : 2.3); },
      setPointer(x, y) { if (!reducedMotion) { user.tmx = x; user.tmy = y; } },
      drag(dx, dy) { user.tYaw -= dx * .0042; user.tPitch = clamp(user.tPitch + dy * .003, -.45, .75); if (reducedMotion) { user.yaw = user.tYaw; user.pitch = user.tPitch; still(); } },
      zoom(k) { user.tZoom = clamp(user.tZoom * k, .55, 1.55); if (reducedMotion) { user.zoom = user.tZoom; still(); } },
      setHold(on) { holding = on; },
      skipIntro() {
        skipping = true; // fast-forward rather than cut, so nothing pops
      },
      // Step the clock by hand (used for testing and capturing stills).
      seek(seconds, step = 1 / 20) { manual = true; cancelAnimationFrame(raf); for (let s = 0; s < seconds; s += step) update(step); render(); report(); },
      pixels() { return canvas.toDataURL('image/jpeg', .92); }
    };
  };
})();
