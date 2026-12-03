// A one-window hub: tabs that load the existing pages inside this page (their own header is hidden with ?embed).
export function hub(tabs, nav, frame) {
  const show = (i) => {
    [...nav.children].forEach((b, k) => b.classList.toggle('on', k === i));
    const [, url] = tabs[i];
    frame.src = url + (url.includes('?') ? '&' : '?') + 'embed';
    history.replaceState(null, '', '#' + i);
  };
  tabs.forEach(([label], i) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => show(i); nav.appendChild(b); });
  show(Math.min(tabs.length - 1, Math.max(0, +location.hash.slice(1) || 0)));
  window.__ready = true;
}
