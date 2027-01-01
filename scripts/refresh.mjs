// 手动运行 npm run refresh：更新博客文章和仓库信息的快照。取不到时保留原来的内容。
import { readFile, readdir, writeFile } from 'node:fs/promises';

const decode = (s) =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();
const get = async (url) => {
  const r = await fetch(url, { headers: { 'user-agent': 'personalpage-refresh' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
};
const save = (f, v) => writeFile(f, JSON.stringify(v, null, 1) + '\n');

try {
  const { blog } = JSON.parse(await readFile('src/data/site.json', 'utf8'));
  const posts = await get(`${blog}/wp-json/wp/v2/posts?per_page=80&_fields=id,date,link,title`);
  await save('src/data/posts.json', posts.map((p) => ({ id: p.id, title: decode(p.title.rendered), url: p.link, date: p.date.slice(0, 10) })));
  console.log(`文章：${posts.length} 篇`);
} catch (e) {
  console.error('文章没有更新：', e.message);
}

const old = JSON.parse(await readFile('src/data/repos.json', 'utf8'));
const names = new Set();
for (const f of await readdir('src/content/works')) {
  const md = await readFile(`src/content/works/${f}`, 'utf8');
  if (/^draft: true/m.test(md)) continue;
  for (const m of (md.match(/^repos:\n((?: {2}- .*\n)+)/m)?.[1] ?? '').matchAll(/github\.com\/([\w.-]+\/[\w.-]+)/g)) names.add(m[1]);
}
const next = {};
for (const full of names) {
  const name = full.split('/')[1];
  try {
    const r = await get(`https://api.github.com/repos/${full}`);
    next[name] = { language: r.language, created: r.created_at.slice(0, 10), pushed: r.pushed_at.slice(0, 10) };
  } catch (e) {
    if (old[name]) next[name] = old[name];
    console.error('没有更新：', e.message);
  }
}
await save('src/data/repos.json', next);
console.log(`仓库：${Object.keys(next).length} 个`);
