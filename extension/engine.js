// Judges a link from its text alone. It never opens the link or sends it anywhere.
(() => {
  // Endings where the public registers names one level down. Free hosts are here too, because each page belongs to a different person.
  // Free hosts: each page below these names belongs to a different person
  const hosts = new Set('weebly.com blogspot.com wordpress.com wixsite.com workers.dev pages.dev web.app firebaseapp.com github.io gitlab.io vercel.app netlify.app webflow.io godaddysites.com 000webhostapp.com glitch.me herokuapp.com appspot.com onrender.com duckdns.org r2.dev surge.sh square.site myshopify.com framer.app framer.website carrd.co ngrok.io ngrok-free.app trycloudflare.com azurewebsites.net umbler.net my-free.website myfreesites.net'.split(' '));
  const freeHost = host => hosts.has(host.split('.').slice(-2).join('.')) && !hosts.has(host) || /^(sites\.google\.com|docs\.google\.com|forms\.gle|forms\.office\.com)$/.test(host);
  const storage = /^storage\.googleapis\.com$|^firebasestorage\.|\.(web\.core|blob\.core)\.windows\.net$|(^|\.)s3[.-][a-z0-9.-]*amazonaws\.com$|\.r2\.dev$|\.digitaloceanspaces\.com$/;
  const short = new Set('bit.ly tinyurl.com t.co goo.gl is.gd ow.ly cutt.ly rb.gy shorturl.at rebrand.ly t.ly v.gd tiny.cc bit.do s.id qrco.de lnkd.in g5.lu l.ead.me shrtco.de soo.gd u.to linktr.ee'.split(' '));
  // Names that are also everyday words need a second sign, and these sites host projects named after brands
  const everyday = new Set('apple amazon steam discord ledger messenger adobe google facebook instagram telegram spotify netflix outlook'.split(' '));
  const openSites = new Set('github.com gitlab.com npmjs.com wikipedia.org reddit.com stackoverflow.com medium.com trustpilot.com'.split(' '));
  // Brand names that are ordinary words inside a site name, and real words one letter away from a brand
  const nouns = new Set('office apple chase steam ledger messenger outlook discord'.split(' ')), innocent = new Set(['telegraf']);
  const bait = /^(log-?in|sign-?in|verify|verification|secure|security|account|accounts|update|confirm|wallet|unlock|suspended|billing|recover|recovery|support|helpdesk|kyc|otp|password|webmail|authenticate|auth|reward|bonus|claim|prize|refund)$/;

  const siteOf = host => {
    const parts = host.toLowerCase().replace(/\.$/, '').split('.');
    const [second, last] = parts.slice(-2);
    // Country endings such as .co.uk and .com.au count as one ending
    const country = last?.length === 2 && /^(com?|net|org|gov|govt|edu|ac|or|ne|go|in|mil|info)$/.test(second);
    return parts.slice(country || hosts.has(`${second}.${last}`) ? -3 : -2).join('.');
  };
  const parseWatch = text => String(text).split('\n').map(l => l.split('=').map(s => s.trim()))
    .filter(([name, domain]) => name && /^[^\s@/]+\.[^\s@/]+$/.test(domain ?? '')).map(([name, domain]) => ({ name, domain: domain.toLowerCase() }));
  const defang = url => url.replace(/^http/i, 'hxxp').replace(/^([^/]*\/\/[^/]*|[^/]*)/, h => h.replace(/\./g, '[.]'));

  /** Punycode to readable letters (RFC 3492). */
  function decodeLabel(label) {
    const cut = label.lastIndexOf('-'), out = [...(cut > 0 ? label.slice(0, cut) : '')];
    let n = 128, i = 0, bias = 72, at = cut > 0 ? cut + 1 : 0;
    if (cut < 0) at = 0;
    while (at < label.length) {
      const old = i;
      for (let w = 1, k = 36; ; k += 36) {
        const c = label.charCodeAt(at++), digit = c >= 97 && c <= 122 ? c - 97 : c >= 48 && c <= 57 ? c - 22 : 99;
        if (digit > 35) throw new Error('bad punycode');
        i += digit * w;
        const t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
        if (digit < t) break;
        w *= 36 - t;
        if (i > 1e9) throw new Error('bad punycode');
      }
      const size = out.length + 1;
      let delta = Math.floor(old === 0 ? (i - old) / 700 : (i - old) / 2), k = 0;
      for (delta += Math.floor(delta / size); delta > 455; k += 36) delta = Math.floor(delta / 35);
      bias = k + Math.floor(36 * delta / (delta + 38));
      n += Math.floor(i / size); i %= size;
      out.splice(i++, 0, String.fromCodePoint(n));
    }
    return out.join('');
  }
  const toUnicode = host => host.split('.').map(l => { if (!l.startsWith('xn--') || l.length > 63) return l; try { return decodeLabel(l.slice(4)); } catch { return l; } }).join('.');

  // Letters from other alphabets that look like Latin ones
  const twins = { а: 'a', ɑ: 'a', α: 'a', е: 'e', ё: 'e', о: 'o', ο: 'o', р: 'p', ρ: 'p', с: 'c', у: 'y', х: 'x', к: 'k', κ: 'k', м: 'm', т: 't', в: 'b', н: 'h', і: 'i', ı: 'i', ι: 'i', ј: 'j', ѕ: 's', ԁ: 'd', ɡ: 'g', ո: 'n', ν: 'v', ԝ: 'w', ӏ: 'l' };
  const plain = s => [...s.normalize('NFKD').replace(/\p{M}/gu, '')].map(c => twins[c] ?? c).join('');
  const skeleton = s => plain(s).replace(/-/g, '').replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/[013457]/g, c => ({ 0: 'o', 1: 'l', 3: 'e', 4: 'a', 5: 's', 7: 't' })[c]);
  function oneSlip(a, b) { // one letter added, dropped, changed or swapped
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    const x = a.slice(i), y = b.slice(i);
    return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
  }

  const find = (id, level, title, detail) => ({ id, level, title, detail });
  function imitation(host, site, watch) {
    const label = toUnicode(site).split('.')[0], words = toUnicode(host).split(/[.-]/);
    let weak = null;
    for (const { name, domain } of watch) {
      const home = siteOf(domain), real = home.split('.')[0], onFreeHost = freeHost(host);
      if (label === real && !onFreeHost) { weak ??= find('other-ending', 'medium', `It uses the name ${name}, but not its usual address`, `The address Jaal knows is ${domain}. Some companies have a different one in each country.`); continue; }
      if (real.length >= 4 && label !== real && (skeleton(label) === skeleton(real) || (real.length >= 7 && !innocent.has(label) && oneSlip(plain(label), real)))) return find('lookalike', 'high', `${toUnicode(site)} is made to look like ${home}`, `The spelling is nearly the same as ${name}, but it’s a different site.`);
      if (real.length >= 5 && words.some(w => w === real || (real.length >= 7 && skeleton(w) === skeleton(real)))) return find('borrowed', nouns.has(real) && !words.some(w => bait.test(w)) ? 'medium' : 'high', `It borrows the name ${name}`, `This address belongs to ${toUnicode(site)}, not ${home}.`);
    }
    return weak;
  }

  const scores = { high: 40, medium: 15, low: 4 }, order = { high: 0, medium: 1, low: 2 };
  const finish = (r, findings) => {
    findings.sort((a, b) => order[a.level] - order[b.level]);
    const score = findings.reduce((n, f) => n + scores[f.level], 0);
    return { ...r, findings, score, verdict: score >= 40 ? 'danger' : score >= 15 ? 'careful' : 'quiet' };
  };

  /** Returns null when the text isn't a web link. */
  function check(input, { watch = [], text = '', depth = 0 } = {}) {
    let link = String(input ?? '').trim().slice(0, 8000);
    if (/^(javascript|data|vbscript):/i.test(link)) return finish({ url: link, host: '', site: '', shown: '' }, [find('script', 'high', 'It runs code instead of opening a page', 'Never paste a link like this into your browser.')]);
    if (!/^[a-z][a-z0-9+.-]*:/i.test(link) || /^[^/:]+\.[^/:]+:\d/.test(link)) link = `https://${link}`;
    let url; try { url = new URL(link); } catch { return null; }
    if (!/^https?:$/.test(url.protocol) || !/\.|^\[/.test(url.hostname) || /\s/.test(String(input).trim())) return null;
    const host = url.hostname.replace(/\.$/, ''), number = /^[\d.]+$|^\[/.test(host), site = number ? host : siteOf(host);
    const known = watch.some(w => siteOf(w.domain) === site), out = [], add = (...f) => out.push(find(...f));

    if (url.username || url.password) add('userinfo', 'high', 'It hides the real site behind an @ sign', `Browsers ignore everything before the @. This opens ${host}.`);
    if (number) add('ip', 'high', 'It opens a number instead of a named site', `Real companies don’t send people to addresses like ${host}.`);
    if (!known && !number) {
      const copy = imitation(host, site, watch); if (copy) out.push(copy);
      const words = toUnicode(host).split(/[.-]/).filter(w => bait.test(w)), free = freeHost(host);
      if (short.has(site)) add('short', 'medium', 'It’s a short link that hides where it goes', 'Ask the sender for the full link.');
      if (words.length > 1 || (words.length && free)) add('bait', 'medium', `Its name is made of words like “${words.slice(0, 2).join('” and “')}”`, 'Real sites are usually named after the company, not the task.');
      if (free) add('free-host', 'low', 'Anyone can publish a page here for free', `${host} is on a shared host. Banks and shops use their own address.`);
      if (host.split('.').length - site.split('.').length >= 3) add('deep', 'low', 'It has an unusually long chain of names', `Only the end counts: ${site}.`);
    }
    let path = url.pathname; try { path = decodeURIComponent(path); } catch { /* keep it as written */ }
    if (/\/(wp-(content|includes|admin)|\.well-known|cgi-bin)\/(?!uploads\/)[^?#]*(\/|\.(php|html?))?$/i.test(path) && !/\.(css|js|png|jpe?g|gif|svg|webp|ico|pdf|woff2?|txt|json|xml|zip|mp4)$|admin-ajax/i.test(path)) add('folder', 'medium', 'The page is inside a folder visitors never see', 'Scammers often hide pages in the system folders of a hacked website.');
    if (/\.(apk|exe|msi|scr|bat|cmd|vbs|ps1|hta|jar|iso|dmg)$/i.test(path)) add('program', 'medium', 'It downloads a program', 'Only install apps from the official store or the maker’s own site.');
    const page = /\.(php|html?|aspx?|jsp)$|\/$|\/[^./]*$/i.test(path), rest = `${path} ${url.search}`.slice(0, 3000).toLowerCase();
    if (!known && page) {
      const words = new Set(rest.split(/[^a-z0-9]+/)), last = path.split('/').filter(Boolean).pop() ?? '', signIn = /(^|[^a-z])(log-?in|sign-?in|webmail|verify|verification|password|authenticate|my-?account)([^a-z]|$)/i.test(`${last} ${url.search}`);
      const brand = !openSites.has(site) && watch.find(w => { const b = siteOf(w.domain).split('.')[0]; return b.length >= 5 && words.has(b) && (rest.includes(w.domain) || (signIn || !everyday.has(b)) && !/\w-\w+-\w/.test(rest)); });
      if (brand) add('brand-path', 'medium', `It mentions ${brand.name} on a site that isn’t theirs`, `The page is on ${toUnicode(site)}.`);
      if (signIn && url.protocol === 'http:') add('open-login', 'medium', 'It looks like a sign-in page without encryption', 'Real sign-in pages always start with https.');
      if (/\/(?=[a-f]*\d)(?=\d*[a-f])[a-f\d]{30,}(\/|$)/i.test(path)) add('random', 'medium', 'It sits in a folder with a long random name', 'Phishing kits create a new folder like this for each victim.');
    }
    if (storage.test(host) && /\.html?$/i.test(path)) add('storage', 'medium', 'It’s a web page kept in someone’s cloud storage', 'Companies don’t put sign-in pages or notices there.');
    if (url.port && !known) add('port', 'low', `It uses an unusual port, ${url.port}`, 'Public websites rarely need one.');
    if (url.protocol === 'http:' && !number) add('http', 'low', 'The connection isn’t encrypted', 'Never type a password on a page that starts with http.');

    // Links that carry another link inside them
    if (depth < 2) for (const [, value] of [...url.searchParams].slice(0, 30)) {
      if (!/^https?:\/\//i.test(value)) continue;
      const inner = check(value, { watch, depth: depth + 1 });
      if (!inner || inner.site === site || (known && watch.some(w => siteOf(w.domain) === inner.site))) continue;
      add('redirect', 'low', `It may send you on to ${inner.shown}`, 'The first site can pass you to the second without asking.');
      for (const f of inner.findings) if (f.level !== 'low' && !out.some(o => o.id === f.id)) out.push(f);
    }
    const named = text.trim().slice(0, 300).match(/^(?:https?:\/\/)?((?:[\p{L}\p{N}-]{1,63}\.)+[\p{L}]{2,})(?:[/:?#]|$)/iu)?.[1];
    if (named && siteOf(named) !== siteOf(toUnicode(host)) && siteOf(named) !== site) add('mismatch', 'medium', `The text says ${named.toLowerCase()}, but it opens ${toUnicode(host)}`, 'Newsletters with click tracking do this too, so check before you sign in.');
    return finish({ url: url.href, host, site, shown: toUnicode(host) }, out);
  }
  globalThis.Jaal = { check, siteOf, parseWatch, toUnicode, defang };
})();
