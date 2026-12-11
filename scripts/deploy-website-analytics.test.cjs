const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const bash = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : '/bin/bash';
const script = fs.readFileSync(path.join(__dirname, 'deploy-website-analytics.sh'), 'utf8');
const bashPath = value => value.replaceAll('\\', '/').replace(/^([A-Za-z]):\//, (_, drive) => `/${drive.toLowerCase()}/`);

for (const scenario of ['success', 'build-failure', 'verification-failure', 'health-failure']) {
  test(`deployment sequence: ${scenario}`, () => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'parasports-deploy-test-'));
    try {
      const repo = path.join(temp, 'repo');
      const bin = path.join(temp, 'bin');
      fs.mkdirSync(bin, { recursive: true });
      fs.mkdirSync(path.join(repo, 'scripts'), { recursive: true });
      const migration = path.join(repo, 'api-server/prisma/migrations/20261211000000_website_analytics_demo');
      fs.mkdirSync(migration, { recursive: true });
      fs.writeFileSync(path.join(migration, 'migration.sql'), 'SELECT 1;');
      const periodMigration = path.join(repo, 'api-server/prisma/migrations/20261211010000_analytics_direct_values_period');
      fs.mkdirSync(periodMigration, { recursive: true });
      fs.writeFileSync(path.join(periodMigration, 'migration.sql'), 'SELECT 2;');
      fs.writeFileSync(path.join(repo, 'docker-compose.yml'), 'services: {}');
      fs.writeFileSync(path.join(repo, '.env'), 'DEPLOY_TEST_ONLY=true\n');
      fs.writeFileSync(path.join(repo, 'scripts/deploy-website-analytics.sh'), script);
      fs.writeFileSync(path.join(bin, 'git'), '#!/usr/bin/env bash\necho test-commit\n', { mode: 0o755 });
      fs.writeFileSync(path.join(bin, 'docker'), `#!/usr/bin/env bash
printf '%s ' "$@" >> "$TRACE"
printf '\\n' >> "$TRACE"
if [[ "$1" == inspect ]]; then echo sha256:test-image; exit 0; fi
if [[ "$1" == tag ]]; then exit 0; fi
[[ "$1" == compose ]] || exit 80
shift
while [[ "\${1:-}" == -f ]]; do shift 2; done
case "\${1:-}" in
  version) exit 0 ;;
  ps) echo test-container ;;
  build) [[ "$SCENARIO" != build-failure ]] ;;
  run) [[ "$SCENARIO" != verification-failure ]] ;;
  up) if [[ "$*" == *--wait* && "$SCENARIO" == health-failure ]]; then exit 1; fi ;;
  exec) if [[ "$*" == *pg_dump* ]]; then printf 'test-dump'; elif [[ "$*" == *pg_restore* || "$*" == *psql* ]]; then cat >/dev/null; fi ;;
  *) exit 81 ;;
esac
`, { mode: 0o755 });
      const trace = path.join(temp, 'trace.log');
      const env = { ...process.env, SCENARIO: scenario, TRACE: bashPath(trace), MOCK_BIN: bashPath(bin), ANALYTICS_BACKUP_DIR: bashPath(path.join(temp, 'backups')) };
      const pathKey = Object.keys(env).find(key => key.toLowerCase() === 'path') || 'PATH';
      env[pathKey] = bin + path.delimiter + env[pathKey];
      const result = spawnSync(bash, ['-c', 'export PATH="$MOCK_BIN:$PATH"; source scripts/deploy-website-analytics.sh'], { cwd: repo, env, encoding: 'utf8', timeout: 30000 });
      assert.equal(result.status, scenario === 'success' ? 0 : 1, result.stderr || result.stdout);
      const calls = fs.readFileSync(trace, 'utf8');
      assert(!/\b(down|--force-reset|migrate reset)\b/.test(calls));
      assert(calls.indexOf('pg_dump') < calls.indexOf('build api web'));
      if (scenario === 'build-failure') {
        assert(!calls.includes(' psql '));
        assert(!calls.includes(' up '));
      } else {
        assert(calls.indexOf('build api web') < calls.indexOf(' psql '));
        assert(calls.indexOf(' psql ') < calls.indexOf('verify-website-analytics.cjs'));
      }
      if (scenario === 'verification-failure') assert(!calls.includes(' up '));
      if (scenario === 'health-failure') assert(calls.includes('rollback.yml up -d --no-deps --no-build api web'));
      if (scenario === 'success') assert(calls.includes('up -d --no-deps --no-build --wait --wait-timeout 180 api web'));
    } finally {
      const tempBase = path.resolve(os.tmpdir()) + path.sep;
      if (!path.resolve(temp).startsWith(tempBase)) throw new Error('Unsafe test cleanup path');
      fs.rmSync(temp, { recursive: true, force: true });
    }
  });
}
