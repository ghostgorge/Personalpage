---
title: "方寸 FANGCUN"
subtitle: "把撤销做成无限而且免费之后，这个推箱子反而更难了。"
categories:
  - 游戏
  - 桌面与手机应用
date: 2026-08-24
featured: false
order: 100
draft: false
cover: /src/assets/works/fangcun-1.webp
gallery:
  - image: /src/assets/works/fangcun-1.webp
    alt: "方寸 FANGCUN截图"
  - image: /src/assets/works/fangcun-2.webp
    alt: "方寸 FANGCUN截图"
  - image: /src/assets/works/fangcun-3.webp
    alt: "方寸 FANGCUN截图"
  - image: /src/assets/works/fangcun-4.webp
    alt: "方寸 FANGCUN截图"
repos:
  - https://github.com/ghostgorge/fangcun
downloads:
  - system: "Windows"
    version: "v4.0.0"
    url: https://github.com/ghostgorge/fangcun/releases/latest
    note: "到发布页下载。"
posts:
  - title: "把撤销做成无限且免费，这个推箱子反而更难了——方寸 FANGCUN"
    url: https://www.xinyixx.com/index.php/2026/08/24/fangcun/
---

经典推箱子的机制重构，80 关全部由求解器验证，每一关给出的目标步数都是移动步数的最优解。

## 特点

- **撤销不限次数**，只评价你最后走得怎么样，不惩罚试错。
- **提示压评级上限**：看一级提示最高两星，看二级最高一星，看完整解法不计评级。
- **时间回响**：踩上回响点开始录制，结束后场景回退，出现一个重放你刚才动作的分身。它能推箱子、踩压力板，也会挡你的路。
- 教学关只有两关，而且没有一个字的说明。

用 Python 和 pygame 编写。
