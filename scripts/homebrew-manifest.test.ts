import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';

const SCRIPT = resolve(import.meta.dirname, 'homebrew-manifest.mjs');
const IPK = 'org.example.app_1.2.3_all.ipk';

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'homebrew-manifest-'));
  mkdirSync(join(root, 'public'));
  mkdirSync(join(root, 'out'));
  const appinfo = { id: 'org.example.app', version: '1.2.3', type: 'web', title: 'Example' };
  writeFileSync(join(root, 'public/appinfo.json'), JSON.stringify(appinfo));
  writeFileSync(join(root, 'package.json'), JSON.stringify({ description: 'An example' }));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function run(ipk: string) {
  const { status, stderr } = spawnSync(process.execPath, [SCRIPT, `out/${ipk}`, 'manifest.json'], {
    cwd: root,
    encoding: 'utf-8',
  });
  return { status, stderr, written: existsSync(join(root, 'manifest.json')) };
}

it('describes the app of appinfo.json and the .ipk it hashed', () => {
  const bytes = Buffer.from([0, 255, 13, 10, 128]);
  writeFileSync(join(root, 'out', IPK), bytes);
  expect(run(IPK)).toEqual({ status: 0, stderr: '', written: true });
  expect(JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf-8'))).toEqual({
    id: 'org.example.app',
    version: '1.2.3',
    type: 'web',
    title: 'Example',
    appDescription: 'An example',
    iconUri: 'https://raw.githubusercontent.com/Thazzr/chute/main/public/largeIcon.png',
    sourceUrl: 'https://github.com/Thazzr/chute',
    rootRequired: false,
    ipkUrl: IPK,
    ipkHash: { sha256: createHash('sha256').update(bytes).digest('hex') },
  });
});

it('writes nothing when the .ipk is missing', () => {
  const { status, stderr, written } = run(IPK);
  expect({ status, written }).toEqual({ status: 1, written: false });
  expect(stderr).toContain(`no such file or directory, open 'out/${IPK}'`);
});

it.each(['org.example.app_1.2.2_all.ipk', 'org.example.other_1.2.3_all.ipk'])(
  'writes nothing for %s, the .ipk of another build',
  (other) => {
    writeFileSync(join(root, 'out', other), 'package');
    const { status, stderr, written } = run(other);
    expect({ status, written }).toEqual({ status: 1, written: false });
    expect(stderr).toContain(`the .ipk is ${other}, appinfo.json needs ${IPK}`);
  },
);

it('writes nothing without a description', () => {
  writeFileSync(join(root, 'out', IPK), 'package');
  writeFileSync(join(root, 'package.json'), '{}');
  const { status, stderr, written } = run(IPK);
  expect({ status, written }).toEqual({ status: 1, written: false });
  expect(stderr).toContain('package.json has no description');
});
