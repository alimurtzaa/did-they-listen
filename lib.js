// Pure logic, shared by background.js and test.mjs. No chrome.* here.

// [name, kind, patterns]. A pattern is "host" (matches host and subdomains) or "host/path-prefix".
// kind 'analytics' | 'ads' only matters for Google's consent flag; everything else is 'other'.
// ponytail: hand-curated well-known list, swap for DuckDuckGo Tracker Radar if coverage matters.
const TRACKERS = [
  ['Google Analytics', 'analytics', ['google-analytics.com', 'analytics.google.com']],
  ['Google Ads', 'ads', ['doubleclick.net', 'googleadservices.com', 'googlesyndication.com', 'adservice.google.com']],
  ['Meta Pixel', 'other', ['connect.facebook.net', 'facebook.com/tr']],
  ['Microsoft Clarity', 'other', ['clarity.ms']],
  ['Microsoft Ads (Bing)', 'other', ['bat.bing.com']],
  ['LinkedIn Insight', 'other', ['snap.licdn.com', 'px.ads.linkedin.com']],
  ['TikTok Pixel', 'other', ['analytics.tiktok.com']],
  ['HubSpot', 'other', ['js.hs-scripts.com', 'js.hs-analytics.net', 'track.hubspot.com', 'js.hsadspixel.net']],
  ['Amazon Ads', 'other', ['amazon-adsystem.com']],
  ['Criteo', 'other', ['criteo.com', 'criteo.net']],
  ['Comscore', 'other', ['scorecardresearch.com']],
  ['Adobe Analytics', 'other', ['omtrdc.net', '2o7.net', 'demdex.net']],
  ['Hotjar', 'other', ['hotjar.com', 'hotjar.io']],
  ['X (Twitter) Ads', 'other', ['static.ads-twitter.com', 'ads-api.twitter.com', 'analytics.twitter.com']],
  ['Pinterest Tag', 'other', ['ct.pinterest.com']],
  ['Snap Pixel', 'other', ['tr.snapchat.com', 'sc-static.net']],
  ['Reddit Pixel', 'other', ['alb.reddit.com']],
  ['Yahoo', 'other', ['analytics.yahoo.com']],
  ['Yandex Metrica', 'other', ['mc.yandex.ru', 'mc.yandex.com']],
  ['Quantcast', 'other', ['quantserve.com', 'quantcount.com']],
  ['Taboola', 'other', ['taboola.com']],
  ['Outbrain', 'other', ['outbrain.com']],
  ['The Trade Desk', 'other', ['adsrvr.org']],
  ['Xandr', 'other', ['adnxs.com']],
  ['Magnite', 'other', ['rubiconproject.com']],
  ['PubMatic', 'other', ['pubmatic.com']],
  ['OpenX', 'other', ['openx.net']],
  ['Index Exchange', 'other', ['casalemedia.com']],
  ['Mixpanel', 'other', ['mixpanel.com']],
  ['Segment', 'other', ['segment.com', 'segment.io']],
  ['Amplitude', 'other', ['amplitude.com']],
  ['Heap', 'other', ['heapanalytics.com']],
  ['FullStory', 'other', ['fullstory.com']],
  ['Mouseflow', 'other', ['mouseflow.com']],
  ['Lucky Orange', 'other', ['luckyorange.com', 'luckyorange.net']],
  ['Crazy Egg', 'other', ['crazyegg.com']],
  ['Marketo', 'other', ['munchkin.marketo.net', 'mktoresp.com']],
];

// Returns { name, pattern } or null.
export function trackerFor(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  const host = u.hostname;
  for (const [name, kind, patterns] of TRACKERS) {
    for (const p of patterns) {
      const [h, ...rest] = p.split('/');
      const path = rest.length ? '/' + rest.join('/') : '';
      if ((host === h || host.endsWith('.' + h)) && u.pathname.startsWith(path)) {
        return { name, kind, pattern: p };
      }
    }
  }
  return null;
}

// Google Consent Mode puts gcs=G1<ad_storage><analytics_storage> on its requests, '0' = denied.
// A request the site itself marked "denied" is the site keeping its promise, so it doesn't count.
export function consentDenied(url, kind) {
  const m = /[?&]gcs=G1([01-])([01-])/.exec(url);
  if (!m) return false;
  if (kind === 'ads') return m[1] === '0';
  if (kind === 'analytics') return m[2] === '0';
  return false;
}

// A request after Reject counts as a lie when it hits a tracker that wasn't told "denied".
export function lieFor(url) {
  const t = trackerFor(url);
  return t && !consentDenied(url, t.kind) ? t : null;
}

const ACCEPT = /\b(accept|allow|agree)( to)? all\b|alle akzeptieren|tout accepter|aceptar todo|accetta tutto|alles accepteren/;
const REJECT = new RegExp([
  // en
  String.raw`\b(reject|decline|refuse|deny|disagree)\b`,
  String.raw`\b(only|strictly) (necessary|essential|required)\b`,
  String.raw`\b(necessary|essential|required)( cookies)? only\b`,
  'continue without accepting',
  // de, fr, es, it, nl, pt, pl, sv, da, hi
  'ablehnen', 'verweigern', 'nur (notwendige|essenzielle|erforderliche)',
  'refuser', 'continuer sans accepter',
  'rechazar', 'solo (las )?necesarias',
  'rifiut', 'solo (i )?necessari',
  'weiger', 'alleen (noodzakelijk|functioneel)',
  'rejeitar', 'recusar', 'odrzuć', 'avvisa', 'neka', 'afvis', 'अस्वीकार',
].join('|'));

export function isRejectClick(text, inConsent) {
  if (!inConsent || !text) return false;
  const t = text.toLowerCase().replace(/\s+/g, ' ').trim();
  if (t.length > 60 || ACCEPT.test(t)) return false;
  return REJECT.test(t);
}

// "www.example.com" -> "example.com". ponytail: subdomains are separate sites, add a PSL if that bites.
export function siteOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return null; }
}
