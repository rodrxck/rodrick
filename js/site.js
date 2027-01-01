/* Everything that moves or responds on the site. The pages still read fine without it. */
const $$ = (q, root = document) => [...root.querySelectorAll(q)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ---------- 3D models ----------
const viewers = new Map($$('canvas.model').map((c) => [c, new Viewer(c, c.dataset.model)]));

// Portfolio: pointing at (or tabbing to) a project shows its model.
const picker = document.querySelector('.picker');
if (picker) {
  const viewer = viewers.get(picker.querySelector('canvas')), links = $$('a[data-model]', picker);
  const show = (link) => {
    if (link.classList.contains('on')) return;
    links.forEach((l) => l.classList.toggle('on', l === link));
    viewer.swap(link.dataset.model);
  };
  for (const link of links) {
    link.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && show(link));
    link.addEventListener('focus', () => show(link));
  }
  // Touch screens have no hover, so the model follows the project you've scrolled to.
  if (!matchMedia('(hover: hover)').matches) {
    addEventListener('scroll', () => {
      const line = innerHeight * 0.62;
      const near = (l) => { const r = l.getBoundingClientRect(); return Math.abs((r.top + r.bottom) / 2 - line); };
      show(links.reduce((a, b) => (near(b) < near(a) ? b : a)));
    }, { passive: true });
  }
}

// ---------- menu: a soft highlight that slides to the link you point at ----------
const menu = document.querySelector('.top nav');
for (const a of $$('a', menu)) {
  const slide = () => {
    menu.style.setProperty('--x', `${a.offsetLeft}px`);
    menu.style.setProperty('--w', `${a.offsetWidth}px`);
  };
  a.addEventListener('pointerenter', slide);
  a.addEventListener('focus', slide);
}

// Mark the section being read.
const spots = $$('main > [id]').map((s) => [s, menu.querySelector(`a[href="#${s.id}"]`)]).filter(([, a]) => a);
function markSection() {
  let now = spots[0];
  for (const s of spots) if (s[0].getBoundingClientRect().top < innerHeight * 0.45) now = s;
  for (const [, a] of spots) a === now[1] ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
}

// ---------- scrolling ----------
const layers = $$('.traces i'), speeds = [0.12, 0.3], offset = [[0, 0], [0, 0]];
const path = document.querySelector('.path'), depths = $$('[data-depth]').map((el) => ({ el, by: +el.dataset.depth }));
const slides = $$('[data-slide]').map((el) => ({ el, by: +el.dataset.slide }));

// Text that appears word by word as you scroll to it.
const passages = $$('[data-words]').map((el) => {
  const words = el.textContent.trim().split(/\s+/).map((w) => Object.assign(document.createElement('span'), { className: 'word', textContent: w }));
  el.replaceChildren(...words.flatMap((w) => [w, ' ']));
  return { el, words };
});
const header = document.querySelector('.top');
let mouse = 0, sway = 0, queued = false;

function onScroll() {
  queued = false;
  const y = scrollY, vh = innerHeight;
  if (spots.length) markSection();
  header.classList.toggle('clear', !!document.querySelector('.hello') && y < vh * 0.25);
  if (!calm.matches) {
    sway += (mouse - sway) * 0.08;
    layers.forEach((l, i) => { offset[i] = [sway * (i + 1) * -14, -((y * speeds[i]) % 1200)]; l.style.transform = `translate3d(${offset[i][0]}px, ${offset[i][1]}px, 0)`; });
    // Parallax: things near you move faster than things far away.
    for (const d of depths) {
      const r = d.el.parentElement.getBoundingClientRect();
      d.el.style.translate = `0 ${(clamp((r.top + r.height / 2 - vh / 2) / ((vh + r.height) / 2), -1, 1) * d.by * r.height).toFixed(1)}px`;
    }
    if (y < vh * 1.2) for (const s of slides) s.el.style.translate = `0 ${(y * s.by).toFixed(1)}px`;
    const left = document.documentElement.scrollHeight - vh - y; // how much further the page can scroll
    for (const { el, words } of passages) {
      const top = el.getBoundingClientRect().top;
      // Starts near the bottom edge, and is done by mid-screen (or by the end of the page).
      const from = vh * 0.95, to = Math.min(from - 1, Math.max(vh * 0.58, top - left + 40));
      const p = clamp((from - top) / (from - to)) * (words.length + 5);
      words.forEach((w, n) => w.style.setProperty('--in', clamp((p - n) / 5).toFixed(3)));
    }
    if (Math.abs(mouse - sway) > 0.01) queue();
  }
  if (path) {
    const r = path.getBoundingClientRect();
    path.style.setProperty('--done', calm.matches ? 1 : clamp((vh * 0.7 - r.top) / r.height));
  }
}
function queue() { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { mouse = (e.clientX / innerWidth) * 2 - 1; queue(); } }, { passive: true });
onScroll();

const seen = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
}, { rootMargin: '0px 0px -8% 0px' });
$$('.rise').forEach((el) => seen.observe(el));

// ---------- the light: it rides with the drone, then follows the mouse further down ----------
const hello = document.querySelector('.hello'), drone = hello && viewers.get(hello.querySelector('canvas'));
const traces = document.querySelector('.traces'), title = hello?.querySelector('h1');
const glow = document.createElement('div'), beam = document.createElement('div'), lit = document.createElement('i'), dust = document.createElement('canvas');
glow.className = 'glow'; beam.className = 'beam'; dust.className = 'dust';
beam.append(lit); traces.append(glow, beam, dust);

const light = { x: innerWidth * 0.72, y: innerHeight * 0.32 }, pointer = { x: light.x, y: light.y };
const narrow = () => innerWidth <= 832;
const home = () => (narrow() ? [0.66, 0.27] : [0.76, 0.27]);
let touched = -1e9; // when the visitor last steered

if (drone) {
  drone.goal = home(); drone.at = home();
  const steer = (e) => {
    const r = hello.getBoundingClientRect();
    if (e.clientY > r.bottom) return;
    // Hover just above the pointer, so it never sits on what you're pointing at.
    drone.goal = [clamp(e.clientX / r.width, 0.06, 0.94), clamp((e.clientY - r.top) / r.height - 0.1, 0.1, 0.9)];
    touched = performance.now();
  };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') steer(e); }, { passive: true });
  hello.addEventListener('click', steer); // touch: it flies to where you tap
}
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { pointer.x = e.clientX; pointer.y = e.clientY; } }, { passive: true });

const motes = Array.from({ length: 70 }, () => ({
  x: Math.random(), y: Math.random(), r: 0.5 + Math.random() * 1.3, near: 0.3 + Math.random() * 0.7, sway: Math.random() * 6.3,
}));
function drawDust(t, dt) {
  const w = innerWidth, h = innerHeight, g = dust.getContext('2d');
  if (dust.width !== w || dust.height !== h) { dust.width = w; dust.height = h; }
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#ffe2cc';
  const count = narrow() ? 35 : motes.length;
  for (const m of motes.slice(0, count)) {
    m.y = (m.y - dt * 0.012 * m.near + 1) % 1;
    const x = ((m.x + Math.sin(t * 0.22 + m.sway) * 0.02 + 1) % 1) * w, y = (((m.y - scrollY * 0.00025 * m.near) % 1) + 1) % 1 * h;
    const d = Math.hypot(x - light.x, y - light.y) / 420;
    g.globalAlpha = 0.07 + 0.6 * m.near * Math.max(0, 1 - d) ** 1.5;
    g.beginPath(); g.arc(x, y, m.r, 0, 6.3); g.fill();
  }
}

let before = performance.now();
function ambiance(now) {
  const dt = Math.min((now - before) / 1000, 0.05);
  before = now;
  const r = hello?.getBoundingClientRect(), riding = drone && r.bottom > innerHeight * 0.35;
  if (drone && !drone.pilot && now - touched > 5000) {
    // Nobody steering: wander slowly around the open space above the name.
    const [x, y] = home(), t = now / 1000;
    drone.goal = calm.matches ? [x, y] : [x + Math.sin(t * 0.42) * (narrow() ? 0.16 : 0.14), y + Math.sin(t * 0.67) * 0.06];
  }
  if (drone) drone.full = narrow() ? 0.46 : 0.36;
  const to = riding ? { x: drone.at[0] * r.width, y: drone.at[1] * r.height + r.top + scrollY * 0.25 } : pointer;
  const k = calm.matches ? 1 : 1 - Math.exp(-(riding ? 14 : 4) * dt);
  light.x += (to.x - light.x) * k; light.y += (to.y - light.y) * k;
  glow.style.transform = beam.style.transform = `translate3d(${light.x}px, ${light.y}px, 0)`;
  lit.style.transform = `translate3d(${offset[1][0] - light.x}px, ${offset[1][1] - light.y}px, 0)`;
  if (riding) {
    const b = title.getBoundingClientRect();
    title.style.setProperty('--lx', `${(light.x - b.left).toFixed(0)}px`);
    title.style.setProperty('--ly', `${(light.y - b.top).toFixed(0)}px`);
  }
  drawDust(now / 1000, calm.matches ? 0 : dt);
  if (!calm.matches) requestAnimationFrame(ambiance);
}
requestAnimationFrame(ambiance);
if (calm.matches) for (const e of ['scroll', 'resize']) addEventListener(e, () => requestAnimationFrame(ambiance), { passive: true });

// ---------- the opening: the drone flies past and lights up the name ----------
const root = document.documentElement;
if (drone && root.classList.contains('intro')) {
  const LENGTH = 2900, WAIT = 350, stops = [[-0.2, 0.74], [0.46, 0.8], [1.3, 0.5], home()];
  let start = 0, reach = -1;
  const finish = () => {
    if (!drone.pilot) return;
    drone.pilot = null; drone.goal = home();
    root.classList.remove('intro');
    title.style.removeProperty('--sweep');
  };
  const where = () => {
    const p = clamp((performance.now() - start - WAIT) / LENGTH), t = p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2, u = 1 - t;
    const mix = (i) => u ** 3 * stops[0][i] + 3 * u * u * t * stops[1][i] + 3 * u * t * t * stops[2][i] + t ** 3 * stops[3][i];
    return [mix(0), mix(1), p];
  };
  drone.pilot = () => where().slice(0, 2);
  drone.at = stops[0].slice(); drone.size = 0.16;
  light.x = innerWidth * -0.2; light.y = innerHeight * 0.74;
  const step = () => {
    if (!drone.pilot) return;
    const [x, , p] = where(), b = title.getBoundingClientRect();
    reach = Math.max(reach, x + clamp((p - 0.6) / 0.25) * 0.5);
    title.style.setProperty('--sweep', `${(reach * innerWidth - b.left).toFixed(0)}px`);
    if (p > 0.68) root.classList.add('lights'); // the menu and the line under the name follow
    p < 1 ? requestAnimationFrame(step) : finish();
  };
  document.fonts.ready.then(() => { start = performance.now(); step(); });
  start = performance.now() + 1e6; // wait at the start until the font is ready
  for (const e of ['scroll', 'keydown', 'pointerdown']) addEventListener(e, finish, { once: true, passive: true });
} else root.classList.remove('intro');

// ---------- contact: copy buttons ----------
for (const b of $$('[data-copy]')) {
  b.addEventListener('click', async () => {
    const label = b.textContent;
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; }
    catch { b.textContent = 'Select it to copy'; }
    setTimeout(() => { b.textContent = label; }, 1800);
  });
}
