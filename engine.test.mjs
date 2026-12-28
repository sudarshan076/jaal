import test from 'node:test';
import assert from 'node:assert/strict';
import './extension/brands.js';
import './extension/engine.js';
const { check, siteOf, parseWatch, toUnicode, defang } = globalThis.Jaal;
const watch = parseWatch(globalThis.JAAL_BRANDS);
const ids = (url, text) => check(url, { watch, text }).findings.map(f => f.id);
const verdict = url => check(url, { watch }).verdict;

test('finds the part of the address that decides where you go', () => {
  assert.equal(siteOf('mail.shop.co.uk'), 'shop.co.uk');
  assert.equal(siteOf('www.paypal.com.login.evil.ru'), 'evil.ru');
  assert.equal(siteOf('my-page.weebly.com'), 'my-page.weebly.com');
});
test('accepts links typed without https and rejects nonsense', () => {
  assert.equal(check('example.org/a', { watch }).host, 'example.org');
  assert.equal(check('not a link', { watch }), null);
  assert.equal(check('mailto:a@b.example', { watch }), null);
  assert.equal(check('', { watch }), null);
});
test('real sites raise nothing', () => {
  for (const u of ['https://www.paypal.com/signin', 'https://accounts.google.com/v3/signin?continue=https%3A%2F%2Fmail.google.com', 'https://www.spotify.com/', 'https://en.wikipedia.org/wiki/Phishing', 'https://github.com/login']) assert.deepEqual(ids(u), [], u);
});
test('reads international names', () => {
  assert.equal(toUnicode('xn--bcher-kva.example'), 'bücher.example');
  assert.equal(toUnicode('xn--mnchen-3ya.example'), 'münchen.example');
  assert.equal(toUnicode('xn--99999999999.example'), 'xn--99999999999.example');
});
test('catches look-alike letters from other alphabets', () => {
  assert(ids('https://pаypal.com/').includes('lookalike')); // the first a is Cyrillic
  assert.deepEqual(ids('https://münchen.example/'), []);
});
test('catches swapped, dropped and replaced letters', () => {
  for (const h of ['paypa1.com', 'facebo0k.com', 'instagrarn.com', 'netfllix.com', 'micorsoft.com', 'vvhatsapp.com']) assert(ids(`https://${h}/`).includes('lookalike'), h);
});
test('ordinary words close to a brand are left alone', () => {
  for (const h of ['pineapple.com', 'maple.com', 'ample.org', 'steampunk.net', 'ledges.org', 'streams.org']) assert.deepEqual(ids(`https://${h}/`), [], h);
});
test('catches a brand used as decoration', () => {
  assert(ids('https://paypal.com.account-check.example/').includes('borrowed'));
  assert(ids('https://facebook-help.example/').includes('borrowed'));
  assert(ids('https://facebook-login.weebly.com/').includes('borrowed'));
});
test('a brand name on an unlisted ending is suspicious, not proof', () => {
  assert(ids('https://amazon.co.uk/').includes('other-ending'));
  assert.equal(verdict('https://amazon.co.uk/'), 'careful');
});
test('catches address tricks', () => {
  assert(ids('https://paypal.com@evil.example/').includes('userinfo'));
  assert(ids('http://3221226219/').includes('ip'));
  assert(ids('https://bit.ly/x').includes('short'));
  assert(ids('https://a.example:8443/').includes('port'));
  assert(ids('javascript:alert(1)').includes('script'));
});
test('looks inside redirect links', () => {
  const r = check('https://www.google.com/url?q=https%3A%2F%2Fpaypa1.com%2Flogin', { watch });
  assert(r.findings.some(f => f.id === 'redirect'));
  assert.equal(r.verdict, 'danger');
});
test('a redirect inside one site is fine', () => assert.deepEqual(ids('https://shop.example/login?next=https://shop.example/cart'), []));
test('text that names another site is suspicious', () => {
  assert(ids('https://evil.example/', 'www.bank.example').includes('mismatch'));
  assert(!ids('https://bank.example/a', 'bank.example').includes('mismatch'));
  assert(!ids('https://evil.example/', 'Click here').includes('mismatch'));
});
test('pages hidden in a site’s system folders', () => {
  assert(ids('https://bakery.example/wp-content/plugins/x/login.html').includes('folder'));
  assert(!ids('https://bakery.example/wp-content/uploads/menu.pdf').includes('folder'));
});
test('downloads of programs', () => assert(ids('https://a.example/Update.apk').includes('program')));
test('makes links safe to share', () => assert.equal(defang('https://evil.example/a.b'), 'hxxps://evil[.]example/a.b'));
test('stays fast on hostile input', () => {
  const t = Date.now();
  for (const u of [`https://${'a-'.repeat(30000)}.example`, `https://a.example/${'%25'.repeat(50000)}`, `https://a.example/?u=${'https://b.example/?u='.repeat(5000)}`, `https://xn--${'z'.repeat(50000)}.example`]) check(u, { watch, text: 'a.'.repeat(50000) });
  assert(Date.now() - t < 1500);
});
test('a brand in the path of an unrelated site', () => {
  assert(ids('https://bakery.example/onedrive/login.php').includes('brand-path'));
  assert(ids('https://bakery.example/a?x=paypal.com').includes('brand-path'));
  assert(!ids('https://news.example/2024/apple-unveils-new-phone').includes('brand-path'));
  assert(!ids('https://www.paypal.com/paypal/signin').includes('brand-path'));
  assert(!ids('https://github.com/paypal/sdk').includes('brand-path'));
});
test('a sign-in page without encryption', () => {
  assert(ids('http://bakery.example/login.php').includes('open-login'));
  assert(!ids('https://bakery.example/login.php').includes('open-login'));
});
test('a web page parked in cloud storage', () => {
  assert(ids('https://storage.googleapis.com/abc/access.html').includes('storage'));
  assert(!ids('https://storage.googleapis.com/abc/photo.jpg').includes('storage'));
});
test('long random folder names', () => {
  assert(ids('https://bakery.example/59903d6aa2394fc2fdedb9808cdc94c7/').includes('random'));
  assert(!ids('https://bakery.example/a/59903d6aa2394fc2fdedb9808cdc94c7.jpg').includes('random'));
});
test('country endings that are not on the list', () => assert.equal(siteOf('www.google.com.bn'), 'google.com.bn'));
test('real sites that were wrongly blocked while measuring', () => {
  for (const h of ['telegraf.com.ua', 'google-analytics.com', 'amazon-adsystem.com', 's-microsoft.com', 'payments-amazon.com', 'cabinet-office.gov.uk']) assert.notEqual(verdict(`https://${h}/`), 'danger', h);
  assert.equal(verdict('https://office-login.example/'), 'danger');
});
