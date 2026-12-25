// Demo-only helpers: copy buttons, and a small bar to switch design and theme.
{
  const root = document.documentElement;
  const q = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : q.matches);

  for (const b of document.querySelectorAll('[data-copy]')) {
    const label = b.textContent;
    b.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent.trim());
        b.textContent = 'Copied';
      } catch {
        b.textContent = 'Select and copy';
      }
      setTimeout(() => (b.textContent = label), 1600);
    });
  }

  // The overview page tells its previews which theme to show.
  addEventListener('message', (e) => {
    if (e.source === parent && ['light', 'dark'].includes(e.data)) root.dataset.theme = e.data;
  });

  if (window.top === window || !location.hash.includes('embed')) {
    const pages = [['index.html', 'All'], ['motion.html', 'Motion'], ['tick.html', 'Tick'], ['plain.html', 'Plain'], ['before-after.html', 'Before']];
    const here = location.pathname.split('/').pop() || 'index.html';
    const bar = document.createElement('nav');
    bar.className = 'demobar';
    bar.setAttribute('aria-label', 'Demo switcher');
    bar.innerHTML = pages.map(([h, t]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ''}>${t}</a>`).join('') + '<button type="button" id="theme"></button>';
    const css = document.createElement('style');
    css.textContent = `.demobar{align-items:center;position:fixed;z-index:9;bottom:14px;left:50%;transform:translateX(-50%);display:flex;padding:4px;border-radius:12px;background:#222;font:500 13px/1 system-ui,sans-serif;box-shadow:0 0 0 1px #ffffff26;max-width:calc(100vw - 16px)}
.demobar a,.demobar button{display:block;padding:11px;margin:0;min-height:0;line-height:1.2;border:0;border-radius:8px;background:none;color:#c9c9c9;font:inherit;text-decoration:none;white-space:nowrap;cursor:pointer}
.demobar a:hover,.demobar button:hover{color:#fff}.demobar [aria-current]{background:#444;color:#fff}.demobar :focus-visible{outline:2px solid #fff}
@media(max-width:420px){.demobar a,.demobar button{padding:11px 8px}}
body{padding-bottom:76px}`;
    document.head.append(css);
    document.body.append(bar);
    const t = document.getElementById('theme');
    const name = () => (t.textContent = isDark() ? 'Light' : 'Dark');
    t.addEventListener('click', () => { root.dataset.theme = isDark() ? 'light' : 'dark'; name(); });
    name();
  }
}
