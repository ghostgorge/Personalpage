---
title: "弈局 ChessForge"
subtitle: "从走法生成开始手写的国际象棋引擎，六档难度，弱档也不会乱走。"
categories:
  - 游戏
  - 桌面与手机应用
date: 2026-08-24
featured: false
order: 100
draft: false
cover: /src/assets/works/chessforge-1.webp
gallery:
  - image: /src/assets/works/chessforge-1.webp
    alt: "弈局 ChessForge截图"
  - image: /src/assets/works/chessforge-2.webp
    alt: "弈局 ChessForge截图"
  - image: /src/assets/works/chessforge-3.webp
    alt: "弈局 ChessForge截图"
repos:
  - https://github.com/ghostgorge/ChessForge
posts:
  - title: "第一版走法生成全是错的，而它不崩溃、不报错——弈局 ChessForge"
    url: https://www.xinyixx.com/index.php/2026/08/24/chessforge/
---

可以人机对弈、双人对弈，也有残局模式。棋子是矢量绘制，音效由代码合成，不依赖外部资源。

## 特点

- 走法生成用标准的 perft 结果逐一核对过。
- 难度从新手到大师，弱档靠限制搜索深度，不靠随机走烂棋。
- 残局题经过完整搜索验证。
- 对局时显示形势和棋谱，支持悔棋、提示和翻转棋盘。

用 Python、pygame 和 numpy 编写，目前需要从源码运行。
