/* Сцена: рисует землю, траву и баранов шейдерами и водит отару по полю. */
(function () {
  const MAX = 24, PER_BLADE = 7;               // MAX — как MAX_FLOCK в common.glsl; одна травинка на столько пикселей поля
  const canvas = document.querySelector('canvas'), gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) { document.querySelector('#error').hidden = false; return; }

  /* ---------- шейдеры ---------- */
  function program(name, attrs) {
    const p = gl.createProgram();
    for (const [type, ext] of [[gl.VERTEX_SHADER, '.vert'], [gl.FRAGMENT_SHADER, '.frag']]) {
      const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\n' + SHADERS['common.glsl'] + '#line 1\n' + SHADERS[name + ext]); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(name + ext + ': ' + gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
    const u = {}; for (const k of ['uView', 'uTime', 'uWind', 'uFlock', 'uCount']) u[k] = gl.getUniformLocation(p, k);
    return { p, u };
  }
  const ground = program('ground', ['aCorner']), grass = program('grass', ['aBlade', 'aRoot']), sheep = program('sheep', ['aCorner', 'aPlace', 'aPose', 'aLook']);

  /* ---------- буферы ---------- */
  const buffer = (data, use) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use || gl.STATIC_DRAW); return b; };
  const attr = (i, size, stride, off, each) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(i, each ? 1 : 0); };
  const quad = buffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
  const STEPS = 4, strip = []; for (let i = 0; i <= STEPS; i++) strip.push(-1, i / STEPS, 1, i / STEPS);
  const blade = buffer(new Float32Array(strip)), roots = buffer(new Float32Array(4)), flockData = new Float32Array(MAX * 12), flockBuf = buffer(flockData, gl.DYNAMIC_DRAW);
  const vao = fn => { const v = gl.createVertexArray(); gl.bindVertexArray(v); fn(); gl.bindVertexArray(null); return v; };
  const vGround = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, quad); attr(0, 2, 0, 0); });
  const vGrass = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, blade); attr(0, 2, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, roots); attr(1, 4, 0, 0, true); });
  const vSheep = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, quad); attr(0, 2, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, flockBuf); for (let i = 0; i < 3; i++) attr(i + 1, 4, 48, i * 16, true); });

  /* ---------- размер: один пиксель рисунка — несколько пикселей экрана ---------- */
  let w = 0, h = 0, scale = 3, blades = 0;
  function resize() {
    scale = Math.max(2, Math.round(Math.min(innerWidth, innerHeight) / 230));
    w = canvas.width = Math.ceil(innerWidth / scale); h = canvas.height = Math.ceil(innerHeight / scale);
    canvas.style.width = w * scale + 'px'; canvas.style.height = h * scale + 'px';
    blades = Math.round(w * (h + 14) / PER_BLADE); const d = new Float32Array(blades * 4);
    for (let i = 0; i < d.length; i += 4) { d[i] = Math.random() * w; d[i + 1] = Math.random() * (h + 14); d[i + 2] = Math.random(); d[i + 3] = Math.random(); }
    gl.bindBuffer(gl.ARRAY_BUFFER, roots); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
  }

  /* ---------- отара ---------- */
  const rnd = (a, b) => a + Math.random() * (b - a), WOOL = [[.96, .92, .83], [.96, .92, .83], [.91, .85, .72], [.55, .42, .34], [.38, .33, .33]];
  const flock = [], cursor = { x: -999, y: -999 };
  const spot = () => [rnd(30, Math.max(31, w - 30)), rnd(38, Math.max(39, h - 8))];
  function add() {
    const i = flock.length, lamb = i % 5 === 3, [x, y] = spot();
    flock.push({ id: i, x, y, vx: 0, vy: 0, size: lamb ? .62 : rnd(.92, 1.08), face: Math.random() < .5 ? -1 : 1, phase: 0, walk: 0, graze: 0, wait: rnd(0, 4), goal: null, wool: WOOL[lamb ? 0 : i % WOOL.length], horns: !lamb && i % 3 === 0 ? 1 : 0 });
  }
  function move(s, dt) {
    let wx = 0, wy = 0; const dx = s.x - cursor.x, dy = (s.y - cursor.y) * 1.5, far = Math.hypot(dx, dy);
    if (far < 46) { const v = 62 * (1.2 - far / 46); wx = dx / (far || 1) * v; wy = dy / (far || 1) * v * .8; s.goal = null; s.wait = rnd(.4, 1.4); }   // испугался курсора
    else if (s.goal) {
      const gx = s.goal[0] - s.x, gy = s.goal[1] - s.y, l = Math.hypot(gx, gy);
      if (l < 3 || (s.wait -= dt) < -12) { s.goal = null; s.wait = rnd(2.5, 8); } else { const v = Math.min(15, 4 + l); wx = gx / l * v; wy = gy / l * v; }
    } else if ((s.wait -= dt) < 0) { s.goal = spot(); s.wait = 0; }
    for (const o of flock) if (o !== s) {                                                                                               // не толпиться
      const ex = s.x - o.x, ey = (s.y - o.y) * 1.8, l = Math.hypot(ex, ey) || 1, r = 26 * (s.size + o.size) / 2;
      if (l < r) { const k = (1 - l / r) * 26; wx += ex / l * k; wy += ey / l * k * .6; }
    }
    if (s.x < 22) wx += 20; if (s.x > w - 22) wx -= 20; if (s.y < 32) wy += 20; if (s.y > h - 5) wy -= 20;
    const e = 1 - Math.exp(-dt * 5); s.vx += (wx - s.vx) * e; s.vy += (wy - s.vy) * e; s.x += s.vx * dt; s.y += s.vy * dt;
    const v = Math.hypot(s.vx, s.vy), go = v > 2.5; if (Math.abs(s.vx) > 2) s.face = Math.sign(s.vx);
    s.phase += v * dt * .34 / s.size; s.walk += ((go ? Math.min(1, .55 + v / 50) : 0) - s.walk) * (1 - Math.exp(-dt * 8));
    s.graze += ((!go && s.wait > .8 && far > 70 ? 1 : 0) - s.graze) * (1 - Math.exp(-dt * 3.5));                                        // стоит — щиплет траву
  }

  /* ---------- кадр ---------- */
  const state = window.SCENE = { wind: 1, count: 9, flock, cursor, error: 0 }, press = new Float32Array(MAX * 4);
  let last = 0, time = 0;
  function use({ p, u }, n) { gl.useProgram(p); gl.uniform2f(u.uView, w, h); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uWind, state.wind); gl.uniform4fv(u.uFlock, press); gl.uniform1i(u.uCount, n); }
  function draw(dt) {
    time += dt; while (flock.length < state.count) add(); flock.length = state.count;
    flock.forEach(s => move(s, dt));
    press.fill(0); flockData.fill(0);
    flock.forEach((s, i) => { press.set([s.x, s.y, s.size, 1], i * 4); flockData.set([s.x, s.y, s.size, s.face, s.phase, s.walk, s.graze, s.id, ...s.wool, s.horns], i * 12); });
    press.set([cursor.x, cursor.y, .8, 0], flock.length * 4); const n = flock.length + 1;
    gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    use(ground, n); gl.bindVertexArray(vGround); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    use(sheep, n); gl.bindBuffer(gl.ARRAY_BUFFER, flockBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, flockData); gl.bindVertexArray(vSheep); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, flock.length);
    use(grass, n); gl.bindVertexArray(vGrass); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (STEPS + 1) * 2, blades);
  }
  state.draw = draw;
  const frame = t => { draw(Math.min(.05, (t - last) / 1000 || 0)); last = t; requestAnimationFrame(frame); };

  addEventListener('resize', resize);
  addEventListener('pointermove', e => { cursor.x = e.clientX / scale; cursor.y = e.clientY / scale; });
  const gone = () => { cursor.x = cursor.y = -999; };
  document.addEventListener('pointerleave', gone); addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') gone(); });
  document.querySelector('#wind').oninput = e => { state.wind = +e.target.value; };
  document.querySelector('#count').oninput = e => { state.count = +e.target.value; };
  resize(); requestAnimationFrame(frame);
})();
