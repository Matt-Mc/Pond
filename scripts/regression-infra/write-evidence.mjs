import { mkdir, writeFile } from 'node:fs/promises';

const evidence = {
  workflow: process.env.GITHUB_WORKFLOW ?? 'local',
  run_id: process.env.GITHUB_RUN_ID ?? null,
  run_attempt: process.env.GITHUB_RUN_ATTEMPT ?? null,
  commit_sha: process.env.EVIDENCE_SOURCE_SHA ?? process.env.GITHUB_SHA ?? 'local',
  environment: process.env.EVIDENCE_ENVIRONMENT ?? 'isolated-preview',
  project_ref: process.env.EVIDENCE_PROJECT_REF ?? null,
  preview_url: process.env.EVIDENCE_PREVIEW_URL ? new URL(process.env.EVIDENCE_PREVIEW_URL).origin : null,
  app_origin: process.env.EVIDENCE_APP_ORIGIN ? new URL(process.env.EVIDENCE_APP_ORIGIN).origin : null,
  deployment_url: process.env.EVIDENCE_DEPLOYMENT_URL ? new URL(process.env.EVIDENCE_DEPLOYMENT_URL).origin : null,
  result: process.env.EVIDENCE_RESULT ?? 'unknown',
  recorded_at: new Date().toISOString(),
  browser_credentials_included: false,
  service_role_key_included: false,
};

await mkdir('evidence', { recursive: true });
await writeFile('evidence/run.json', `${JSON.stringify(evidence, null, 2)}\n`, { mode: 0o600 });
if (process.env.GITHUB_STEP_SUMMARY) {
  const rows = [
    ['Commit', evidence.commit_sha],
    ['Environment', evidence.environment],
    ['Project ref', evidence.project_ref ?? 'not reached'],
    ['Preview / app', evidence.preview_url ?? evidence.app_origin ?? 'not deployed'],
    ['Result', evidence.result],
  ];
  const summary = `## Pond regression evidence\n\n| Item | Value |\n| --- | --- |\n${rows.map(([key, value]) => `| ${key} | ${String(value).replaceAll('|', '\\|')} |`).join('\n')}\n`;
  await writeFile(process.env.GITHUB_STEP_SUMMARY, summary, { flag: 'a' });
}
