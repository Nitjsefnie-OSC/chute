// The script in a clone as CI makes it: two commits deep, without tags, of a remote beside it.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, expect, it } from 'vitest';

const SCRIPT = resolve(import.meta.dirname, 'release-guide.mjs');

let dir: string;
let remote: string;

const gitIn = (cwd: string, ...args: string[]) =>
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', ...args], {
    cwd,
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
const git = (...args: string[]) => gitIn(remote, ...args);

/** Commits, with a change to `file` when one is given, and returns the abbreviated sha. */
const commit = (message: string, file?: string, text = message) => {
  if (file) {
    mkdirSync(dirname(join(remote, file)), { recursive: true });
    writeFileSync(join(remote, file), text);
    git('add', file);
  }
  git('commit', '--allow-empty', '--no-gpg-sign', '-m', message);
  return git('rev-parse', '--short', 'HEAD');
};
const release = (version: string, body = '') =>
  commit(`chore(release): ${version}\n\n${body}`, 'package.json', JSON.stringify({ version }));
const tag = (name: string) => git('tag', '--no-sign', '-a', name, '-m', 'notes');

/** Merges the branch `work` into main as GitHub does for a pull request. */
const merge = (message = 'Merge pull request #1') => {
  git('checkout', '-q', 'main');
  git('merge', '-q', '--no-ff', '--no-gpg-sign', '-m', message, 'work');
};
const branch = () => git('checkout', '-q', '-B', 'work');

/** Runs the script on the remote's current commit, for the tag or for a pull request. */
const run = (named = '') => {
  const clone = mkdtempSync(join(dir, 'clone-'));
  gitIn(clone, 'init', '-q');
  gitIn(clone, 'remote', 'add', 'origin', pathToFileURL(remote).href);
  gitIn(clone, 'fetch', '-q', '--no-tags', '--depth=2', 'origin', git('rev-parse', 'HEAD'));
  gitIn(clone, 'checkout', '-q', 'FETCH_HEAD');
  const result = spawnSync(process.execPath, [SCRIPT, named], { cwd: clone, encoding: 'utf-8' });
  return { code: result.status, output: result.stdout + result.stderr };
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'release-guide-'));
  remote = join(dir, 'remote');
  execFileSync('git', ['init', '-q', '-b', 'main', remote]);
  git('config', 'uploadpack.allowAnySHA1InWant', 'true');
  git('config', 'uploadpack.allowFilter', 'true');
  commit('feat: of the last release');
  release('0.1.0');
  tag('v0.1.0');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it("names every feature since the last normal release that has no text, with the line that covers it, in the release's pull request", () => {
  const bare = commit('feat: bare');
  tag('v0.2.0-rc.1');
  const scoped = commit('feat(player)!: scoped', 'wiki/contribute/quality.md');
  tag('nightly');
  commit('feat: with its page', 'wiki/guide/player.md');
  commit('feat: with its help', 'wiki/help/faq.md');
  commit('feat: with its place on the home page', 'wiki/index.md');
  const later = commit('feat: with a later text');
  commit(`docs: the later text\n\nThe reason.\n\nGuide: ${later} wiki/guide/player.md`);
  commit('fix: no feature');
  // None of these covers its feature: too short, unfilled, and nothing said before the next line.
  const notes = [`${bare.slice(0, 6)} a reason`, `${bare} <page or reason>`, `${scoped}\nmore`];
  commit(`docs: notes\n\n${notes.map((note) => `Guide: ${note}`).join('\n')}`);
  branch();
  release('0.2.0');
  merge('feat: a merge is no feature of its own');

  const failed = run();
  expect(failed.code).toBe(1);
  expect(failed.output.match(/feat\S*: .*/g)).toEqual(['feat(player)!: scoped', 'feat: bare']);

  const missing = failed.output.match(/Guide: .*/g) ?? [];
  expect(missing).toEqual([scoped, bare].map((sha) => `Guide: ${sha} <page or reason>`));
  const filled = missing.map((line) => line.replace(/<.*>/, 'none, because nothing shows'));
  branch();
  commit(`chore: notes\n\n${filled.join('\n')}`);
  merge();
  // Main already has the version, as in the run that releases it.
  expect(run('v0.2.0')).toMatchObject({ code: 0 });
});

it('checks the push that releases, whether its tag exists or not', () => {
  release('0.2.0');
  const sha = commit('feat: after the version was raised');
  expect(run('v0.2.0')).toMatchObject({ code: 1, output: expect.stringContaining(sha) });
  tag('v0.2.0');
  expect(run('v0.2.0')).toMatchObject({ code: 1, output: expect.stringContaining(sha) });
});

it('leaves a pull request alone that raises no version, even while the last one has no tag yet', () => {
  release('0.2.0');
  branch();
  commit("feat: a contributor's");
  merge();
  expect(run()).toMatchObject({ code: 0 });
});

it('leaves a pull request alone that takes a failed release back', () => {
  commit('feat: without a text');
  release('0.2.0');
  branch();
  release('0.1.0');
  merge();
  expect(run()).toMatchObject({ code: 0 });
});

it('fails when there is no earlier release to count from', () => {
  git('tag', '-d', 'v0.1.0');
  expect(run('v0.2.0').code).toBe(1);
});
