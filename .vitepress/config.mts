import { withMermaid } from 'vitepress-plugin-mermaid';
import project from '../project.json' with { type: 'json' };
import { repositoryPages, NOT_PAGES } from '../tools/site/links.mjs';
import { sidebar } from '../tools/site/pages.mjs';

const base = `/${project.repository}/`;
const here = `https://${project.owner.toLowerCase()}.github.io${base}`;

export default withMermaid({
  title: project.title,
  description: `How ${project.title} works, and why`,
  base,
  srcDir: 'docs',
  srcExclude: NOT_PAGES,
  rewrites: { ':dir/README.md': ':dir/index.md' },
  markdown: { config: repositoryPages },
  // Made after the pages; tools/site/check.mjs looks at the finished site
  ignoreDeadLinks: [/\/model\//],
  themeConfig: {
    search: { provider: 'local' },
    nav: [
      { text: 'Is it running?', link: '/health' },
      { text: 'Status', link: '/status' },
      { text: 'Model', link: `${here}model/`, target: '_blank' },
      { text: 'GitHub', link: `https://github.com/${project.owner}/${project.repository}` },
    ],
    outline: [2, 3],
    sidebar: sidebar('docs'),
  },
});
