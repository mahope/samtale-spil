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

describe.each(['android.yml', 'ios.yml'])('%s', (name) => {
  const workflow = readFileSync(join(root, '.forgejo/workflows', name), 'utf8');
  const [beforeSteps, ...steps] = workflow.split(/^ {6}- /m);

  it('gives secrets only to release runs', () => {
    const withSecrets = steps.filter((step) => step.includes('secrets.'));
    expect(withSecrets.length).toBeGreaterThan(0);
    expect(beforeSteps).not.toContain('secrets.');
    for (const step of withSecrets) {
      const wholeStep = /^ {8}if: steps\.release\.outputs\.release == 'true'(?: && [^|\n]*)?$/m.test(step);
      for (const line of step.split('\n').filter((l) => l.includes('secrets.'))) {
        expect(wholeStep || line.includes("${{ steps.release.outputs.release == 'true' && secrets."), line.trim()).toBe(true);
      }
    }
  });

  it('uploads to the store only on release runs', () => {
    const uploads = steps.filter((step) => /play-upload\.py|ios-release\.sh/.test(step));
    expect(uploads).toHaveLength(1);
    expect(uploads[0]).toMatch(/^ {8}if: steps\.release\.outputs\.release == 'true'$/m);
  });
});

it.each(['ci.yml', 'safari.yml'])('%s uses no secrets', (name) => {
  expect(readFileSync(join(root, '.forgejo/workflows', name), 'utf8')).not.toContain('secrets.');
});
