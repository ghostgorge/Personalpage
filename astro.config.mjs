import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// 绑定自己的域名后，在 Cloudflare Pages 里把环境变量 SITE_URL 设成正式网址。
const site = process.env.SITE_URL || process.env.CF_PAGES_URL || 'https://personalpage.pages.dev';

export default defineConfig({
  site,
  trailingSlash: 'always',
  integrations: [sitemap({ filter: (page) => !page.includes('/admin') })],
  image: { responsiveStyles: false },
});
