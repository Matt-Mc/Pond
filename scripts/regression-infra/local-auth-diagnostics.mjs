import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const AUTH_TABLES = new Set([
  'audit_log_entries', 'flow_state', 'identities', 'instances', 'mfa_amr_claims',
  'mfa_challenges', 'mfa_factors', 'one_time_tokens', 'refresh_tokens',
  'saml_providers', 'schema_migrations', 'sessions', 'sso_domains', 'sso_providers', 'users',
]);
const CATEGORY_MATCHERS = [
  [/database error listing users|error listing users/i, 'auth-list-users-database-error'],
  [/permission denied for (?:table|relation) users/i, 'postgres-auth-users-permission-denied'],
  [/relation [^\n]* does not exist/i, 'postgres-missing-relation'],
  [/column [^\n]* does not exist/i, 'postgres-missing-column'],
  [/foreign key constraint[^\n]*violates/i, 'postgres-foreign-key-violation'],
  [/duplicate key value[^\n]*violates unique constraint/i, 'postgres-unique-constraint-violation'],
  [/null value in column[^\n]*violates not-null constraint/i, 'postgres-not-null-violation'],
  [/too many clients already|remaining connection slots are reserved/i, 'postgres-connection-capacity'],
  [/connection refused|failed to connect to database|dial tcp/i, 'auth-database-connection-failure'],
];

export function classifyLocalAuthLogs(text) {
  // Auth emits JSON lines; decode JSON string fields before matching SQL identifiers.
  const decoded = text.split('\n').flatMap(line => {
    try {
      const value = JSON.parse(line);
      return Object.values(value || {}).filter(field => typeof field === 'string');
    } catch { return []; }
  });
  text = [text, ...decoded].join('\n');
  const categories = new Set();
  for (const [pattern, category] of CATEGORY_MATCHERS) {
    if (pattern.test(text)) categories.add(category);
  }
  if (categories.has('postgres-missing-relation')) {
    const relationPattern = /relation\s+(?:"([a-zA-Z_][a-zA-Z0-9_$.]*)"|([a-zA-Z_][a-zA-Z0-9_$.]*))\s+does not exist/gi;
    for (const match of text.matchAll(relationPattern)) {
      const relation = match[1] || match[2];
      const parts = relation.split('.');
      const table = parts.at(-1);
      const authQualified = parts.length > 1 && parts.at(-2) === 'auth';
      if (AUTH_TABLES.has(table) && (authQualified || parts.length === 1)) {
        categories.add(`postgres-missing-auth-relation:${table}`);
      }
    }
  }
  return [...categories].sort();
}

export async function readLocalAuthCategories() {
  const logs = await Promise.all(['auth', 'db'].map(async (service) => {
    try {
      const { stdout, stderr } = await execFileAsync('docker', [
        'logs', '--since', '5m', '--tail', '400', `supabase_${service}_pond-regression-local`,
      ], { encoding: 'utf8', timeout: 3000, maxBuffer: 1024 * 1024 });
      return [stdout, stderr].join('\n');
    } catch (error) {
      return [error?.stdout, error?.stderr].filter(value => typeof value === 'string').join('\n');
    }
  }));
  return classifyLocalAuthLogs(logs.join('\n'));
}
