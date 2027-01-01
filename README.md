# 心一的作品

个人作品发布网站：游戏、工具、学习网站、桌面和手机应用，配截图、介绍、在线地址、源码和下载。

用 [Astro](https://astro.build) 生成静态页面，部署在 Cloudflare Pages；用开源的 [Sveltia CMS](https://github.com/sveltia/sveltia-cms) 做管理后台，内容直接存在这个仓库里，不需要数据库。

## 第一次上线

1. 打开 Cloudflare 控制台 → Workers 和 Pages → 创建 → **Pages** → 连接到 Git，选这个仓库。
2. 按下表填写，然后部署：

   | 设置 | 填写 |
   | --- | --- |
   | 生产分支 | `master` |
   | 框架预设 | Astro |
   | 构建命令 | `npm run build` |
   | 输出目录 | `dist` |
   | 环境变量 `SITE_URL` | 正式网址，例如 `https://works.example.com` |

3. 在项目的“自定义域”里绑定域名。

`SITE_URL` 用来生成分享链接和站点地图。改了以后要重新部署一次。

## 登录后台

地址是 `/admin/`，页脚也有入口。只有对这个仓库有写入权限的 GitHub 账号才能保存。两种登录方式任选一种。

**用访问令牌（不用额外设置）**

1. 打开 GitHub → Settings → Developer settings → Fine-grained tokens，新建令牌。
2. Repository access 只选这个仓库；Permissions 里把 Contents 设为 Read and write。
3. 在后台点“使用访问令牌登录”，粘贴令牌。令牌只存在当前浏览器里，不要发给别人，也不要在公用电脑上登录。

**用 GitHub 账号一键登录**

1. 打开 GitHub → Settings → Developer settings → OAuth Apps，新建应用。Homepage URL 填正式网址，Authorization callback URL 填 `正式网址/api/callback`。
2. 在 Cloudflare Pages 项目的“变量和机密”里添加 `GITHUB_CLIENT_ID` 和 `GITHUB_CLIENT_SECRET`，后者选“加密”。
3. 重新部署，然后在后台点“使用 GitHub 登录”。

## 日常使用

- **新增作品**：后台 → 作品 → 新建。填好名称、介绍、类型、截图和地址，右侧“别名”填网址里用的英文短名。
- **暂时隐藏**：打开作品里的“草稿”。页面不再显示，以后随时可以恢复。仓库是公开的，草稿文件在 GitHub 上仍然看得到。
- **删除作品**：勾选后点“删除”。
- **首页精选和顺序**：“首页精选”最多显示 12 个；“排序”数字越小越靠前。
- **安装包**：传到对应仓库的 GitHub Releases，再把链接填进“下载”。
- **图片**：上传时自动压缩成 WebP。没有截图的作品，会用名称做封面。

保存后 Cloudflare 会自动重新生成网站，等构建完成就能看到。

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
| 后台有哪些字段 | `public/admin/config.yml`，同时改 `src/content.config.ts` |
| 后台的 GitHub 登录 | `functions/api/` |
