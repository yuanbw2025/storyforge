// Only the disposable loopback snapshot serves this worker. Keep the normal
// stale-worker and Cache Storage cleanup for every other registration.
/** @param {string} html */
export function keepFrozenWorker(html) {
  const unregister = 'rs.forEach(function (r) { r.unregister(); });'
  const reload = 'if (navigator.serviceWorker.controller && !sessionStorage.getItem('
  if (html.split(unregister).length !== 2 || html.split(reload).length !== 2) {
    throw new Error('Review the loopback worker cleanup before creating the E2E snapshot')
  }
  return html.replace(unregister, `const root = location.origin + '/storyforge/';
                const controller = navigator.serviceWorker.controller;
                let frozen = false;
                rs.forEach(function (r) {
                  if (r.scope === root && r.active && r.active === controller &&
                      r.active.scriptURL === root + 'frozen-fixture-modules.js' && !r.installing && !r.waiting) {
                    frozen = true;
                  } else {
                    r.unregister();
                  }
                });`).replace(reload, 'if (!frozen && controller && !sessionStorage.getItem(')
}
