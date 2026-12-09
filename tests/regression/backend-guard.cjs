const { assertAppOrigin, validateBackendDestination, isProductionHost } = require('./config.cjs');

function installBackendGuard(context, { appOrigin, backendOrigin }) {
  let violation = null;
  const cleanups = [];
  let signalViolation;
  const violationPromise = new Promise(resolve => { signalViolation = resolve; });
  const reportViolation = error => {
    if (!violation) {
      violation = error.message;
      signalViolation(violation);
    }
  };

  context.route('**/*', async route => {
    try {
      const request = route.request();
      if (request.isNavigationRequest()) assertAppOrigin(request.url(), appOrigin);
      validateBackendDestination(request.url(), backendOrigin);
      const url = new URL(request.url());
      if (isProductionHost(url.hostname)) {
        throw new Error('Browser request to a Pond production domain was blocked.');
      }
    } catch (error) {
      reportViolation(error);
      await route.abort('blockedbyclient');
      return;
    }
    await route.continue();
  });

  context.routeWebSocket('**/*', route => {
    try {
      validateBackendDestination(route.url(), backendOrigin);
      const url = new URL(route.url());
      if (isProductionHost(url.hostname)) {
        throw new Error('WebSocket request to a Pond production domain was blocked.');
      }
      route.connectToServer();
    } catch (error) {
      reportViolation(error);
      route.close({ code: 1008, reason: 'Unexpected backend destination' });
    }
  });

  return {
    assertAppOrigin: url => assertAppOrigin(url, appOrigin),
    assertSafe: () => { if (violation) throw new Error(violation); },
    addCleanup: (label, cleanup) => cleanups.push({ label, cleanup }),
    async cleanup() {
      const failed = [];
      for (const item of cleanups.reverse()) {
        try { await item.cleanup(); }
        catch { failed.push(item.label); }
      }
      return failed;
    },
    waitForVisible: async locator => Promise.race([
      locator.waitFor({ state: 'visible' }),
      violationPromise.then(message => { throw new Error(message); }),
    ]),
    get violation() { return violation; },
  };
}

module.exports = { installBackendGuard };
