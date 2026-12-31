/* Everything that moves or responds on the site. The pages still read fine without it. */
const $$ = (q, root = document) => [...root.querySelectorAll(q)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ---------- 3D models ----------
const viewers = new Map($$('canvas.model').map((c) => [c, new Viewer(c, c.dataset.model)]));

for (const slider of $$('[data-explode]')) {
  const viewer = viewers.get(document.getElementById(slider.dataset.explode));
  slider.addEventListener('input', () => viewer.explode(slider.value / 100));
}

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

// ---------- build the drone ----------
const PARTS = new Map(Object.entries({
  arms: 'Arms. They hold the motors away from the body, so they need to be stiff and light.',
  motors: 'Motors. Two turn one way and two turn the other, which keeps the drone from spinning.',
  props: 'Propellers. They push air down to lift the drone.',
  battery: 'Battery. It’s the heaviest part, so it sits in the middle.',
  controller: 'Flight controller. It reads the sensors and adjusts each motor many times a second.',
  camera: 'Camera. It faces forward so the pilot can see.',
  top: 'Top plate. It protects the electronics and stiffens the frame.',
}));
const note = document.getElementById('build-note'), partButtons = $$('[data-part]'), reset = document.getElementById('build-reset');
const intro = note?.textContent;
function place(group, viewer) {
  if (group) viewer.placed.has(group) ? viewer.placed.delete(group) : viewer.placed.add(group);
  else viewer.placed.clear();
  const done = viewer.placed.size === PARTS.size;
  for (const b of partButtons) b.setAttribute('aria-pressed', viewer.placed.has(b.dataset.part));
  const steer = matchMedia('(hover: hover)').matches ? 'Move your mouse to fly it.' : 'Tap where you want it to go.';
  note.textContent = done ? (calm.matches ? 'That’s all seven. Nice work.' : `It flies! ${steer}`)
    : group && viewer.placed.has(group) ? PARTS.get(group) : intro;
  reset.hidden = !viewer.placed.size;
  viewer.goal = [0, 0.12];
  viewer.hover = null;
  viewer.wake();
  queue();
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
const layers = $$('.traces i'), speeds = [0.12, 0.3];
const build = document.querySelector('.build'), drone = build && viewers.get(build.querySelector('canvas'));
const path = document.querySelector('.path'), drift = $$('[data-drift]');
if (drone) {
  drone.onpart = (group) => place(group, drone);
  for (const b of partButtons) {
    b.addEventListener('click', () => place(b.dataset.part, drone));
    b.addEventListener('pointerenter', () => { if (!drone.flying) drone.hover = b.dataset.part; });
    b.addEventListener('pointerleave', () => { drone.hover = null; });
  }
  reset.addEventListener('click', () => { place(null, drone); partButtons[0].focus(); });
  addEventListener('pointermove', (e) => { if (drone.flying && e.pointerType === 'mouse') drone.flyTo(e); }, { passive: true });
}
let mouse = 0, sway = 0, queued = false;

function onScroll() {
  queued = false;
  const y = scrollY, vh = innerHeight;
  if (spots.length) markSection();
  if (!calm.matches) {
    sway += (mouse - sway) * 0.08;
    layers.forEach((l, i) => { l.style.transform = `translate3d(${sway * (i + 1) * -14}px, ${-((y * speeds[i]) % 1200)}px, 0)`; });
    for (const el of drift) {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--drift', `${((r.top + r.height / 2 - vh / 2) * 0.14).toFixed(1)}px`);
    }
    if (Math.abs(mouse - sway) > 0.01) queue();
  }
  if (drone) {
    const wide = innerWidth > 832;
    drone.shift = wide ? [0.47, -0.06] : [0, 0.36];
    drone.range = wide ? [-0.05, 0.75, -0.45, 0.6] : [-0.45, 0.45, 0.1, 0.55];
    drone.zoom = wide ? 0.98 : 0.92;
    // Whole at the top, fully apart by the third panel, then it's the visitor's turn.
    const p = y / vh;
    drone.explode(clamp((p - 0.1) / 1.5));
    drone.building = p > 2.5;
    drone.flying = drone.building && drone.placed.size === PARTS.size && !calm.matches;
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

// ---------- contact: copy buttons ----------
for (const b of $$('[data-copy]')) {
  b.addEventListener('click', async () => {
    const label = b.textContent;
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; }
    catch { b.textContent = 'Select it to copy'; }
    setTimeout(() => { b.textContent = label; }, 1800);
  });
}
