import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { appBuild } from './appBuild';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'app-build-'));
  vi.stubEnv('GIT_DIR', dir);
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf-8' }).trim();

it("adds the commit's UTC day and seven characters of it to a nightly's version, and nothing to another", () => {
  git('init', '-q', '--bare');
  vi.stubEnv('TZ', 'Europe/Berlin');
  vi.stubEnv('GIT_COMMITTER_DATE', '2026-12-31T00:30:00+01:00');
  const identity = ['-c', 'user.name=Test', '-c', 'user.email=test@example.test'];
  const tree = git('write-tree');
  const commit = git(...identity, 'commit-tree', tree, '-m', 'commit');
  git('update-ref', 'HEAD', commit);

  expect(appBuild('0.15.0', 'true')).toBe(`0.15.0+nightly.20261230.${commit.slice(0, 7)}`);
  expect(appBuild('0.15.0', 'false')).toBe('0.15.0');
  expect(appBuild('0.15.0', undefined)).toBe('0.15.0');
});

it('fails the build without a commit to name, and on a flag that is neither "true" nor "false"', () => {
  expect(() => appBuild('0.15.0', 'true')).toThrow('not a git repository');
  expect(() => appBuild('0.15.0', '')).toThrow('NIGHTLY is ""');
});
