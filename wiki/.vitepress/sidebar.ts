// The sidebar and the top navigation, read from the pages themselves: a page's section is its
// folder, and its frontmatter carries its `title` and its `order` in that section. A page that would
// be missing from the navigation fails the build instead.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';

const SECTIONS = [
  { folder: 'guide', text: 'Using Chute' },
  { folder: 'help', text: 'Help' },
  { folder: 'contribute', text: 'Contributing' },
];

// Folders of the wiki that hold no pages.
const NO_PAGES = ['.vitepress', 'node_modules', 'public'];

function readPage(wikiDir: string, folder: string, file: string) {
  const { title, order } = matter.read(join(wikiDir, folder, file)).data;
  if (typeof title !== 'string' || typeof order !== 'number') {
    throw new Error(
      `wiki/${folder}/${file}: the frontmatter needs a \`title\` (text) and an \`order\` (number)`,
    );
  }
  return { text: title, link: `/${folder}/${file.replace(/\.md$/, '')}`, order };
}

export function buildSidebar(wikiDir: string) {
  const pages = readdirSync(wikiDir, { withFileTypes: true })
    .filter((entry) => !NO_PAGES.includes(entry.name))
    .flatMap((entry) =>
      entry.isDirectory()
        ? readdirSync(join(wikiDir, entry.name), { recursive: true, encoding: 'utf-8' }).map(
            (file) => `${entry.name}/${file.replaceAll('\\', '/')}`,
          )
        : entry.name,
    )
    .filter((path) => path.endsWith('.md') && path !== 'index.md');

  const folders = SECTIONS.map((section) => section.folder);
  for (const path of pages) {
    const [folder = '', ...rest] = path.split('/');
    if (!folders.includes(folder) || rest.length !== 1) {
      throw new Error(`wiki/${path}: a page belongs directly in one of ${folders.join(', ')}`);
    }
  }

  return SECTIONS.map(({ folder, text }) => ({
    text,
    items: pages
      .filter((path) => path.startsWith(`${folder}/`))
      .map((path) => readPage(wikiDir, folder, path.slice(folder.length + 1)))
      .sort((a, b) => a.order - b.order),
  }));
}
