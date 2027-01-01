import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// 正式网址，在 Cloudflare 的构建变量 SITE_URL 里设置。没设置时不生成站点地图和分享图地址，免得写错。
const site = process.env.SITE_URL || process.env.CF_PAGES_URL || undefined;

export default defineConfig({
  site,
  trailingSlash: 'always',
  integrations: site ? [sitemap({ filter: (page) => !page.includes('/admin') })] : [],
  image: { responsiveStyles: false },
});
