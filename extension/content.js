// Runs on every page. Everything is decided here; nothing is sent anywhere.
(() => {
  const { check, siteOf, parseWatch } = globalThis.Jaal;
  let watch = parseWatch(globalThis.JAAL_BRANDS), trusted = new Set();
  const allowed = new Set(); // links you chose to open anyway, until the page closes
  const load = () => chrome.storage.local.get({ brands: null, trusted: [] }).then(s => { if (s.brands) watch = parseWatch(s.brands); trusted = new Set(s.trusted); }).catch(() => {});
  load(); chrome.storage.onChanged.addListener(load);

  const make = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  function box(tag) {
    const host = make('jaal-notice'), root = host.attachShadow({ mode: 'closed' }), style = make('style'), body = make(tag);
    style.textContent = `:host{all:initial}*{box-sizing:border-box}dialog,aside{font:16px/1.45 system-ui,sans-serif;color:#062f33;background:#fff;border:0;border-top:10px solid #ff4d4d;border-radius:4px;padding:20px 22px;max-width:min(460px,calc(100vw - 32px));box-shadow:0 12px 40px rgb(0 30 35/.45)}
dialog::backdrop{background:rgb(0 40 45/.72)}aside{position:fixed;right:16px;bottom:16px;z-index:2147483647}aside.calm{border-color:#00a39b}
h2{font-size:22px;line-height:1.2;margin:0 0 8px}p{margin:0 0 8px;overflow-wrap:anywhere}b{font-weight:700}ul{margin:0 0 14px;padding-left:18px}li{margin-bottom:4px;overflow-wrap:anywhere}
div{display:flex;flex-wrap:wrap;gap:8px}button{min-height:44px;padding:8px 14px;font:600 16px system-ui,sans-serif;border:2px solid #062f33;border-radius:4px;background:#fff;color:#062f33;cursor:pointer}button.main{background:#062f33;color:#fff}button:focus-visible{outline:3px solid #ff4d4d;outline-offset:2px}`;
    root.append(style, body); document.documentElement.append(host);
    return { body, close: () => host.remove() };
  }
  const reasons = r => { const ul = make('ul'); r.findings.filter(f => f.level !== 'low').slice(0, 4).forEach(f => ul.append(make('li', `${f.title}.`))); return ul; };
  const button = (text, run, cls) => { const b = make('button', text, cls); b.addEventListener('click', e => { if (e.isTrusted) run(); }); return b; };

  /* Stop dangerous links before they open */
  const onClick = e => {
    if (!e.isTrusted || e.button > 1) return;
    const a = e.composedPath().find(n => n instanceof Element && n.matches('a[href],area[href]'));
    if (!a) return;
    const href = typeof a.href === 'string' ? a.href : a.href?.baseVal ?? '';
    if (/^javascript:/i.test(href)) return; // ordinary pages use these for buttons
    const r = check(href, { watch, text: a.textContent ?? '' });
    if (!r || r.verdict !== 'danger' || trusted.has(r.site) || allowed.has(r.url) || r.site === siteOf(location.hostname)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const { body, close } = box('dialog'), row = make('div'), place = make('p', 'It opens ');
    place.append(make('b', r.shown), '.');
    row.append(button('Stay here', close, 'main'), button('Open anyway', () => { allowed.add(r.url); close(); if (e.button === 1 || e.ctrlKey || e.metaKey || a.target === '_blank') window.open(r.url, '_blank', 'noopener'); else location.assign(r.url); }));
    body.append(make('h2', 'This link looks like phishing'), place, reasons(r), row);
    body.addEventListener('close', close); body.showModal();
  };
  document.addEventListener('click', onClick, true); document.addEventListener('auxclick', onClick, true);

  /* Name the site before a password is typed. This helps even when the rules miss something. */
  let told = false;
  document.addEventListener('focusin', e => {
    const field = e.composedPath()[0];
    if (told || !(field instanceof HTMLInputElement) || field.type !== 'password') return;
    const r = check(location.href, { watch }); if (!r) return;
    const known = watch.some(w => siteOf(w.domain) === r.site);
    if ((known || trusted.has(r.site)) && r.verdict !== 'danger') return;
    told = true;
    const { body, close } = box('aside'), row = make('div'), place = make('p', 'You’re about to type a password on '), bad = r.verdict !== 'quiet';
    body.setAttribute('role', 'alert'); if (!bad) body.className = 'calm';
    place.append(make('b', r.site), '.');
    const trust = button('Yes, I know this site', () => { trusted.add(r.site); chrome.storage.local.set({ trusted: [...trusted].slice(-2000) }); close(); });
    row.append(...(bad ? [button('Close', close, 'main'), trust] : [trust, button('Close', close)]));
    body.append(make('h2', bad ? 'Don’t type your password yet' : 'Is this the site you meant?'), place, ...(bad ? [reasons(r)] : []), row);
  }, true);
})();
