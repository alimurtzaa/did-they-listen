// Pure logic, shared by background.js and test.mjs. No chrome.* here.

// [name, kind, what it does in plain words, patterns]. A pattern is "host" (matches host and subdomains) or "host/path-prefix".
// kind 'analytics' | 'ads' only matters for Google's consent flag; everything else is 'other'.
// ponytail: hand-curated well-known list, swap for DuckDuckGo Tracker Radar if coverage matters.
const TRACKERS = [
  ['Google Analytics', 'analytics', 'Counts your visits and what you read', ['google-analytics.com', 'analytics.google.com']],
  ['Google Ads', 'ads', 'Tells Google what you did, for ads', ['doubleclick.net', 'googleadservices.com', 'googlesyndication.com', 'adservice.google.com']],
  ['Meta Pixel', 'other', 'Tells Facebook and Instagram what you did, for ads', ['connect.facebook.net', 'facebook.com/tr']],
  ['Microsoft Clarity', 'other', 'Records your clicks and scrolling', ['clarity.ms']],
  ['Microsoft Ads (Bing)', 'other', 'Tells Microsoft what you did, for ads', ['bat.bing.com']],
  ['LinkedIn Insight', 'other', 'Links your visit to your LinkedIn, for ads', ['snap.licdn.com', 'px.ads.linkedin.com']],
  ['TikTok Pixel', 'other', 'Tells TikTok what you looked at, for ads', ['analytics.tiktok.com']],
  ['HubSpot', 'other', 'Tracks you for marketing emails', ['js.hs-scripts.com', 'js.hs-analytics.net', 'track.hubspot.com', 'js.hsadspixel.net']],
  ['Amazon Ads', 'other', 'Tells Amazon what you did, for ads', ['amazon-adsystem.com']],
  ['Criteo', 'other', 'Follows you around with retargeted ads', ['criteo.com', 'criteo.net']],
  ['Comscore', 'other', 'Adds you to audience measurements', ['scorecardresearch.com']],
  ['Adobe Analytics', 'other', 'Counts your visits and builds a profile', ['omtrdc.net', '2o7.net', 'demdex.net']],
  ['Hotjar', 'other', 'Records your clicks and scrolling', ['hotjar.com', 'hotjar.io']],
  ['X (Twitter) Ads', 'other', 'Tells X what you did, for ads', ['static.ads-twitter.com', 'ads-api.twitter.com', 'analytics.twitter.com']],
  ['Pinterest Tag', 'other', 'Tells Pinterest what you did, for ads', ['ct.pinterest.com']],
  ['Snap Pixel', 'other', 'Tells Snapchat what you did, for ads', ['tr.snapchat.com', 'sc-static.net']],
  ['Reddit Pixel', 'other', 'Tells Reddit what you did, for ads', ['alb.reddit.com']],
  ['Yahoo', 'other', 'Tells Yahoo what you did, for ads', ['analytics.yahoo.com']],
  ['Yandex Metrica', 'other', 'Records your visit and session', ['mc.yandex.ru', 'mc.yandex.com']],
  ['Quantcast', 'other', 'Builds an audience profile for ads', ['quantserve.com', 'quantcount.com']],
  ['Taboola', 'other', 'Picks sponsored stories based on you', ['taboola.com']],
  ['Outbrain', 'other', 'Picks sponsored stories based on you', ['outbrain.com']],
  ['The Trade Desk', 'other', 'Auctions your visit to advertisers', ['adsrvr.org']],
  ['Xandr', 'other', 'Auctions your visit to advertisers', ['adnxs.com']],
  ['Magnite', 'other', 'Auctions your visit to advertisers', ['rubiconproject.com']],
  ['PubMatic', 'other', 'Auctions your visit to advertisers', ['pubmatic.com']],
  ['OpenX', 'other', 'Auctions your visit to advertisers', ['openx.net']],
  ['Index Exchange', 'other', 'Auctions your visit to advertisers', ['casalemedia.com']],
  ['Mixpanel', 'other', 'Tracks what you do on the page', ['mixpanel.com']],
  ['Segment', 'other', 'Sends what you do to other tools', ['segment.com', 'segment.io']],
  ['Amplitude', 'other', 'Tracks what you do on the page', ['amplitude.com']],
  ['Heap', 'other', 'Tracks what you do on the page', ['heapanalytics.com']],
  ['FullStory', 'other', 'Records your clicks and scrolling', ['fullstory.com']],
  ['Mouseflow', 'other', 'Records your clicks and scrolling', ['mouseflow.com']],
  ['Lucky Orange', 'other', 'Records your clicks and scrolling', ['luckyorange.com', 'luckyorange.net']],
  ['Crazy Egg', 'other', 'Records your clicks and scrolling', ['crazyegg.com']],
  ['Marketo', 'other', 'Tracks you for marketing emails', ['munchkin.marketo.net', 'mktoresp.com']],
];

// Returns { name, pattern } or null.
export function trackerFor(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  const host = u.hostname;
  for (const [name, kind, , patterns] of TRACKERS) {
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

export const whatIs = (name) => TRACKERS.find((t) => t[0] === name)?.[2] || '';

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

// Counts one tracker request against a site's state. Returns true if the badge should change.
// Requests to trackers you already blocked are "blocked attempts": the site still tried.
export function recordHit(s, lie, timeStamp, graceMs = 1500) {
  if (!s || timeStamp < s.rejectedAt + graceMs) return false;
  const h = (s.hits[lie.name] ||= { count: 0, blocked: 0, pattern: lie.pattern });
  if (s.blocked?.includes(lie.pattern)) h.blocked = (h.blocked || 0) + 1;
  else h.count++;
  return true;
}

const ACCEPT =/\b(accept|allow|agree)( to)? all\b|alle akzeptieren|tout accepter|aceptar todo|accetta tutto|alles accepteren/;
const REJECT = new RegExp([
  // en
  String.raw`\b(reject|decline|refuse|deny|disagree)\b`,
  String.raw`\b(only|strictly) (necessary|essential|required)\b`,
  String.raw`\b(necessary|essential|required)( cookies)? only\b`,
  String.raw`\bonly (use|allow|accept) (strictly )?(necessary|essential|required)\b`,
  String.raw`\b(do not|don['’]t) (accept|agree|consent)\b`, String.raw`\bdisallow\b`,
  'continue without (accepting|agreeing|consent)',
  // de, fr, es, it, nl, pt, pl, sv, da, hi
  'ablehnen', 'verweigern', 'nur (notwendige|essenzielle|erforderliche)',
  'refuser', 'continuer sans accepter', 'uniquement (les )?(cookies )?(nécessaires|essentiels)',
  'rechazar', 'solo (cookies )?(las )?necesarias', 'continuar sin aceptar',
  'rifiut', 'solo (i )?(cookie )?necessari', 'continua senza accettare',
  'weiger', 'alleen (noodzakelijk|functioneel)',
  'rejeitar', 'recusar', 'apenas (os )?(cookies )?necess', 'odrzuć', 'avvisa', 'neka', 'afvis', 'अस्वीकार',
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
