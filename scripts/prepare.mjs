// 开发和生成前运行：把后台程序和标题字体从依赖包复制到 public/，不走外部网络。
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const cms = 'node_modules/@sveltia/cms/dist';
await mkdir('public/admin', { recursive: true });
// 后台默认从国外 CDN 取翻译、图标和字体。改成本站自带，国内打开更稳。
// 升级后台后如果提示“没有找到”，说明写法变了，后台仍会回到默认地址，不影响使用。
const LOCAL = [
  [/https:\/\/unpkg\.com\/@sveltia\/cms@[\d.]+\/locales/g, '/admin/vendor/locales', 'node_modules/@sveltia/cms/locales/zh-CN.json', 'locales/zh-CN.json'],
  [/https:\/\/cdn\.jsdelivr\.net\/fontsource\/fonts\/material-symbols-outlined:vf@[\d.]+\/latin-wght-normal\.woff2/g, '/admin/vendor/icons.woff2', 'node_modules/@fontsource-variable/material-symbols-outlined/files/material-symbols-outlined-icons-wght-normal.woff2', 'icons.woff2'],
  [/https:\/\/cdn\.jsdelivr\.net\/fontsource\/fonts\/source-sans-3:vf@[\d.]+\/latin-wght-normal\.woff2/g, '/admin/vendor/sans.woff2', 'node_modules/@fontsource-variable/source-sans-3/files/source-sans-3-latin-wght-normal.woff2', 'sans.woff2'],
  [/https:\/\/cdn\.jsdelivr\.net\/fontsource\/fonts\/source-sans-3:vf@[\d.]+\/latin-wght-italic\.woff2/g, '/admin/vendor/sans-italic.woff2', 'node_modules/@fontsource-variable/source-sans-3/files/source-sans-3-latin-wght-italic.woff2', 'sans-italic.woff2'],
  [/https:\/\/cdn\.jsdelivr\.net\/fontsource\/fonts\/noto-sans-mono@[\d.]+\/latin-400-normal\.woff2/g, '/admin/vendor/mono.woff2', 'node_modules/@fontsource/noto-sans-mono/files/noto-sans-mono-latin-400-normal.woff2', 'mono.woff2'],
];
await rm('public/admin/vendor', { recursive: true, force: true });
await mkdir('public/admin/vendor/locales', { recursive: true });
let code = await readFile(join(cms, 'sveltia-cms.js'), 'utf8');
for (const [from, to, file, name] of LOCAL) {
  const next = code.replace(from, to);
  if (next === code) {
    console.warn(`后台资源没有找到：${name}，将使用默认地址。`);
    continue;
  }
  await cp(file, join('public/admin/vendor', name));
  code = next;
}
// 拼音转写只在生成网址短名时用到，同样放在本站。
const roman = 'node_modules/@sindresorhus/transliterate';
await mkdir('public/admin/vendor/transliterate', { recursive: true });
for (const f of ['index.js', 'replacements.js', 'locale-replacements.js', 'license']) await cp(join(roman, f), join('public/admin/vendor/transliterate', f));
code = code.replace(/let t=`https:\/\/unpkg\.com\/\$\{e\}`/, (m) => `if(e==="@sindresorhus/transliterate")return location.origin+"/admin/vendor/transliterate";${m}`);
await writeFile('public/admin/sveltia-cms.js', code);
await rm('public/admin/chunks', { recursive: true, force: true });
await cp(join(cms, 'chunks'), 'public/admin/chunks', { recursive: true, filter: (f) => !f.endsWith('.map') });

const font = 'node_modules/@fontsource/smiley-sans/files';
await mkdir('public/fonts', { recursive: true });
for (const f of await readdir(font)) {
  const m = f.match(/smiley-sans-(latin|chinese-simplified)-400-italic\.woff2$/);
  if (m) await cp(join(font, f), `public/fonts/display-${m[1]}.woff2`);
}
