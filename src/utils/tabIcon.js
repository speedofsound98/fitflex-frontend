// Swap the browser tab icon, returning a function that puts the site's icons back.
export function setTabIcon(href) {
  const links = [...document.querySelectorAll('link[rel="icon"]')];
  const saved = links.map((l) => [l, l.getAttribute('href'), l.getAttribute('type')]);
  const own = document.createElement('link');
  own.rel = 'icon';
  own.type = 'image/svg+xml';
  own.href = href;
  // Browsers pick among all icon links; keep only ours while it's set.
  links.forEach((l) => l.remove());
  document.head.appendChild(own);
  return () => {
    own.remove();
    for (const [l] of saved) document.head.appendChild(l);
  };
}
