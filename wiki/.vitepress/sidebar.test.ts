import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { buildSidebar } from './sidebar.ts';

function wiki(t: TestContext, pages: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'wiki-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const all = { 'index.md': '', 'guide/a.md': page('A', 1), 'help/h.md': page('H', 1), ...pages };
  for (const [path, text] of Object.entries({ 'contribute/c.md': page('C', 1), ...all })) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

const page = (title: string, order: number) => `---\ntitle: '${title}'\norder: ${order}\n---\n`;

test('lists every page under its section, by order', (t) => {
  const dir = wiki(t, { 'guide/a.md': page('Later: a', 10), 'guide/z.md': page('First', 9) });
  const sections = buildSidebar(dir).map(({ text, items }) => [
    text,
    items.map((item) => `${item.text} ${item.link}`),
  ]);
  assert.deepEqual(sections, [
    ['Using Chute', ['First /guide/z', 'Later: a /guide/a']],
    ['Help', ['H /help/h']],
    ['Contributing', ['C /contribute/c']],
  ]);
});

test('names the page that has no title or no order', (t) => {
  for (const text of ['---\ntitle: A\n---\n', '---\norder: 1\n---\n']) {
    assert.throws(
      () => buildSidebar(wiki(t, { 'help/bad.md': text })),
      /wiki\/help\/bad\.md: .*order/,
    );
  }
});

test('refuses a page the sidebar would not show', (t) => {
  for (const path of ['stray.md', 'other/page.md', 'guide/deep/page.md']) {
    assert.throws(() => buildSidebar(wiki(t, { [path]: page('X', 1) })), {
      message: `wiki/${path}: a page belongs directly in one of guide, help, contribute`,
    });
  }
});
