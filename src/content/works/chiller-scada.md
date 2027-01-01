---
title: "冷站群控监控系统"
subtitle: "冷站设备的实时监控与控制，工艺流程画面会动。"
categories:
  - 数据与金融
  - 效率工具
date: 2026-07-15
featured: false
order: 100
draft: true
repos:
  - https://github.com/ghostgorge/chiller-scada
---

104 个点位，覆盖机组、水泵、冷却塔和电表。画面用 SVG 绘制，实时读数、启停颜色和管路流动都在同一张图上。

- 支持 Modbus-TCP 轮询和 MQTT 接入，断线自动重连。
- 实时曲线、参数下发、点位表导出。
- 附带模拟设备，不接真实设备也能联调。
