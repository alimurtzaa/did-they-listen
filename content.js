// Reports clicks on button-like elements to background.js, which decides if it was a "Reject all".

const CONSENT_HINT = /cookie|consent|cmp|gdpr|privacy|onetrust|didomi|cookiebot|usercentrics|truste|quantcast|sp_message|osano|iubenda|cookieyes|complianz|klaro|termly/i;
// Some banners live in an iframe served by the consent provider.
const CMP_FRAME = /consensu\.org|privacy-mgmt\.com|sp-prod\.net|cookielaw\.org|trustarc\.com|cookiebot\.com|didomi\.io|usercentrics\.eu|cookie-script\.com/;

addEventListener('click', (e) => {
  const path = e.composedPath().filter((n) => n instanceof Element);
  const btn = path.find((n) => n.matches('button, a, [role="button"], input[type="button"], input[type="submit"]'));
  if (!btn) return;
  const inFrame = window !== top && CMP_FRAME.test(location.hostname);
  const inConsent = inFrame || path.some((n) =>
    CONSENT_HINT.test(`${n.id} ${n.getAttribute('class') || ''} ${n.getAttribute('aria-label') || ''}`));
  const text = btn.innerText || btn.value || btn.getAttribute('aria-label') || '';
  chrome.runtime.sendMessage({ type: 'click', text, inConsent }).catch(() => {});
}, true);
