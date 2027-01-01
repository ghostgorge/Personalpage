---
title: "拾遗 ShiYi"
subtitle: "只读的数据恢复工具。恢复之前，就告诉你哪些文件是好的。"
categories:
  - 效率工具
  - 桌面与手机应用
date: 2026-09-04
featured: false
order: 100
draft: false
cover: /src/assets/works/shiyi-1.webp
gallery:
  - image: /src/assets/works/shiyi-1.webp
    alt: "拾遗 ShiYi截图"
repos:
  - https://github.com/ghostgorge/ShiYi
downloads:
  - system: "Windows"
    url: https://github.com/ghostgorge/ShiYi/releases/tag/ShiYI
    note: "不要下载到需要恢复的那个盘里。"
posts:
  - title: "拾遗 ShiYi：一个只读的数据恢复工具"
    url: https://www.xinyixx.com/index.php/2026/09/04/shiyi/
---

误删、误格式化之后，它只做恢复这一件事，而且从不往源盘写入。

- **先判断，再恢复**：不用导出完才发现一半是坏的。
- **扫不出东西时，告诉你为什么**。
- **两种扫描**：快速扫描适合刚删除的文件，完整扫描适合格式化和分区损坏，都能中断续扫。
- 支持 NTFS、exFAT 和 FAT。

做不到的也写清楚：全盘写零、SSD 执行过 TRIM，或者没有解锁的 BitLocker 卷，数据都找不回来。
