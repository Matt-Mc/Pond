import { isIP } from 'node:net';

export const PRODUCTION_PROJECT_REF = 'qlknhfwqjmcaanxeldyz';

export function requireRegressionEnvironment(env = process.env) {
  const required = [
    'POND_TEST_PROJECT_REF',
    'POND_TEST_TARGET_KIND',
    'POND_TEST_SUPABASE_URL',
    'POND_TEST_SUPABASE_ANON_KEY',
    'POND_TEST_SUPABASE_SERVICE_ROLE_KEY',
    'POND_TEST_USER_A_EMAIL',
    'POND_TEST_USER_A_PASSWORD',
    'POND_TEST_USER_B_EMAIL',
    'POND_TEST_USER_B_PASSWORD',
    'POND_TEST_EMPTY_EMAIL',
    'POND_TEST_EMPTY_PASSWORD',
  ];
  const missing = required.filter((name) => !env[name]);
  if (missing.length) throw new Error(`Missing required regression settings: ${missing.join(', ')}`);

  if (env.POND_TEST_PROJECT_REF === PRODUCTION_PROJECT_REF) {
    throw new Error('Refusing to reset the production Pond Supabase project.');
  }
  if (env.POND_TEST_TARGET_KIND !== 'isolated') {
    throw new Error('Set POND_TEST_TARGET_KIND=isolated only for a dedicated disposable test project.');
  }
  if (!/^[a-z0-9]{20}$/.test(env.POND_TEST_PROJECT_REF)) {
    throw new Error('POND_TEST_PROJECT_REF must be a Supabase project reference.');
  }
  if (env.POND_TEST_DATA_DISPOSABLE !== '1') {
    throw new Error('Set POND_TEST_DATA_DISPOSABLE=1 only for a dedicated disposable test project.');
  }
  if (env.POND_TEST_USER_A_PASSWORD.length < 16 || env.POND_TEST_USER_B_PASSWORD.length < 16 || env.POND_TEST_EMPTY_PASSWORD.length < 16) {
    throw new Error('Each regression password must be at least 16 characters.');
  }
  const emails = ['POND_TEST_USER_A_EMAIL', 'POND_TEST_USER_B_EMAIL', 'POND_TEST_EMPTY_EMAIL']
    .map((name) => {
      if (env[name] !== env[name].trim()) throw new Error(`${name} must not contain surrounding whitespace.`);
      return env[name].toLowerCase();
    });
  if (new Set(emails).size !== emails.length) throw new Error('Regression account emails must be distinct.');

  let target;
  try {
    target = new URL(env.POND_TEST_SUPABASE_URL);
  } catch {
    throw new Error('POND_TEST_SUPABASE_URL must be a valid HTTPS Supabase project URL.');
  }
  if (target.protocol !== 'https:' || target.hostname !== `${env.POND_TEST_PROJECT_REF}.supabase.co` || target.port || target.username || target.password || target.pathname !== '/' || target.search || target.hash) {
    throw new Error('POND_TEST_SUPABASE_URL must exactly match the configured test project reference.');
  }
  if (isIP(target.hostname)) throw new Error('IP-based Supabase targets are not permitted.');
  if (env.POND_TEST_SUPABASE_SERVICE_ROLE_KEY === env.POND_TEST_SUPABASE_ANON_KEY) {
    throw new Error('A distinct service role key is required for fixture setup.');
  }

  return { projectRef: env.POND_TEST_PROJECT_REF, baseUrl: target.origin };
}
