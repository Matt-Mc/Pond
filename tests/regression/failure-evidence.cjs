const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function writeFailureEvidence({ config, testInfo, page, backendBlocked, cleanupFailures, pageStats }) {
  const dir = path.resolve('tests/.runtime/evidence/failures');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const key = `${testInfo.project.name}\n${testInfo.title}`;
  const file = `${createHash('sha256').update(key).digest('hex').slice(0, 20)}.json`;
  let finalPath = null;
  try { finalPath = new URL(page.url()).pathname; } catch {}
  const evidence = {
    schemaVersion: 1,
    targetKind: process.env.POND_TEST_TARGET_KIND,
    targetOrigin: config.baseUrl,
    projectRef: config.projectRef,
    sourceRevision: config.sourceRevision,
    project: testInfo.project.name,
    test: testInfo.title,
    status: testInfo.status,
    expectedStatus: testInfo.expectedStatus,
    failureClass: testInfo.error?.name || null,
    finalPath,
    viewport: page?.viewportSize() || null,
    backendDestinationBlocked: Boolean(backendBlocked),
    cleanupFailureLabels: cleanupFailures,
    pageErrors: pageStats.pageErrors,
    consoleErrors: pageStats.consoleErrors,
    failedRequests: pageStats.failedRequests,
    capturedAt: new Date().toISOString(),
    credentialsIncluded: false,
    requestBodiesIncluded: false,
    rawErrorsIncluded: false,
  };
  fs.writeFileSync(path.join(dir, file), `${JSON.stringify(evidence, null, 2)}\n`, { mode: 0o600 });
}

module.exports = { writeFailureEvidence };
