// 检查生成好的网站：站内链接、图片和锚点是否都存在，草稿有没有漏出去。先运行 npm run build。
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

const files = (await readdir('dist', { recursive: true })).filter((f) => f.endsWith('.html') && !f.startsWith('admin'));
const html = new Map();
for (const f of files) html.set(f, await readFile(join('dist', f), 'utf8'));
const exists = (p) => stat(join('dist', p)).then((s) => s.isFile(), () => false);
const bad = new Set();
const decode = (s) => s.replaceAll('&amp;', '&').replaceAll('&#38;', '&');

for (const [file, text] of html) {
  const refs = [...text.matchAll(/\s(?:href|src|action|poster)="([^"]*)"/g)].map((m) => decode(m[1]));
  for (const m of text.matchAll(/\ssrcset="([^"]*)"/g)) refs.push(...m[1].split(',').map((x) => decode(x.trim().split(/\s+/)[0])));
  for (const ref of refs) {
    if (/^(https?:|data:|mailto:)/.test(ref)) continue;
    if (!ref.startsWith('/') && !ref.startsWith('#') && !ref.startsWith('?')) { bad.add(`${file} 里有写错的链接：${ref || '（空）'}`); continue; }
    const u = new URL(ref, `https://x/${file.replace(/index\.html$/, '')}`);
    let p = decodeURIComponent(u.pathname);
    if (p.startsWith('/api/')) continue;
    if (p.endsWith('/')) p += 'index.html';
    if (!(await exists(p))) { bad.add(`${file} 指向不存在的文件：${ref}`); continue; }
    const id = decodeURIComponent(u.hash.slice(1));
    const target = html.get(p.slice(1));
    if (id && target && !target.includes(`id="${id}"`)) bad.add(`${file} 指向不存在的位置：${ref}`);
  }
}
const works = (await readdir('src/content/works')).filter((f) => f.endsWith('.md'));
let drafts = 0;
for (const f of works) {
  const draft = /^draft: true$/m.test((await readFile(join('src/content/works', f), 'utf8')).split(/^---$/m)[1] ?? '');
  const shown = await exists(`/works/${f.slice(0, -3)}/index.html`);
  if (draft) drafts++;
  if (draft === shown) bad.add(draft ? `草稿被发布了：${f}` : `作品没有生成页面：${f}`);
}
for (const b of bad) console.error(b);
console.log(`检查了 ${files.length} 个页面、${works.length} 个作品（${drafts} 个草稿），${bad.size ? `发现 ${bad.size} 个问题` : '没有问题'}。`);
process.exit(bad.size ? 1 : 0);
