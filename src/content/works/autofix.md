---
title: "autofix"
subtitle: "微信里那堆乱文件，看一眼预览，点两下就归好类。"
categories:
  - 效率工具
  - 桌面与手机应用
date: 2026-12-26
featured: true
order: 12
draft: false
cover: /src/assets/works/autofix-1.webp
gallery:
  - image: /src/assets/works/autofix-1.webp
    alt: "空间页：用不同大小和颜色的方块显示各个文件夹和文件占用的空间"
  - image: /src/assets/works/autofix-2.webp
    alt: "autofix 整理页：微信文件按发票票据、合同协议、会议纪要等分组，每个文件旁边标出原来的名字"
  - image: /src/assets/works/autofix-3.webp
    alt: "autofix 首页：可以放心清理 1.24 GB，下方是微信文件、下载文件夹、重复文件、大文件、软件等卡片"
  - image: /src/assets/works/autofix-4.webp
    alt: "整理下载文件夹的预览：一串乱码名的 PDF 被改名为设备采购合同，另一个被识别为电子发票"
  - image: /src/assets/works/autofix-5.webp
    alt: "清理页：系统垃圾和浏览器缓存默认勾选，聊天图片、大文件、安装包默认不勾选"
  - image: /src/assets/works/autofix-6.webp
    alt: "软件页：列出每个软件是否可以移动以及原因"
repos:
  - https://github.com/ghostgorge/autofix
downloads:
  - system: "Windows 10 / 11（64 位）"
    version: "v0.3.0"
    url: https://github.com/ghostgorge/autofix/releases/latest
    note: "双击就能用。"
posts:
  - title: "《autofix》：微信里那堆乱文件，点两下就归好类"
    url: https://www.xinyixx.com/index.php/2026/12/26/autofix/
---

Windows 上的文件整理小工具，一个 exe，不用安装。程序不联网，文件不会离开你的电脑。

## 它能做什么

- **整理**：把下载、桌面或微信里的文件按类型、名称、内容、大小归类。名字是乱码也不怕，它会打开看一眼，认出合同和发票再改名。动手前先预览，随时可以撤销。
- **空间**：用方块大小显示空间被谁吃了，双击文件夹往里钻。
- **清理**：只清缓存和临时文件，不碰书签、密码、登录状态和聊天记录；还能找出重复文件和大文件。
- **软件**：告诉你哪些软件能挪位置，哪些不要动。

## 先说清楚

- 微信文件默认是复制，不是移动，不影响聊天窗口打开文件。
- 缓存和临时文件是直接删除的，不能还原；你自己的文件只会进回收站。
- 扫描成图片的 PDF 读不出文字，只能按文件名归类。微信加密保存的聊天图片会跳过。
