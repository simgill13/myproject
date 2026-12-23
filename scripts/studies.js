// The article and its scenarios are usable without motion or JavaScript.
(() => {
  const art = document.querySelector('.study-art');
  const motion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  function reset() {
    art.style.removeProperty('--rx');
    art.style.removeProperty('--ry');
  }
  art.addEventListener('pointermove', (event) => {
    if (!motion.matches) return;
    const box = art.getBoundingClientRect();
    art.style.setProperty('--rx', (0.5 - (event.clientY - box.top) / box.height) * 16 + 'deg');
    art.style.setProperty('--ry', ((event.clientX - box.left) / box.width - 0.5) * 20 + 'deg');
  });
  art.addEventListener('pointerleave', reset);
  motion.addEventListener('change', reset);
})();
