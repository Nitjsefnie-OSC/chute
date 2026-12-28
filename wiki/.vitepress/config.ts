import { join } from 'node:path';
import { defineConfig } from 'vitepress';
import { buildSidebar } from './sidebar.ts';

const REPOSITORY = 'https://github.com/Thazzr/chute';
const BASE = '/chute/';
const sidebar = buildSidebar(join(import.meta.dirname, '..'));

export default defineConfig({
  base: BASE,
  lang: 'en',
  title: 'Chute',
  description: 'a client for Silo',
  cleanUrls: true,
  appearance: 'dark',
  // VitePress does not put the base in front of a link in `head`.
  head: [['link', { rel: 'icon', type: 'image/png', href: `${BASE}logo.png` }]],
  themeConfig: {
    logo: '/logo.png',
    // Each section opens on its first page.
    nav: sidebar.map(({ text, items }) => ({ text, link: items[0].link })),
    sidebar,
    search: { provider: 'local' },
    socialLinks: [{ icon: 'github', link: REPOSITORY }],
    editLink: { pattern: `${REPOSITORY}/edit/main/wiki/:path`, text: 'Edit this page' },
  },
  // VitePress checks the links in a page's text, but not those of the home page's buttons and cards.
  transformPageData({ relativePath, frontmatter }, { siteConfig }) {
    for (const { link } of [
      ...(frontmatter.hero?.actions ?? []),
      ...(frontmatter.features ?? []),
    ]) {
      if (link.startsWith('/') && !siteConfig.pages.includes(`${link.slice(1)}.md`)) {
        throw new Error(`wiki/${relativePath}: dead link ${link}`);
      }
    }
  },
});
