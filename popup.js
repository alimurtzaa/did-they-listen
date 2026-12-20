import { siteOf, whatIs } from './lib.js';

const $ = (id) => document.getElementById(id);
function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
}

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const site = tab && siteOf(tab.url);
const send = (type) => chrome.runtime.sendMessage({ type, site });
const button = (label, type, className = '') =>
  el('button', { className, textContent: label, onclick: () => send(type) });
const verdict = (cls, title, sub, ...extra) =>
  el('div', { className: 'verdict ' + cls }, el('h1', { textContent: title }), el('p', { textContent: sub }), ...extra);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

async function render() {
  $('site').textContent = site || '';
  const view = $('view'), actions = $('actions');
  view.replaceChildren();
  actions.replaceChildren();

  if (!site || !/^https?:/.test(tab.url)) {
    view.append(verdict('', 'Nothing to check', 'Open a website to see if it listens.'));
    return;
  }

  const { sites = {} } = await chrome.storage.local.get('sites');
  const s = sites[site];

  if (!s) {
    view.append(verdict('', 'Not rejected yet', 'Click "Reject all" on the cookie banner and I\'ll watch what loads after.'));
    actions.append(button('I already rejected', 'reject'));
    return;
  }

  const time = new Date(s.rejectedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const hits = Object.entries(s.hits).sort((a, b) => b[1].count - a[1].count);

  if (!hits.length) {
    view.append(verdict('honest', 'They listened', `Nothing tracked you since ${time}.`));
    actions.append(button('Reset', 'reset', 'ghost'));
    return;
  }

  const blocked = s.ruleIds?.length > 0;
  view.append(
    verdict('lied', 'They didn\'t listen', `${plural(hits.length, 'tracker')} loaded after you said no at ${time}.`,
      ...(blocked ? [el('div', { className: 'blocked', textContent: '✓ Blocked on this site' })] : [])),
    el('ul', {}, ...hits.map(([name, h]) =>
      el('li', {}, name, el('small', { textContent: whatIs(name) }), el('span', { className: 'n', textContent: h.count })))));
  actions.append(
    blocked ? button('Unblock', 'unblock') : button('Block on this site', 'block', 'primary'),
    button('Reset', 'reset', 'ghost'));
}

render();
chrome.storage.onChanged.addListener(render);
