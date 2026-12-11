// 3D tilt + moving shine on any element with class "tilt" (cards). One listener for the whole page.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function enableTilt(root = document) {
  let current = null;
  root.addEventListener('pointermove', e => {
    if (reduced.matches || e.pointerType === 'touch') return;
    const el = e.target.closest?.('.tilt');
    if (current && current !== el) reset(current);
    current = el;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.classList.add('live');
    el.style.setProperty('--ry', ((x - 0.5) * 22).toFixed(1) + 'deg');
    el.style.setProperty('--rx', ((0.5 - y) * 18).toFixed(1) + 'deg');
    el.style.setProperty('--mx', (x * 100).toFixed(0) + '%');
    el.style.setProperty('--my', (y * 100).toFixed(0) + '%');
  });
  root.addEventListener('pointerleave', () => current && reset(current), true);
  function reset(el) {
    el.classList.remove('live');
    el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--mx', '50%'); el.style.setProperty('--my', '30%');
  }
}
