const $ = id => document.getElementById(id), store = chrome.storage.local;
const words = { danger: 'This looks like phishing', careful: 'Be careful with this one', quiet: 'No clear warning signs' };
let watch = [];
function show() {
  const value = $('link').value.trim(), r = value && Jaal.check(value, { watch });
  $('verdict').className = r?.verdict ?? '';
  $('verdict').textContent = r ? words[r.verdict] : value ? 'That isn’t a web link' : 'Paste a link';
  $('site').textContent = r?.site ? `It belongs to ${r.site}.` : '';
  $('why').replaceChildren(...(r?.findings ?? []).map(f => Object.assign(document.createElement('li'), { textContent: `${f.title}.` })));
}
async function start() {
  const s = await store.get({ brands: null, trusted: [] });
  $('brands').value = s.brands ?? JAAL_BRANDS; watch = Jaal.parseWatch($('brands').value);
  $('count').textContent = s.trusted.length ? `${s.trusted.length} saved.` : 'None yet.'; $('forget').disabled = !s.trusted.length;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (/^https?:/.test(tab?.url ?? '')) $('link').value = tab.url;
  show();
}
$('link').addEventListener('input', show);
$('brands').addEventListener('input', () => { watch = Jaal.parseWatch($('brands').value); store.set({ brands: $('brands').value }); show(); });
$('restore').addEventListener('click', () => store.remove('brands').then(start));
$('forget').addEventListener('click', () => store.set({ trusted: [] }).then(start));
start();
