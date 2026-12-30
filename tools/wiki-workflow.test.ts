// The part of the wiki's workflow (wiki.yml) that decides which version of the pages is built.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { jobText, readYaml, stepScript, stepText } from './workflow-text';

const STEP = 'Take the pages about the app from the latest release';
const wiki = readYaml('workflows/wiki.yml');

it('a pull request builds its own pages, every other run those of the latest release', () => {
  expect(stepText(wiki, STEP)).toContain("        if: github.event_name != 'pull_request'\n");
});

it('the token can only read, and only the step that asks for the release has it', () => {
  expect(wiki).toMatch(/^permissions:\n {2}contents: read\n/m);
  expect(wiki).not.toContain(': write');
  expect(wiki.match(/github\.token|secrets[.:]/g)).toHaveLength(1);
  expect(stepText(wiki, STEP)).toContain('GH_TOKEN: ${{ github.token }}\n');
  expect(stepScript(wiki, STEP)).not.toMatch(/\b(npm|npx|node)\b/);
  expect(jobText(wiki, 'build')).toContain('persist-credentials: false\n');
});

describe('the pages of the latest release', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'wiki-pages-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const git = (cwd: string, ...args: string[]) =>
    execFileSync(
      'git',
      ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', ...args],
      { cwd, stdio: 'ignore' },
    );

  /** Commits exactly these files, each with the version as its text. */
  const commit = (remote: string, version: string, files: string[]) => {
    rmSync(join(remote, 'wiki'), { recursive: true, force: true });
    for (const file of files) {
      mkdirSync(dirname(join(remote, 'wiki', file)), { recursive: true });
      writeFileSync(join(remote, 'wiki', file), version);
    }
    git(remote, 'add', '-A');
    git(remote, 'commit', '--no-gpg-sign', '-m', version);
  };

  /** Runs the step on main, where GitHub answers with `latest`, and returns the wiki's files. */
  const run = (latest: string) => {
    const remote = join(dir, 'remote');
    mkdirSync(remote);
    git(remote, 'init', '-b', 'main');
    const shared = ['index.md', 'guide/a.md', 'help/a.md', 'contribute/a.md', 'public/a.webp'];
    commit(remote, 'released', [...shared, 'guide/old.md', 'contribute/old.md', 'public/old.webp']);
    git(remote, 'tag', '--no-sign', '-a', 'v0.1.0', '-m', 'notes');
    const added = ['guide/new.md', 'help/new.md', 'contribute/new.md', 'public/new.webp'];
    commit(remote, 'main', [...shared, ...added, '.vitepress/config.ts', 'package.json']);
    git(dir, 'clone', '--depth=1', '--no-tags', pathToFileURL(remote).href, 'work');
    const answer = latest ? `echo ${latest}` : 'exit 1';
    writeFileSync(
      join(dir, 'gh'),
      `#!/bin/bash\n[ "$*" = "api repos/owner/repo/releases/latest --jq .tag_name" ] || exit 1\n${answer}\n`,
      { mode: 0o755 },
    );
    const cwd = join(dir, 'work', 'wiki');
    const { status } = spawnSync('bash', ['-e', '-c', stepScript(wiki, STEP)], {
      cwd,
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, GITHUB_REPOSITORY: 'owner/repo' },
    });
    const files = readdirSync(cwd, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name));
    return {
      status,
      files: Object.fromEntries(
        files.map((file) => [
          file.slice(cwd.length + 1).replaceAll('\\', '/'),
          readFileSync(file, 'utf-8'),
        ]),
      ),
    };
  };

  it('replace the pages about the app as a whole, lie over the pictures, and leave the rest to main', () => {
    expect(run('v0.1.0')).toEqual({
      status: 0,
      files: {
        'index.md': 'released',
        'guide/a.md': 'released',
        'guide/old.md': 'released',
        'help/a.md': 'released',
        'public/a.webp': 'released',
        'public/old.webp': 'released',
        'public/new.webp': 'main',
        'contribute/a.md': 'main',
        'contribute/new.md': 'main',
        '.vitepress/config.ts': 'main',
        'package.json': 'main',
      },
    });
  });

  it.each(['', 'v9.9.9'])('fail the job when the release "%s" cannot be found', (latest) => {
    expect(run(latest).status).not.toBe(0);
  });
});
