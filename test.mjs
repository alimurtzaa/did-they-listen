import assert from 'node:assert/strict';
import { trackerFor, consentDenied, lieFor, isRejectClick, siteOf, whatIs, recordHit } from './lib.js';

// tracker lookup
assert.equal(trackerFor('https://analytics.tiktok.com/i18n/pixel/events.js').name, 'TikTok Pixel');
assert.equal(trackerFor('https://www.clarity.ms/tag/abc').name, 'Microsoft Clarity');
assert.equal(trackerFor('https://www.facebook.com/tr?id=1&ev=PageView').name, 'Meta Pixel');
assert.equal(trackerFor('https://www.facebook.com/plugins/like.php'), null); // embed, not the pixel
assert.equal(trackerFor('https://notclarity.ms/x'), null);                  // suffix, not subdomain
assert.equal(trackerFor('https://example.com/'), null);
assert.equal(trackerFor('not a url'), null);

// Google consent flag: G1<ads><analytics>
const ga = 'https://region1.google-analytics.com/g/collect?v=2&gcs=';
assert.equal(consentDenied(ga + 'G100', 'analytics'), true);
assert.equal(consentDenied(ga + 'G111', 'analytics'), false);
assert.equal(consentDenied(ga + 'G110', 'analytics'), true);  // ads granted, analytics denied
assert.equal(consentDenied(ga + 'G1--', 'analytics'), false); // consent mode not set up = tracking
assert.equal(consentDenied('https://x.doubleclick.net/a?gcs=G101', 'ads'), true);
assert.equal(lieFor(ga + 'G100'), null);
assert.equal(lieFor(ga + 'G111').name, 'Google Analytics');
assert.equal(lieFor('https://www.google-analytics.com/collect?v=1').name, 'Google Analytics');

// reject click
for (const t of ['Reject all', 'REJECT', 'Decline', 'Only necessary', 'Necessary cookies only',
  'Use essential cookies only', 'Continue without accepting', 'Alle ablehnen', 'Tout refuser',
  'Rechazar todo', 'Rifiuta tutto', 'Alles weigeren', '  Reject\n  all  ',
  'Accept only necessary', 'Deny', 'Only use necessary cookies', 'Do not accept', 'Don’t agree', 'Disallow all',
  'Continue without agreeing', 'Uniquement les cookies nécessaires', 'Usar solo cookies necesarias',
  'Continua senza accettare', 'Apenas os necessários']) {
  assert.equal(isRejectClick(t, true), true, t);
}
for (const t of ['Accept all', 'Allow all', 'Manage preferences', 'Settings', 'Alle akzeptieren', '', 'Agree to all']) {
  assert.equal(isRejectClick(t, true), false, t);
}
assert.equal(isRejectClick('Reject all', false), false); // not inside a banner
assert.equal(isRejectClick('Reject '.repeat(20), true), false); // a paragraph, not a button

// site key
assert.equal(siteOf('https://www.example.com/a?b'), 'example.com');
assert.equal(siteOf('https://shop.example.com/'), 'shop.example.com');

assert.equal(whatIs('Microsoft Clarity'), 'Records your clicks and scrolling');
assert.equal(whatIs('nope'), '');

// recordHit: grace window, then lies; after blocking, the same tracker becomes blocked attempts
const clarity = lieFor('https://www.clarity.ms/collect');
const st = { rejectedAt: 1000, hits: {} };
assert.equal(recordHit(st, clarity, 2000), false);  // inside the 1.5 s grace
assert.equal(recordHit(st, clarity, 3000), true);
assert.equal(st.hits['Microsoft Clarity'].count, 1);
st.blocked = ['clarity.ms'];
recordHit(st, clarity, 4000);
assert.deepEqual([st.hits['Microsoft Clarity'].count, st.hits['Microsoft Clarity'].blocked], [1, 1]);
recordHit(st, lieFor('https://analytics.tiktok.com/x'), 5000); // not blocked yet -> a new lie
assert.equal(st.hits['TikTok Pixel'].count, 1);
assert.equal(recordHit(undefined, clarity, 9e9), false); // site never rejected

console.log('ok');
