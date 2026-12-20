import { lieFor, isRejectClick, siteOf } from './lib.js';

const GRACE_MS = 1500; // requests already in flight when you clicked Reject don't count

// sites: { [site]: { rejectedAt, hits: { [tracker]: { count, pattern } }, ruleIds: [] } }
// All writes go through one queue so concurrent requests don't lose counts.
let queue = Promise.resolve();
function update(fn) {
  queue = queue.catch(() => {}).then(async () => { // one failure mustn't jam every later write
    const { sites = {} } = await chrome.storage.local.get('sites');
    const result = await fn(sites);
    await chrome.storage.local.set({ sites });
    return result;
  });
  return queue;
}

const tabSite = new Map(); // tabId -> site of its top-level page
async function siteForTab(tabId) {
  if (!tabSite.has(tabId)) {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    tabSite.set(tabId, tab && siteOf(tab.url));
  }
  return tabSite.get(tabId);
}

async function paintBadge(tabId, s) {
  const lies = s ? Object.keys(s.hits).length : 0;
  const text = !s ? '' : lies ? String(lies) : '✓';
  await chrome.action.setBadgeText({ tabId, text }).catch(() => {});
  if (s) await chrome.action.setBadgeBackgroundColor({ tabId, color: lies ? '#d93025' : '#188038' }).catch(() => {});
}

async function repaintSite(site) {
  const { sites = {} } = await chrome.storage.local.get('sites');
  for (const [tabId, s] of tabSite) if (s === site) paintBadge(tabId, sites[site]);
}

chrome.webRequest.onBeforeRequest.addListener((d) => {
  if (d.tabId < 0) return; // service workers etc., see README limits
  if (d.type === 'main_frame') {
    tabSite.set(d.tabId, siteOf(d.url));
    return;
  }
  const lie = lieFor(d.url);
  if (!lie) return;
  (async () => {
    const site = await siteForTab(d.tabId);
    const s = await update((sites) => {
      const s = sites[site];
      if (!s || d.timeStamp < s.rejectedAt + GRACE_MS) return null;
      const h = (s.hits[lie.name] ||= { count: 0, pattern: lie.pattern });
      h.count++;
      return s;
    });
    if (s) paintBadge(d.tabId, s);
  })();
}, { urls: ['<all_urls>'] });

chrome.tabs.onUpdated.addListener(async (tabId, _info, tab) => {
  const site = siteOf(tab.url);
  tabSite.set(tabId, site);
  const { sites = {} } = await chrome.storage.local.get('sites');
  paintBadge(tabId, sites[site]);
});
chrome.tabs.onRemoved.addListener((tabId) => tabSite.delete(tabId));

const markRejected = (site) => update((sites) => {
  sites[site] ||= { rejectedAt: Date.now(), hits: {}, ruleIds: [] };
});

const actions = {
  async click(msg, sender) {
    if (!sender.tab || !isRejectClick(msg.text, msg.inConsent)) return;
    const site = siteOf(sender.tab.url);
    tabSite.set(sender.tab.id, site);
    await markRejected(site);
  },
  reject: ({ site }) => markRejected(site),
  reset: ({ site }) => update(async (sites) => {
    if (sites[site]) await unblock(sites[site]);
    delete sites[site];
  }),
  block: ({ site }) => update(async (sites) => {
    const s = sites[site];
    if (!s) return;
    await unblock(s);
    const ids = (await chrome.declarativeNetRequest.getDynamicRules()).map((r) => r.id);
    let next = Math.max(0, ...ids) + 1;
    const patterns = [...new Set(Object.values(s.hits).map((h) => h.pattern))];
    // ponytail: initiatorDomains misses trackers started from a third-party iframe on the page.
    const addRules = patterns.map((p) => ({
      id: next++,
      priority: 1,
      action: { type: 'block' },
      condition: { urlFilter: '||' + p, initiatorDomains: [site, 'www.' + site] },
    }));
    await chrome.declarativeNetRequest.updateDynamicRules({ addRules });
    s.ruleIds = addRules.map((r) => r.id);
  }),
  unblock: ({ site }) => update(async (sites) => { if (sites[site]) await unblock(sites[site]); }),
};

async function unblock(s) {
  if (s.ruleIds?.length) await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: s.ruleIds });
  s.ruleIds = [];
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const run = actions[msg.type];
  if (!run) return;
  run(msg, sender).catch(console.error).then(async () => {
    const site = msg.site || (sender.tab && siteOf(sender.tab.url));
    if (site) await repaintSite(site);
    reply();
  });
  return true; // keep the channel open for the async reply
});
