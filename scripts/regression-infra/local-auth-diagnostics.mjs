import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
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
  const categories = new Set();
  for (const [pattern, category] of CATEGORY_MATCHERS) {
    if (pattern.test(text)) categories.add(category);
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
