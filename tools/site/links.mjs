// The pages are written for GitHub: they link README.md files and files outside docs. This turns such links into
// addresses that exist on the site.
import { existsSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';

/** Files in docs that are no pages: what comes with the blueprint is for whoever works in the repository. */
export const NOT_PAGES = ['blueprint/**', 'lessons/**'];
const noPage = (path) => /^(blueprint|lessons)\//.test(path);
const { owner, repository } = JSON.parse(readFileSync(new URL('../../project.json', import.meta.url), 'utf8'));
const MAIN = `https://github.com/${owner}/${repository}/blob/main`;

/**
 * @param {string} href a link as written in the page
 * @param {string} page the page inside docs, for example decisions/0001-one-model.md
 * @param {(path: string) => boolean} exists whether a path from the root of the repository exists
 */
export function siteLink(href, page, exists = existsSync) {
  if (/^([a-z][a-z+.-]*:|\/|#)/i.test(href)) return href;
  const [path, hash = ''] = href.split(/(?=#)/);
  const target = posix.join('docs', posix.dirname(page), decodeURI(path));
  if (!target.startsWith('docs/') || noPage(target.slice(5)) || !target.endsWith('.md')) {
    // A file that does not exist stays as it is, so that the check of the site finds it
    return exists(target) ? `${MAIN}/${encodeURI(target)}${hash}` : href;
  }
  return target.endsWith('/README.md') ? `${path.replace(/README\.md$/, '') || './'}${hash}` : href;
}

/** For VitePress: rewrites the links, and keeps Vue from running double braces in inline code. */
export function repositoryPages(md) {
  md.core.ruler.push('repository-pages', (state) => {
    for (const token of state.tokens.flatMap((block) => block.children ?? [])) {
      if (token.type === 'link_open') token.attrSet('href', siteLink(token.attrGet('href'), state.env.relativePath));
      if (token.type === 'code_inline') token.attrSet('v-pre', '');
    }
  });
}
