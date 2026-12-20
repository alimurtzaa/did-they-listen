import assert from 'node:assert/strict';
import { trackerFor, consentDenied, lieFor, isRejectClick, siteOf, whatIs } from './lib.js';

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
  'Rechazar todo', 'Rifiuta tutto', 'Alles weigeren', '  Reject\n  all  ']) {
  assert.equal(isRejectClick(t, true), true, t);
}
for (const t of ['Accept all', 'Allow all', 'Manage preferences', 'Settings', 'Alle akzeptieren', '']) {
  assert.equal(isRejectClick(t, true), false, t);
}
assert.equal(isRejectClick('Reject all', false), false); // not inside a banner
assert.equal(isRejectClick('Reject '.repeat(20), true), false); // a paragraph, not a button

// site key
assert.equal(siteOf('https://www.example.com/a?b'), 'example.com');
assert.equal(siteOf('https://shop.example.com/'), 'shop.example.com');

assert.equal(whatIs('Microsoft Clarity'), 'Records your clicks and scrolling');
assert.equal(whatIs('nope'), '');

console.log('ok');
