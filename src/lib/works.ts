import { getCollection, type CollectionEntry } from 'astro:content';
import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';
import { join } from 'node:path';
import sharp from 'sharp';

const files = import.meta.glob<ImageMetadata>('/src/assets/works/**/*.{webp,png,jpg,jpeg,gif,avif}', {
  eager: true,
  import: 'default',
});

export const CATEGORIES = [
  { slug: 'games', name: '游戏', hue: 28, chroma: 0.09 },
  { slug: 'learning', name: '教育学习', hue: 155, chroma: 0.06 },
  { slug: 'tools', name: '效率工具', hue: 245, chroma: 0.08 },
  { slug: 'data', name: '数据与金融', hue: 205, chroma: 0.055 },
  { slug: 'art', name: '数字艺术', hue: 345, chroma: 0.08 },
  { slug: 'apps', name: '桌面与手机应用', hue: 75, chroma: 0.06 },
  { slug: 'ai', name: 'AI 应用', hue: 290, chroma: 0.07 },
] as const;

export const PLATFORMS = ['网页', 'Windows', '安卓', '开源'] as const;

export type Pic = { meta: ImageMetadata; alt: string };
export type Work = CollectionEntry<'works'>['data'] & {
  id: string;
  href: string;
  entry: CollectionEntry<'works'>;
  coverPic?: Pic;
  tiny?: string;
  small?: string;
  large?: string;
  pics: Pic[];
  hue: number;
  chroma: number;
  platforms: string[];
};

/** 后台存的是 /src/assets/works/xxx.webp；图片被删掉时返回 undefined，不影响整站生成。 */
function find(path?: string): ImageMetadata | undefined {
  if (!path) return undefined;
  return files[path] ?? files['/src/assets/works/' + path.split('/').pop()];
}

/** 从封面取主色的色相和浓度，亮度交给样式决定，这样深浅两种外观都能看清文字。 */
async function tint(path?: string): Promise<[number, number] | undefined> {
  const key = Object.keys(files).find((k) => k === path || k.endsWith('/' + path?.split('/').pop()));
  if (!path || !key) return undefined;
  const { data } = await sharp(join(process.cwd(), key))
    .removeAlpha()
    .toColourspace('srgb')
    .resize(28, 28, { fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const bins = Array.from({ length: 24 }, () => ({ w: 0, a: 0, b: 0 }));
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  let total = 0;
  for (let i = 0; i + 2 < data.length; i += 3) {
    const [r, g, b] = [lin(data[i] / 255), lin(data[i + 1] / 255), lin(data[i + 2] / 255)];
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    const c = Math.hypot(A, B);
    total++;
    if (c < 0.02) continue;
    const bin = bins[Math.floor((((Math.atan2(B, A) * 180) / Math.PI + 360) % 360) / 15) % 24];
    bin.w += c;
    bin.a += A * c;
    bin.b += B * c;
  }
  const top = bins.reduce((x, y) => (y.w > x.w ? y : x));
  if (top.w / total < 0.004) return [260, 0.006];
  const a = top.a / top.w;
  const b = top.b / top.w;
  const hue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  return [Math.round(hue), Number(Math.min(0.1, Math.max(0.03, Math.hypot(a, b) * 0.8)).toFixed(3))];
}

async function build(entry: CollectionEntry<'works'>): Promise<Work> {
  const d = entry.data;
  const pics = d.gallery.flatMap((g, i) => {
    const meta = find(g.image);
    return meta ? [{ meta, alt: g.alt || `${d.title}截图 ${i + 1}` }] : [];
  });
  const cover = find(d.cover) ?? pics[0]?.meta;
  const coverPath = find(d.cover) ? d.cover : d.gallery.find((g) => find(g.image))?.image;
  const [hue, chroma] = (await tint(coverPath)) ?? [CATEGORIES.find((c) => c.name === d.categories[0])?.hue ?? 245, 0.07];
  const make = async (width: number) =>
    cover && (await getImage({ src: cover, width: Math.min(width, cover.width), format: 'webp', quality: 72 })).src;
  const systems = d.downloads.map((x) => x.system).join(' ');
  const platforms = [
    (d.links.length > 0 || /网页/.test(systems)) && '网页',
    /windows/i.test(systems) && 'Windows',
    /安卓|android/i.test(systems) && '安卓',
    /mac/i.test(systems) && 'macOS',
    /ios|iphone|ipad/i.test(systems) && 'iOS',
    d.repos.length > 0 && '开源',
  ].filter((x): x is string => Boolean(x));
  return {
    ...d,
    id: entry.id,
    entry,
    href: `/works/${entry.id}/`,
    pics,
    coverPic: cover && { meta: cover, alt: pics[0]?.alt ?? `${d.title}封面` },
    tiny: (await make(128)) || undefined,
    small: (await make(480)) || undefined,
    large: (await make(960)) || undefined,
    hue,
    chroma,
    platforms,
  };
}

let cache: Promise<Work[]> | undefined;
export function getWorks(): Promise<Work[]> {
  const run = async () => {
    const all = await getCollection('works', ({ data }) => !data.draft);
    const list = await Promise.all(all.map(build));
    return list.sort((a, b) => a.order - b.order || +b.date - +a.date || a.title.localeCompare(b.title, 'zh'));
  };
  if (import.meta.env.DEV) return run();
  return (cache ??= run());
}

/** 没有截图的作品，用名字的前几个字做封面。 */
export const mono = (title: string) => title.match(/^[\u4e00-\u9fff]{1,4}/)?.[0] ?? title.replace(/\s/g, '').slice(0, 4);

export const ymd = (d: Date) => d.toISOString().slice(0, 10);
export const zhDate = (d: Date | string) => {
  const [y, m, day] = (typeof d === 'string' ? d : ymd(d)).split('-').map(Number);
  return `${y} 年 ${m} 月 ${day} 日`;
};
export const tintStyle = (w: { hue: number; chroma: number }) => `--h:${w.hue};--c:${w.chroma}`;
export const catSlug = (name: string) => CATEGORIES.find((c) => c.name === name)?.slug;
