/* The 3D models used across the site, plus the small viewer that draws them.
   A model is a list of parts. Each part has a shape, a colour, and `away`:
   the direction it moves when the model is taken apart. */

// ---------- shapes ----------
// A shape is an outline [[x, z], ...] pushed up from y0 to y1.
function prism(outline, y0, y1, turn) {
  const pos = [], nor = [], edges = [], n = outline.length;
  const cx = outline.reduce((s, p) => s + p[0], 0) / n;
  const cz = outline.reduce((s, p) => s + p[1], 0) / n;
  const smooth = n > 16; // round shapes skip the lines down their sides
  for (let i = 0; i < n; i++) {
    const a = outline[i], b = outline[(i + 1) % n];
    pos.push(cx, y1, cz, a[0], y1, a[1], b[0], y1, b[1]);
    pos.push(cx, y0, cz, b[0], y0, b[1], a[0], y0, a[1]);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0);
    let nx = b[1] - a[1], nz = a[0] - b[0];
    const len = Math.hypot(nx, nz) || 1;
    nx /= len; nz /= len;
    if (nx * ((a[0] + b[0]) / 2 - cx) + nz * ((a[1] + b[1]) / 2 - cz) < 0) { nx = -nx; nz = -nz; }
    pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]);
    for (let k = 0; k < 6; k++) nor.push(nx, 0, nz);
    edges.push(a[0], y1, a[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y0, b[1]);
    if (!smooth) edges.push(a[0], y0, a[1], a[0], y1, a[1]);
  }
  return turned({ pos, nor, edges }, turn);
}

// turn 'x' lays the shape on its side facing x; 'z' makes it face z.
function turned(mesh, turn) {
  if (!turn) return mesh;
  const f = turn === 'x' ? (x, y, z) => [y, -x, z] : (x, y, z) => [x, -z, y];
  for (const key of ['pos', 'nor', 'edges']) {
    const v = mesh[key];
    for (let i = 0; i < v.length; i += 3) [v[i], v[i + 1], v[i + 2]] = f(v[i], v[i + 1], v[i + 2]);
  }
  return mesh;
}

const circle = (r, x = 0, z = 0, n = 28) =>
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * Math.PI * 2), z + r * Math.sin((i / n) * Math.PI * 2)]);

const rect = (w, d, x = 0, z = 0, angle = 0) =>
  [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [
    x + (a * Math.cos(angle) - b * Math.sin(angle)) / 2,
    z + (a * Math.sin(angle) + b * Math.cos(angle)) / 2,
  ]);

const cut = (w, d, c) => [ // rectangle with cut corners
  [-w / 2 + c, -d / 2], [w / 2 - c, -d / 2], [w / 2, -d / 2 + c], [w / 2, d / 2 - c],
  [w / 2 - c, d / 2], [-w / 2 + c, d / 2], [-w / 2, d / 2 - c], [-w / 2, -d / 2 + c],
];

function gear(teeth, inner, outer) {
  const out = [];
  for (let i = 0; i < teeth; i++) {
    for (const [f, r] of [[0, inner], [0.3, inner], [0.42, outer], [0.78, outer], [0.9, inner]]) {
      const a = ((i + f) / teeth) * Math.PI * 2;
      out.push([r * Math.cos(a), r * Math.sin(a)]);
    }
  }
  return out;
}

const BODY = [0.3, 0.3, 0.32], DARK = [0.15, 0.15, 0.16], PALE = [0.74, 0.74, 0.76], COPPER = [0.9, 0.56, 0.34];
const part = (mesh, color, away, extra) => ({ mesh, color, away, ...extra });

// ---------- models ----------
const MODELS = {
  drone() {
    const parts = [
      part(prism(cut(1.0, 1.3, 0.22), -0.05, 0.02), BODY, [0, 0, 0]),
      part(prism(rect(0.5, 1.0), -0.34, -0.09), DARK, [0, -0.85, 0], { group: 'battery' }),
      part(prism(rect(0.12, 1.02), -0.35, -0.08), COPPER, [0, -0.85, 0], { group: 'battery' }),
      part(prism(rect(0.62, 0.62), 0.12, 0.17), COPPER, [0, 0.55, 0], { group: 'controller' }),
      part(prism(rect(0.26, 0.26), 0.17, 0.22), DARK, [0, 0.55, 0], { group: 'controller' }),
      part(prism(cut(0.86, 1.14, 0.2), 0.3, 0.35), BODY, [0, 1.05, 0], { group: 'top' }),
      part(prism(rect(0.24, 0.2, 0, 0.68), 0.05, 0.27), PALE, [0, 0.3, 0.9], { group: 'camera' }),
    ];
    for (const [x, z] of [[-0.34, -0.45], [0.34, -0.45], [-0.34, 0.45], [0.34, 0.45]])
      parts.push(part(prism(circle(0.045, x, z, 10), 0.02, 0.3), PALE, [0, 0.28, 0], { group: 'top' }));
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], i) => {
      const x = sx * 1.12, z = sz * 1.12, a = Math.atan2(sz, sx), go = [sx * 0.42, 0, sz * 0.42];
      parts.push(part(prism(rect(1.35, 0.17, sx * 0.7, sz * 0.7, a), -0.04, 0.06), BODY, go, { group: 'arms' }));
      parts.push(part(prism(circle(0.17, x, z), 0.06, 0.26), PALE, [go[0], 0.3, go[2]], { group: 'motors' }));
      parts.push(part(prism(circle(0.05, x, z, 12), 0.26, 0.36), COPPER, [go[0], 0.62, go[2]], { group: 'props' }));
      parts.push(part(prism(rect(1.24, 0.11, x, z, i * 0.9 + 0.4), 0.31, 0.335), COPPER, [go[0], 0.75, go[2]],
        { spin: i % 2 ? 1 : -1, at: [x, 0, z], group: 'props' }));
    });
    return parts;
  },

  nanolab() {
    const parts = [
      part(prism(cut(1.5, 1.5, 0.1), -1.05, -0.93), BODY, [0, -0.7, 0]),
      part(prism(cut(1.5, 1.5, 0.1), 0.93, 1.05), BODY, [0, 0.8, 0]),
      part(prism(circle(0.42), -0.93, -0.72), DARK, [0, -0.35, 0]),
      part(prism(circle(0.3, 0, 0, 6), -0.72, -0.3), COPPER, [0, 0.05, 0]),
      part(prism(circle(0.17, 0.2, 0.12, 6), -0.72, 0.02), COPPER, [0.12, 0.2, 0.08]),
      part(prism(circle(0.13, -0.2, 0.1, 6), -0.72, -0.12), COPPER, [-0.12, 0.12, 0.08]),
      part(prism(rect(0.9, 0.5), 0.76, 0.86), COPPER, [0, 0.42, 0]),
      part(prism(circle(0.1, 0, 0, 16), 0.56, 0.76), PALE, [0, 0.3, 0]),
      part(prism(rect(1.2, 0.06, 0, -0.68), -0.93, 0.93), DARK, [0, 0, -0.7]),
    ];
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
      parts.push(part(prism(rect(0.12, 0.12, x * 0.66, z * 0.66), -0.93, 0.93), PALE, [x * 0.4, 0, z * 0.4]));
    return parts;
  },

  car() {
    // outlines are the side view: [length, height]
    const side = (pts, w, z = 0) => prism(pts.map(([x, y]) => [x, -y]), z - w / 2, z + w / 2, 'z');
    const parts = [
      part(side([[-1.62, -0.12], [1.62, -0.12], [1.66, 0.08], [1.5, 0.24], [0.7, 0.34], [-1.5, 0.36], [-1.66, 0.2]], 1.3), BODY, [0, 0, 0]),
      part(side([[-1.2, 0.36], [0.72, 0.36], [0.18, 0.76], [-0.78, 0.78]], 1.08), DARK, [0, 0.75, 0]),
      part(side([[-0.8, 0.785], [0.2, 0.765], [0.16, 0.82], [-0.76, 0.84]], 1.0), COPPER, [0, 1.15, 0]),
      part(side([[0.78, 0.35], [1.46, 0.26], [1.46, 0.3], [0.78, 0.39]], 1.1), COPPER, [0.35, 0.5, 0]),
      part(side([[0.8, -0.05], [1.35, -0.05], [1.35, 0.2], [0.8, 0.24]], 0.6), PALE, [1.05, 0.12, 0]),
      part(side([[-1.4, -0.2], [1.4, -0.2], [1.4, -0.13], [-1.4, -0.13]], 0.9), DARK, [0, -0.5, 0]),
    ];
    for (const x of [-1.02, 1.04]) for (const s of [-1, 1]) {
      const wheel = (r, a, b) => prism(circle(r, x, 0.16), Math.min(s * a, s * b), Math.max(s * a, s * b), 'z');
      parts.push(part(wheel(0.32, 0.5, 0.7), DARK, [0, -0.12, s * 0.62]));
      parts.push(part(wheel(0.18, 0.7, 0.73), COPPER, [0, -0.12, s * 0.95]));
    }
    return parts;
  },

  gears() {
    const shift = (outline, x, z) => outline.map(([a, b]) => [a + x, b + z]);
    return [
      part(prism(cut(2.9, 1.9, 0.3), -0.42, -0.28), DARK, [0, -0.5, 0]),
      part(prism(circle(0.13, -0.52, 0), -0.28, 0.42), PALE, [0, 0.2, 0]),
      part(prism(circle(0.13, 0.74, 0), -0.28, 0.42), PALE, [0, 0.2, 0]),
      part(prism(shift(gear(16, 0.66, 0.82), -0.52, 0), -0.16, 0.08), BODY, [0, 0.55, 0], { spin: 0.12, at: [-0.52, 0, 0] }),
      part(prism(shift(gear(10, 0.4, 0.56), 0.74, 0), -0.16, 0.08), COPPER, [0, 0.55, 0], { spin: -0.192, at: [0.74, 0, 0] }),
      part(prism(circle(0.28, -0.52, 0), 0.08, 0.2), PALE, [0, 0.95, 0]),
      part(prism(circle(0.22, 0.74, 0), 0.08, 0.2), PALE, [0, 0.95, 0]),
    ];
  },

  chat() {
    const bubble = (w, h, x, y, z0, z1) => prism(cut(w, h, 0.18).map(([a, b]) => [a + x, b - y]), z0, z1, 'z');
    const parts = [
      part(bubble(1.9, 1.1, -0.25, 0.42, -0.3, -0.08), BODY, [-0.3, 0.3, -0.7]),
      part(prism([[-0.95, 0.1], [-0.55, 0.1], [-1.0, 0.5]], -0.3, -0.08, 'z'), BODY, [-0.3, 0.3, -0.7]),
      part(bubble(1.5, 0.8, 0.5, -0.5, 0.08, 0.3), COPPER, [0.3, -0.3, 0.6]),
      part(prism([[0.75, 0.88], [1.1, 0.88], [1.15, 1.2]], 0.08, 0.3, 'z'), COPPER, [0.3, -0.3, 0.6]),
    ];
    for (const [i, w] of [[0, 1.3], [1, 1.0], [2, 0.7]])
      parts.push(part(prism(rect(w, 0.09, -0.25 - (1.3 - w) / 2, -0.66 + i * 0.24), -0.08, -0.03, 'z'), PALE, [-0.3, 0.3, -0.25]));
    for (const x of [0.15, 0.5, 0.85])
      parts.push(part(prism(circle(0.085, x, 0.5), 0.3, 0.36, 'z'), DARK, [0.3, -0.3, 1.0]));
    return parts;
  },
};

// ---------- viewer ----------
const VERT = `
attribute vec3 aP, aN;
uniform vec3 uAt, uAway; uniform mat3 uView; uniform vec2 uSpin, uScale, uShift; uniform float uOpen;
varying float vL;
vec3 spin(vec3 p){ return vec3(uSpin.x*p.x+uSpin.y*p.z, p.y, uSpin.x*p.z-uSpin.y*p.x); }
void main(){
  vec3 v = uView * (spin(aP - uAt) + uAt + uAway * uOpen);
  vec3 n = uView * spin(aN);
  vL = 0.42 + 0.5*max(dot(n, normalize(vec3(-0.4,0.75,0.55))),0.0) + 0.22*max(dot(n, normalize(vec3(0.9,-0.1,0.3))),0.0);
  float w = 9.0 - v.z;
  gl_Position = vec4(v.xy*uScale + uShift*w, 1.105*w - 2.1, w);
}`;
const FRAG = `
precision mediump float; varying float vL; uniform vec3 uColor; uniform float uFlat;
void main(){ gl_FragColor = vec4(uColor * mix(vL, 1.0, uFlat), 1.0); }`;

const calm = matchMedia('(prefers-reduced-motion: reduce)');

class Viewer {
  constructor(canvas, name) {
    this.canvas = canvas;
    this.yaw = -0.6; this.pitch = 0.5;
    this.open = 0; this.target = 0;
    this.push = 0;                       // leftover turning speed after a drag
    this.shift = [0, 0]; this.zoom = 1;
    // Building: while `building` is on, the groups in `placed` snap into position.
    this.building = false; this.placed = new Set(); this.hover = null;
    // Flying: where the drone is, where it's going, and how far it may go [left, right, bottom, top].
    this.flying = false; this.air = [0, 0]; this.goal = [0, 0]; this.lean = 0; this.size = 1; this.range = [-0.5, 0.5, -0.4, 0.4];
    this.time = 0; this.visible = false; this.dirty = true;
    const gl = this.gl = canvas.getContext('webgl', { antialias: true, alpha: true });
    if (!gl) { canvas.hidden = true; return; }
    this.setup();
    this.load(name);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); this.load(this.name); });
    this.drag();
    new ResizeObserver(() => { this.dirty = true; this.wake(); }).observe(canvas);
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.wake(); }).observe(canvas);
  }

  setup() {
    const gl = this.gl, prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
    }
    gl.bindAttribLocation(prog, 0, 'aP'); gl.bindAttribLocation(prog, 1, 'aN');
    gl.linkProgram(prog); gl.useProgram(prog);
    this.u = {};
    for (const k of ['uAt', 'uAway', 'uView', 'uSpin', 'uScale', 'uShift', 'uOpen', 'uColor', 'uFlat']) this.u[k] = gl.getUniformLocation(prog, k);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
    gl.enableVertexAttribArray(0);
    this.parts = [];
  }

  load(name) {
    const gl = this.gl;
    if (!gl || !MODELS[name]) return;
    this.name = name;
    for (const p of this.parts) for (const b of [p.pos, p.nor, p.edges]) gl.deleteBuffer(b);
    const buffer = (data) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      return b;
    };
    this.parts = MODELS[name]().map((p) => ({
      ...p, open: this.open, count: p.mesh.pos.length / 3, lines: p.mesh.edges.length / 3,
      pos: buffer(p.mesh.pos), nor: buffer(p.mesh.nor), edges: buffer(p.mesh.edges),
    }));
    this.dirty = true; this.wake();
  }

  // Switch models: the new one arrives in pieces and puts itself together.
  swap(name) {
    if (name === this.name || !this.gl) return;
    this.load(name);
    if (!calm.matches) this.parts.forEach((p) => { p.open = 1.3; });
    this.wake();
  }

  explode(amount) { this.target = amount; this.wake(); }

  drag() {
    const c = this.canvas;
    if (c.dataset.fixed !== undefined) return;
    let last = null;
    c.addEventListener('pointerdown', (e) => { last = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); this.held = true; });
    c.addEventListener('pointermove', (e) => {
      if (!last) return;
      const dx = e.clientX - last[0], dy = e.clientY - last[1];
      last = [e.clientX, e.clientY];
      this.push = dx * 0.008;
      this.yaw += this.push;
      this.pitch = Math.max(-0.5, Math.min(1.3, this.pitch + dy * 0.006));
      this.dirty = true; this.wake();
    });
    const end = () => { last = null; this.held = false; };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    let down = [0, 0];
    c.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    c.addEventListener('click', (e) => {
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; // that was a drag
      if (this.building && !this.flying) { const hit = this.pick(e); if (hit) this.onpart?.(hit); }
      else if (this.flying) this.flyTo(e);
    });
    c.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || last) return;
      this.hover = this.building && !this.flying ? this.pick(e) : null;
      c.classList.toggle('pointing', !!this.hover);
    });
    c.addEventListener('pointerleave', () => { this.hover = null; });
    c.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[e.key];
      if (!step) return;
      e.preventDefault();
      this.yaw += step[0]; this.pitch = Math.max(-0.5, Math.min(1.3, this.pitch + step[1]));
      this.dirty = true; this.wake();
    });
  }

  flyTo(e) {
    const r = this.canvas.getBoundingClientRect(), [l, rt, b, t] = this.range;
    this.goal = [
      Math.max(l, Math.min(rt, ((e.clientX - r.left) / r.width) * 2 - 1)) - this.shift[0],
      Math.max(b, Math.min(t, 1 - ((e.clientY - r.top) / r.height) * 2)) - this.shift[1],
    ];
    this.wake();
  }

  // Which loose group is under the pointer? Draws each part in its own flat colour and reads it back.
  pick(e) {
    const { gl, canvas: c } = this;
    if (!gl || this.lost) return null;
    this.draw(true);
    const box = c.getBoundingClientRect(), k = c.width / box.width, size = Math.round(20 * k) | 1, half = size >> 1;
    const x = Math.round((e.clientX - box.left) * k), y = c.height - Math.round((e.clientY - box.top) * k);
    const px = new Uint8Array(size * size * 4);
    gl.readPixels(x - half, y - half, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px);
    this.draw();
    let best = null, near = Infinity;
    for (let i = 0; i < size * size; i++) {
      const group = this.parts[Math.round(px[i * 4] / 8) - 1]?.group;
      const d = Math.hypot((i % size) - half, Math.floor(i / size) - half);
      if (group && !this.placed.has(group) && d < near) { near = d; best = group; }
    }
    return best;
  }

  wake() {
    if (this.frame || !this.visible || !this.gl) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  tick(now) {
    this.frame = 0;
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    const ease = (from, to, speed) => (Math.abs(to - from) < 0.001 || calm.matches ? to : from + (to - from) * (1 - Math.exp(-speed * dt)));
    this.size = ease(this.size, this.flying ? 0.55 : 1, 3);
    let sum = 0;
    for (const p of this.parts) {
      p.open = ease(p.open, this.building && this.placed.has(p.group) ? 0 : this.target, 6);
      sum += p.open;
    }
    this.open = sum / this.parts.length;
    if (!calm.matches) {
      this.time += dt * (this.flying ? 4 : 1);
      const turn = this.hover ? 0 : this.building ? 0.06 : 0.16;
      if (!this.held) { this.push *= Math.exp(-3 * dt); this.yaw += this.push + dt * turn; }
      // Flying: chase the goal and lean into the turn. Not flying: settle back home.
      const to = this.flying ? this.goal : [0, 0], x = this.air[0];
      this.air = [ease(x, to[0], 2.6), ease(this.air[1], to[1] + (this.flying ? Math.sin(now / 420) * 0.02 : 0), 2.6)];
      this.lean = ease(this.lean, Math.max(-0.5, Math.min(0.5, ((x - this.air[0]) / (dt || 1)) * 0.45)), 7);
    }
    this.draw();
    this.dirty = false;
    if (this.visible && !this.lost && !calm.matches) this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  draw(ids) {
    const { gl, u, canvas: c } = this;
    if (this.lost) return;
    const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
    if (!w || !h) return;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // Pull back a little as it opens, so the parts stay in frame.
    const s = (3.9 * this.zoom * this.size * Math.min(w, h * 1.15)) / (1 + 0.38 * this.open);
    gl.uniform2f(u.uScale, s / w, s / h);
    gl.uniform2f(u.uShift, this.shift[0] + this.air[0], this.shift[1] + this.air[1]);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const cl = Math.cos(this.lean), sl = Math.sin(this.lean);
    gl.uniformMatrix3fv(u.uView, false, [
      cl * cy - sl * sp * sy, sl * cy + cl * sp * sy, -cp * sy,
      -sl * cp, cl * cp, sp,
      cl * sy + sl * sp * cy, sl * sy - cl * sp * cy, cp * cy,
    ]);
    this.parts.forEach((p, i) => {
      const a = (p.spin || 0) * this.time * 5, at = p.at || [0, 0, 0];
      gl.uniform2f(u.uSpin, Math.cos(a), Math.sin(a));
      gl.uniform3fv(u.uAt, at); gl.uniform3fv(u.uAway, p.away);
      const lit = p.group && p.group === this.hover;
      const color = ids ? [((i + 1) * 8) / 255, 0, 0] : lit ? p.color.map((v) => v * 0.6 + 0.4) : p.color;
      gl.uniform1f(u.uOpen, p.open);
      gl.uniform3fv(u.uColor, color); gl.uniform1f(u.uFlat, ids ? 1 : 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, p.pos); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(1);
      gl.bindBuffer(gl.ARRAY_BUFFER, p.nor); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, p.count);
      if (ids) return;
      gl.disableVertexAttribArray(1); gl.vertexAttrib3f(1, 0, 1, 0);
      gl.uniform3fv(u.uColor, color.map((v) => Math.min(1, v * 1.15 + 0.14))); gl.uniform1f(u.uFlat, 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, p.edges); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.LINES, 0, p.lines);
    });
  }
}
