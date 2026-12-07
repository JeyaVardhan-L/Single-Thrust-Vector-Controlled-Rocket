// Line drawings and scroll motion for the content pages. No libraries, nothing runs while the page is idle.
const here = document.currentScript.src;
const art = new URL('../assets/art/', here).href;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function load(box) {
  return fetch(art + box.dataset.art + '.svg').then((r) => r.text()).then((svg) => {
    box.insertAdjacentHTML('beforeend', svg);
    requestAnimationFrame(() => box.classList.add('in'));
  });
}

addEventListener('DOMContentLoaded', () => {
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      seen.unobserve(e.target);
      if (e.target.dataset.art) load(e.target); else e.target.classList.add('in');
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('[data-art], .reveal').forEach((el) => {
    if (reduced) el.classList.add('still');
    seen.observe(el);
  });
});
