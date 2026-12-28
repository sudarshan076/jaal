# Jaal

[![CI](https://github.com/sudarshan076/jaal/actions/workflows/ci.yml/badge.svg)](https://github.com/sudarshan076/jaal/actions/workflows/ci.yml)

Warns you about phishing links before they open. It's a browser extension and a web page that share one engine.

**[Check a link in your browser](https://sudarshan076.github.io/jaal/)**

![A link taken apart, with the part that decides where it goes highlighted](docs/screenshot.png)

- **Clicking a link:** if it looks like phishing, Jaal stops it, says why and lets you decide.
- **Typing a password:** the first time on any new site, Jaal names the site you're really on. This helps even when the link looked normal.
- **Checking a link:** paste one into the popup or the web page.

Links are judged from their text. Jaal never opens them or sends them anywhere, and there is no server. (Your browser may still contact a site early by itself when you press on a link.)

## Install the extension

**Chrome, Edge, Brave:** open `chrome://extensions`, turn on Developer mode, choose Load unpacked and pick the `extension` folder.

**Firefox:** open `about:debugging#/runtime/this-firefox`, choose Load Temporary Add-on and pick `extension/manifest.json`. Allow it to run on websites if asked. It is removed when Firefox closes.

It asks to run on every site because it has to see links and password boxes. The code is short enough to read first.

## How well it works

Rules were tuned on one half of the data, split by site, then measured once on the other half.

| Unseen data | Links | Flagged |
| --- | --- | --- |
| OpenPhish feed, December 2026 | 235 | 38.7% |
| PhishTank, 2020 | 7,377 | 38.4% |
| Ordinary links | 18,899 | 2.0% (0.4% as dangerous) |
| Popular sites (OpenDNS list) | 5,015 | 1.5% (0.2% as dangerous) |

So it misses about 6 in 10. Most of those sit on hacked or free websites, where the address gives nothing away. The real sites it wrongly called dangerous were fixed afterwards, and the name list has changed a little. The table shows the original results.

Measure it yourself with `node measure.mjs links.txt`, one link per line.

## Tests

```sh
npm test
```

## Files

| File | What it does |
| --- | --- |
| `extension/engine.js` | Judges a link |
| `extension/brands.js` | Names to watch for. Edit these in the popup |
| `extension/content.js` | Stops links and names sites on web pages |
| `index.html` | The web page |

## Data

[OpenPhish](https://github.com/openphish/public_feed), PhishTank and ordinary links from [this project](https://github.com/shreyagopal/Phishing-Website-Detection-by-Machine-Learning-Techniques), and [OpenDNS top domains](https://github.com/opendns/public-domain-lists). The data isn't included here.

## License

[MIT](LICENSE)
