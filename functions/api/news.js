// 读取几家科技媒体公开的 RSS，只取标题、链接和时间，点击后去原网站看。
const FEEDS = [
  { name: '奇客 Solidot', home: 'https://www.solidot.org', url: 'https://www.solidot.org/index.rss' },
  { name: '少数派', home: 'https://sspai.com', url: 'https://sspai.com/feed' },
  { name: 'IT 之家', home: 'https://www.ithome.com', url: 'https://www.ithome.com/rss/' },
];
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', ldquo: '“', rdquo: '”', mdash: '—', ndash: '–', hellip: '…' };
const decode = (s) =>
  s.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|(\w+));/gi, (all, hex, dec, name) => {
    if (name) return NAMED[name] ?? all;
    const n = hex ? parseInt(hex, 16) : Number(dec);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
const pick = (xml, tag) => {
  const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
  if (!m) return '';
  const raw = m[1].trim();
  return raw.startsWith('<![CDATA[') ? decode(raw.slice(9, raw.lastIndexOf(']]>'))).trim() : decode(raw).trim();
};

export function parse(xml, max = 6) {
  const out = [];
  for (const part of xml.split(/<item[\s>]/).slice(1, max * 2)) {
    const [title, url, date] = [pick(part, 'title'), pick(part, 'link'), Date.parse(pick(part, 'pubDate'))];
    if (title && /^https:\/\//.test(url)) out.push({ title: title.slice(0, 120), url, date: date || null });
    if (out.length === max) break;
  }
  return out;
}

export async function onRequestGet() {
  const sources = await Promise.all(
    FEEDS.map(async ({ name, home, url }) => {
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; rss-reader)' }, cf: { cacheTtl: 900, cacheEverything: true } });
        return { name, home, items: r.ok ? parse(await r.text()) : [] };
      } catch {
        return { name, home, items: [] };
      }
    }),
  );
  const list = sources.filter((s) => s.items.length);
  return Response.json({ sources: list }, { status: list.length ? 200 : 502, headers: { 'Cache-Control': list.length ? 'public, max-age=900' : 'no-store' } });
}
