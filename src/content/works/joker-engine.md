---
title: "小丑引擎"
subtitle: "熟悉的扑克牌型，配上一台可以亲手改装的计分机器。"
categories:
  - 游戏
date: 2026-09-17
featured: false
order: 100
draft: false
cover: /src/assets/works/joker-engine-1.webp
gallery:
  - image: /src/assets/works/joker-engine-1.webp
    alt: "小丑引擎截图"
  - image: /src/assets/works/joker-engine-2.webp
    alt: "小丑引擎截图"
  - image: /src/assets/works/joker-engine-3.webp
    alt: "小丑引擎截图"
  - image: /src/assets/works/joker-engine-4.webp
    alt: "小丑引擎截图"
repos:
  - https://github.com/ghostgorge/PockerRogue
---

最终得分 = 筹码 × 倍率。牌型给你一个起点，然后往上装：小丑牌、牌面增强、封蜡、版本、牌型升级。装到某一步，几个零件突然咬合在一起，分数从四位数跳到八位数。

## 玩法

- 每一关在地图上选一条路：小盲注、精英、事件或宝箱，第三层固定是首领。
- 每个节点结算后进一次商店。
- 一场默认 4 次出牌、3 次弃牌，选牌后会给出完整计算的预计得分。
- 小丑牌可以拖动调序，顺序会改变算式。
- 四档难度，打通之后还有无尽模式。

中英双语，一局大约 20～30 分钟。用 Python 编写，目前需要从源码运行。
