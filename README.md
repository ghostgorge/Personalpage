# 心一的作品

个人作品发布网站：游戏、工具、学习网站、桌面和手机应用，配截图、介绍、在线地址、源码和下载。

用 [Astro](https://astro.build) 生成静态页面，部署在 Cloudflare Workers；用开源的 [Sveltia CMS](https://github.com/sveltia/sveltia-cms) 做管理后台，内容直接存在这个仓库里，不需要数据库。

## 第一次上线

1. 打开 Cloudflare 控制台 → Workers 和 Pages → 创建，连接到 Git，选这个仓库。项目名用 `personalpage`；想用别的名字，要同时改 `wrangler.jsonc` 里的 `name`。
2. 按下表填写，然后部署：

   | 设置 | 填写 |
   | --- | --- |
   | 生产分支 | `master` |
   | 构建命令 | `npm run build` |
   | 部署命令 | `npx wrangler deploy` |
   | 构建变量 `SITE_URL` | 正式网址，例如 `https://works.example.com` |

3. 在项目的“设置 → 域和路由”里绑定域名。

`SITE_URL` 用来生成站点地图和分享时的图片。它要加在**构建**的变量里，不是运行时的变量；改了以后要重新部署一次。

也可以建成 Pages 项目：没有部署命令，输出目录填 `dist`，其余相同。

## 登录后台

地址是 `/admin/`，页脚也有入口。只有对这个仓库有写入权限的 GitHub 账号才能保存。两种登录方式任选一种。

**用访问令牌（不用额外设置）**

1. 打开 GitHub → Settings → Developer settings → Fine-grained tokens，新建令牌。
2. Repository access 只选这个仓库；Permissions 里把 Contents 设为 Read and write。
3. 在后台点“使用访问令牌登录”，粘贴令牌。令牌只存在当前浏览器里，不要发给别人，也不要在公用电脑上登录。

**用 GitHub 账号一键登录**

1. 打开 GitHub → Settings → Developer settings → OAuth Apps，新建应用。Homepage URL 填正式网址，Authorization callback URL 填 `正式网址/api/callback`。
2. 在 Cloudflare 项目的“设置 → 变量和机密”里添加 `GITHUB_CLIENT_ID` 和 `GITHUB_CLIENT_SECRET`，后者类型选“密钥”。
3. 重新部署，然后在后台点“使用 GitHub 登录”。

## 日常使用

- **新增作品**：后台 → 作品 → 新建。填好名称、介绍、类型、截图和地址，右侧“别名”填网址里用的英文短名。
- **暂时隐藏**：打开作品里的“草稿”。页面不再显示，以后随时可以恢复。仓库是公开的，草稿文件在 GitHub 上仍然看得到。
- **删除作品**：勾选后点“删除”。
- **首页精选和顺序**：“首页精选”最多显示 12 个；“排序”数字越小越靠前。
- **安装包**：传到对应仓库的 GitHub Releases，再把链接填进“下载”。
- **首页小组件**：后台 → 网站设置 → 网站信息 → 首页小组件。去掉哪个，首页就不显示哪个。
- **图片**：上传时自动压缩成 WebP。没有截图的作品，会用名称做封面。

保存后 Cloudflare 会自动重新生成网站，等构建完成就能看到。

## 主题和小组件

右上角的圆形按钮可以切换主题：“流光”是默认主题，毛玻璃风格，有浅色和深色；“黑洞”只有深色。选择保存在访客自己的浏览器里。

首页小组件用的都是免费、不需要密钥的公开接口：

| 内容 | 来源 | 怎么取 |
| --- | --- | --- |
| 天气、城市搜索 | [Open-Meteo](https://open-meteo.com)（非商业用途免费） | 访客的浏览器直接请求 |
| 每日一句 | [一言](https://hitokoto.cn) | 访客的浏览器直接请求 |
| 空间站位置 | [Where the ISS at](https://wheretheiss.at) | `/api/sky`，有缓存 |
| 地震 | [美国地质调查局](https://earthquake.usgs.gov) | `/api/sky`，有缓存 |
| 资讯标题 | 奇客 Solidot、少数派、IT 之家的公开 RSS | `/api/news`，缓存 15 分钟 |
| 访客大致在哪座城市 | Cloudflare 按网络地址估算 | `/api/here`，不做记录 |

地球上的陆地来自 [Natural Earth](https://www.naturalearthdata.com)（公有领域），只画陆地，不画国界。某个接口取不到时，对应的小组件会给出提示或隐藏，不影响其他内容。

## 在电脑上修改

需要 Node.js 22。

```bash
npm install
npm run dev      # 边改边看
npm run build    # 生成网站，结果在 dist
npm run check    # 检查站内链接、图片和草稿
npm run refresh  # 更新文章列表和仓库的更新时间
```

| 想改什么 | 在哪里 |
| --- | --- |
| 作品内容 | `src/content/works/` |
| 作品图片 | `src/assets/works/` |
| 网站名称、公众号、备案号 | `src/data/site.json` |
| 颜色和字体 | `src/styles/global.css` |
| “流光”主题的封面和背景 | `src/scripts/flow.ts` |
| “黑洞”主题的黑洞和作品轨道 | `src/scripts/cosmos.ts` |
| 天气、每日一句、资讯 | `src/components/Today.astro`、`src/scripts/today.ts` |
| 地球 | `src/scripts/globe.ts` |
| 后台有哪些字段 | `public/admin/config.yml`，同时改 `src/content.config.ts` |
| 后台的 GitHub 登录、小组件接口 | `functions/api/` |
