<script>
  let { value = $bindable(0), children } = $props();
  let container = $state(null);

  $effect(() => {
    if (!container) return;
    const steps = Array.from(container.querySelectorAll('[data-step]'));
    if (!steps.length) return;

    const mq = window.matchMedia('(max-width: 900px)');
    let observer = null;
    const weights = new Map();

    const setup = () => {
      if (observer) observer.disconnect();
      weights.clear();

      // When stacked at <= 900px, the sticky figure covers the top of the screen,
      // so activate steps inside the band directly below the figure.
      const rootMargin = mq.matches ? '-46% 0px -22% 0px' : '-34% 0px -44% 0px';
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const idx = Number(entry.target.dataset.step);
            weights.set(idx, entry.isIntersecting ? Math.max(entry.intersectionRatio, 0.001) : 0);
          }
          let bestIdx = -1;
          let bestWeight = 0;
          for (const [idx, w] of weights) {
            if (w > bestWeight) {
              bestWeight = w;
              bestIdx = idx;
            }
          }
          if (bestIdx >= 0) {
            value = bestIdx;
          }
        },
        { rootMargin, threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] }
      );

      for (const el of steps) {
        observer.observe(el);
      }
    };

    setup();
    mq.addEventListener('change', setup);

    return () => {
      mq.removeEventListener('change', setup);
      if (observer) observer.disconnect();
    };
  });
</script>

<div class="scrolly-steps" bind:this={container}>
  {@render children()}
</div>
