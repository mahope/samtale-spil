// The stores only get a build from an app-v tag or a manual run with the upload field on (scripts/store/release-check.sh).
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../..');
const script = join(root, 'scripts/store/release-check.sh');
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version as string;
const versionFiles = ['package.json', 'android/app/build.gradle', 'ios/App/App.xcodeproj/project.pbxproj'];
const tmp = mkdtempSync(join(tmpdir(), 'release-check-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

function check(env: { EVENT: string; REF: string; UPLOAD?: string }, cwd = root) {
  const output = join(tmp, 'output');
  writeFileSync(output, '');
  const run = spawnSync('bash', [script], {
    cwd,
    env: { NODE_ENV: 'test', PATH: process.env.PATH, GITHUB_OUTPUT: output, ...env },
    encoding: 'utf8',
  });
  return { ok: run.status === 0, output: readFileSync(output, 'utf8').trim(), text: run.stdout + run.stderr };
}

describe('release-check.sh', () => {
  it.each([
    ['a push to master', { EVENT: 'push', REF: 'refs/heads/master', UPLOAD: '' }],
    ['a pull request', { EVENT: 'pull_request', REF: 'refs/pull/1/head', UPLOAD: '' }],
    ['a pull request with a crafted ref', { EVENT: 'pull_request', REF: `refs/tags/app-v${version}`, UPLOAD: 'true' }],
    ['another tag', { EVENT: 'push', REF: `refs/tags/v${version}`, UPLOAD: '' }],
    ['a branch named like the tag', { EVENT: 'push', REF: `refs/heads/app-v${version}`, UPLOAD: '' }],
    ['a manual run without the field', { EVENT: 'workflow_dispatch', REF: 'refs/heads/master', UPLOAD: 'false' }],
    ['a manual run with an empty field', { EVENT: 'workflow_dispatch', REF: 'refs/heads/master', UPLOAD: '' }],
  ])('does not release on %s', (_, env) => {
    expect(check(env)).toMatchObject({ ok: true, output: 'release=false' });
  });

  it.each([
    ['the tag for this version', { EVENT: 'push', REF: `refs/tags/app-v${version}`, UPLOAD: '' }],
    ['a manual run on master with the field on', { EVENT: 'workflow_dispatch', REF: 'refs/heads/master', UPLOAD: 'true' }],
  ])('releases on %s', (_, env) => {
    expect(check(env)).toMatchObject({ ok: true, output: 'release=true' });
  });

  it.each([
    ['a tag for another version', { EVENT: 'push', REF: 'refs/tags/app-v0.0.1', UPLOAD: '' }],
    ['a tag that only starts with this version', { EVENT: 'push', REF: `refs/tags/app-v${version}-test`, UPLOAD: '' }],
    ['an upload from another branch', { EVENT: 'workflow_dispatch', REF: 'refs/heads/feature', UPLOAD: 'true' }],
  ])('stops on %s', (_, env) => {
    expect(check(env)).toMatchObject({ ok: false, output: '' });
  });

  it.each([
    ['android/app/build.gradle', /versionName ".*"/, 'versionName "0.0.1"'],
    ['ios/App/App.xcodeproj/project.pbxproj', /MARKETING_VERSION = .*;/, 'MARKETING_VERSION = 0.0.1;'],
  ])('stops when %s has another version', (file, from, to) => {
    const copy = mkdtempSync(join(tmp, 'repo-'));
    for (const f of versionFiles) {
      mkdirSync(dirname(join(copy, f)), { recursive: true });
      copyFileSync(join(root, f), join(copy, f));
    }
    const env = { EVENT: 'push', REF: `refs/tags/app-v${version}` };
    expect(check(env, copy).ok).toBe(true);
    writeFileSync(join(copy, file), readFileSync(join(copy, file), 'utf8').replace(from, to));
    expect(check(env, copy)).toMatchObject({ ok: false, output: '' });
  });
});

// Any use of the secrets context in an expression, also secrets['X'] and toJSON(secrets)
const usesSecrets = (text: string) => /\$\{\{[^}]*\bsecrets\b/.test(text);
const releaseOnlyStep = /^ {8}if: steps\.release\.outputs\.release == 'true'(?: && [^|\n]*)?\n {8}[a-z#]/m;
const releaseOnlyValue = /^ +\w+: \$\{\{ steps\.release\.outputs\.release == 'true' && secrets\.\w+ \|\| '' \}\}$/;

describe.each(['android.yml', 'ios.yml'])('%s', (name) => {
  const workflow = readFileSync(join(root, '.forgejo/workflows', name), 'utf8');
  const [beforeSteps, stepList, ...more] = workflow.split(/^ {4}steps:\n/m);
  const steps = stepList.split(/^ {6}- /m).slice(1);

  it('gives secrets only to release runs', () => {
    expect(more).toEqual([]);
    expect(usesSecrets(beforeSteps)).toBe(false);
    const withSecrets = steps.filter(usesSecrets);
    expect(withSecrets.length).toBeGreaterThan(0);
    for (const step of withSecrets.filter((s) => !releaseOnlyStep.test(s))) {
      for (const line of step.split('\n').filter(usesSecrets)) expect(line).toMatch(releaseOnlyValue);
    }
  });

  it('uploads to the store only on release runs', () => {
    const uploads = steps.filter((step) => /^ +(?:run: )?(?:bash|python3) scripts\/store\/(?:play-upload\.py|ios-release\.sh)/m.test(step));
    expect(uploads).toHaveLength(1);
    expect(uploads[0]).toMatch(releaseOnlyStep);
  });
});

it.each(['ci.yml', 'safari.yml'])('%s uses no secrets', (name) => {
  expect(usesSecrets(readFileSync(join(root, '.forgejo/workflows', name), 'utf8'))).toBe(false);
});

// A tag can be moved to other code; a commit cannot. The Android and iOS jobs hold the signing keys.
it.each(['android.yml', 'ci.yml', 'ios.yml', 'safari.yml'])('%s pins every external step to a commit', (name) => {
  const uses = readFileSync(join(root, '.forgejo/workflows', name), 'utf8').match(/^ *(?:- )?uses: .+$/gm) ?? [];
  expect(uses.length).toBeGreaterThan(0);
  for (const line of uses) expect(line).toMatch(/uses: \S+@[0-9a-f]{40} # v\d/);
});
