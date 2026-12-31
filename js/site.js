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

// ---------- scrolling ----------
const layers = $$('.traces i'), speeds = [0.12, 0.3];
const build = document.querySelector('.build'), drone = build && viewers.get(build.querySelector('canvas'));
const path = document.querySelector('.path'), drift = $$('[data-drift]');
let mouse = 0, sway = 0, queued = false;

function onScroll() {
  queued = false;
  const y = scrollY, vh = innerHeight;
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
    drone.shift = wide ? [0.47, -0.06] : [0, 0.34];
    drone.zoom = wide ? 0.98 : 0.92;
    // 0 at the top, fully apart at the third panel, back together for the last one.
    const p = clamp(y / (build.offsetHeight - vh)) * 3;
    drone.explode(p < 2.1 ? clamp((p - 0.1) / 1.5) : clamp(1 - (p - 2.1) / 0.8));
    drone.dirty = true;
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
