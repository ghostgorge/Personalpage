// 生成后运行：标题字体只留下页面标题里真正用到的字，从约 800 KB 缩到几十 KB。
import { readFile, readdir, writeFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import subset from 'subset-font';

const chars = new Set('0123456789 ，。、！？：；（）《》“”…·—');
async function walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name !== 'admin') await walk(p);
    } else if (e.name.endsWith('.html')) {
      const html = await readFile(p, 'utf8');
      for (const m of html.matchAll(/<(h1|h2|h3|[a-z]+[^>]*\sdata-display)[^>]*>([\s\S]*?)<\/[a-z0-9]+>/g))
        for (const c of m[2].replace(/<[^>]+>/g, '')) chars.add(c);
    }
  }
}
await walk('dist');
const file = 'dist/fonts/display-chinese-simplified.woff2';
const out = await subset(await readFile(file), [...chars].join(''), { targetFormat: 'woff2' });
await writeFile(file, out);
console.log(`标题字体：${chars.size} 个字，${Math.round((await stat(file)).size / 1024)} KB`);
