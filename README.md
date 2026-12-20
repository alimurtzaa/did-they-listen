# Did They Listen?

You click **"Reject all"** on a cookie banner. Did the site actually stop tracking you?

In a Nov–Dec 2026 scan of 40,215 sites, [OpenDingo](https://opendingo.com/research/2026-11-popular-websites)
found that on **42%** of sites where "Reject all" worked, well-known trackers kept loading anyway.
This Chrome extension checks the sites *you* visit, live:

- **✓ green**: you rejected and nothing tracked you after.
- **red number**: that many trackers kept loading after you said no. Open the popup to see which
  ones, and block them on that site with one click.

Works in Chrome, Edge, Brave and Arc. Nothing leaves your browser.

## Install (dev)
1. `chrome://extensions` → turn on **Developer mode** → **Load unpacked** → pick this folder.
2. Visit any site with a cookie banner and click its reject button.

## How it decides
- A click counts as a rejection when the button text means "reject / decline / only necessary"
  (several languages) and the button sits inside a cookie banner. If it misses yours, use
  **I already rejected** in the popup.
- A tracker request counts as a lie if it comes more than 1.5 s after your click and matches the
  built-in list of ~40 well-known trackers (`lib.js`). Google requests that carry the
  "consent denied" flag are the site keeping its promise, so they don't count.

## Limits
- Tracking routed through the site's own domain (server-side tagging) is invisible to extensions.
- Requests from service workers are ignored. Subdomains count as separate sites.
- Blocking is scoped to requests started by the site itself; trackers started from a third-party
  iframe on the page may slip through.

## Develop
- `node test.mjs` checks the logic.
- `python3 -m http.server 8765`, then open `http://localhost:8765/test/liar.html` (should go red)
  and `http://127.0.0.1:8765/test/honest.html` (should go green ✓). They need different hostnames
  because state is per site, not per page. `/test/preview.html` shows every popup state with fake
  data. The test pages send harmless test pings to real tracker domains.
