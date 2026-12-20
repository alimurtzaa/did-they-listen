import { siteOf } from './lib.js';

const $ = (id) => document.getElementById(id);
function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
}

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const site = tab && siteOf(tab.url);
const send = (type) => chrome.runtime.sendMessage({ type, site });

function button(label, type, cls = '') {
  return el('button', { className: cls, textContent: label, onclick: () => send(type) });
}

async function render() {
  $('site').textContent = site || '';
  const view = $('view'), actions = $('actions');
  view.replaceChildren();
  actions.replaceChildren();

  if (!site || !/^https?:/.test(tab.url)) {
    view.append(el('div', { className: 'card' }, el('p', { textContent: 'Open a website to check it.' })));
    return;
  }

  const { sites = {} } = await chrome.storage.local.get('sites');
  const s = sites[site];

  if (!s) {
    view.append(el('div', { className: 'card' },
      el('h1', { textContent: 'Not rejected yet' }),
      el('p', { textContent: 'Click "Reject all" on this site\'s cookie banner and I\'ll watch what loads after.' })));
    actions.append(button('I already rejected', 'reject'));
    return;
  }

  const time = new Date(s.rejectedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const hits = Object.entries(s.hits).sort((a, b) => b[1].count - a[1].count);

  if (!hits.length) {
    view.append(el('div', { className: 'card honest' },
      el('h1', { textContent: 'They listened' }),
      el('p', { textContent: `No trackers since you rejected at ${time}.` })));
    actions.append(button('Reset', 'reset', 'link'));
    return;
  }

  const n = hits.length;
  const blocked = s.ruleIds?.length > 0;
  view.append(el('div', { className: 'card lied' },
    el('h1', { textContent: 'They didn\'t listen' }),
    el('p', { textContent: `${n} tracker${n > 1 ? 's' : ''} kept loading after you rejected at ${time}.` }),
    el('ul', {}, ...hits.map(([name, h]) =>
      el('li', {}, name, el('span', { textContent: `${h.count} request${h.count > 1 ? 's' : ''}` })))),
    ...(blocked ? [el('span', { className: 'chip', textContent: '✓ Blocked on this site' })] : [])));
  actions.append(
    blocked ? button('Unblock', 'unblock') : button('Block these on this site', 'block', 'primary'),
    button('Reset', 'reset', 'link'));
}

render();
chrome.storage.onChanged.addListener(render);
