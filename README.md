<p align="center"><img src="icons/128.png" width="72" alt=""></p>

<h1 align="center">Did They Listen?</h1>

<p align="center">You click <b>"Reject all"</b> on a cookie banner. This Chrome extension checks whether the site actually stopped tracking you.</p>

<p align="center"><a href="docs/demo.mp4"><img src="docs/demo.gif" width="760" alt="Demo: clicking Reject all on a news site, the badge turns red as three trackers load anyway, and the popup names them"></a><br><sub><a href="docs/demo.mp4">Watch in full quality (MP4)</a></sub></p>

## Why

In a Nov–Dec 2026 scan of 40,215 websites, [OpenDingo](https://opendingo.com/research/2026-11-popular-websites)
found that on **42%** of sites where "Reject all" worked, well-known trackers kept loading anyway.
You can't see that from the page. Your browser can.

## What it does

- **Green ✓** on the toolbar icon: you rejected, and nothing has tracked you since.
- **Red number**: that many trackers kept loading after you said no.
- **The popup** names each one in plain words, for example *Microsoft Clarity: records your clicks and scrolling*,
  with how many requests it sent.
- **Block on this site** stops those trackers on that site only. Later attempts are shown as "blocked",
  and any new tracker that turns up gets its own Block button.

Works in Chrome, Edge, Brave and Arc. **Nothing leaves your browser**: no server, no account, no analytics.

## Install

Not on the Chrome Web Store yet. To install from source:

1. Download this repo (**Code → Download ZIP**) and unzip it, or `git clone` it.
2. Open `chrome://extensions` (or `brave://extensions`, `edge://extensions`), turn on **Developer mode**.
3. Click **Load unpacked** and pick the folder.
4. Pin the ear icon, visit a site with a cookie banner, and click its reject button.

## How it decides

A tracker request counts as "they didn't listen" only when all four hold:

1. **You rejected on this site.** The click was on a button that means reject ("Reject all", "Decline",
   "Only necessary", and equivalents in 10 languages) inside a cookie banner. If your banner isn't recognised,
   use **I already rejected** in the popup.
2. **It came more than 1.5 s after your click**, so requests already in flight aren't blamed on the site.
3. **It went to a known tracker**: a hand-picked list of 37 services (Google Analytics and Ads, Meta Pixel,
   Microsoft Clarity, LinkedIn, TikTok, HubSpot, ad exchanges, session recorders). See [`lib.js`](lib.js).
4. **The site didn't mark it "consent denied".** Google requests carry a consent flag; a ping that says
   "denied" is the site keeping its promise, so it doesn't count.

Your choice applies to the whole site: reject on the home page and a tracker on page three still counts.

## Privacy

The extension needs access to all sites because it has to see which requests each page sends.
It only stores, on your own computer (`chrome.storage.local`), the sites you rejected on, when, and which
trackers fired. It sends nothing anywhere. **Reset** in the popup deletes a site's record.

## Limits

- Tracking sent through the site's own server or domain ("server-side tagging") is invisible to any extension.
- Only the 37 listed trackers are checked, so an unknown tracker is missed rather than a harmless request flagged.
- Many sites show cookie banners only to visitors in the EU and UK; elsewhere there may be nothing to reject.
- Built-in blockers (Brave Shields, uBlock Origin) may stop trackers first. The extension still names the site
  that tried.
- Subdomains count as separate sites.

## Develop

```bash
node test.mjs                 # checks all decision logic in lib.js
python3 -m http.server 8765   # then open the pages below
```

- `http://localhost:8765/test/liar.html`: keeps tracking after Reject, badge goes red.
- `http://127.0.0.1:8765/test/honest.html`: only sends a "consent denied" ping, badge goes green ✓.
  (Different hostname on purpose: state is per site.)
- `http://localhost:8765/test/preview.html`: every popup state with fake data.

| File | Role |
| --- | --- |
| `lib.js` | All decision logic and the tracker list (no browser APIs, fully tested) |
| `background.js` | Watches requests, keeps per-site state, sets the badge, adds blocking rules |
| `content.js` | Reports clicks inside cookie banners |
| `popup.html`, `popup.js` | The popup |

## License

[MIT](LICENSE)
