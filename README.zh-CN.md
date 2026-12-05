# 樱花落下的河畔

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![three.js](https://img.shields.io/badge/three.js-r160-blue.svg)](https://threejs.org/)
[![无需构建](https://img.shields.io/badge/构建-无需-green.svg)](#本地运行)
[![纯静态](https://img.shields.io/badge/站点-静态-orange.svg)](#本地运行)
[![English](https://img.shields.io/badge/Language-English-blue.svg)](README.md)
[![中文](https://img.shields.io/badge/语言-中文-red.svg)](README.zh-CN.md)

> 🌸 用 three.js 程序化生成的春日河畔：可以漫步、在茶屋许愿，也能寄出一张春日明信片。

**[English](README.md)**

---

## 📖 项目简介

`樱花落下的河畔 / 桜の舞う川辺` 是一个用原生 ES Module 与本地打包 three.js（r160）构建的单页 WebGL 场景。河流、河岸、樱花树、木桥、茶屋、小舟与纸伞全部在运行时程序化搭建，所有纹理由代码绘制到 canvas 上，不加载任何外部图片、音频或模型文件。

## ✨ 功能

- 🌸 **樱花与落瓣**：实例化花簇、飘落的花瓣，可开关「樱雨」。
- 🌊 **河畔场景**：弯曲河道、木桥、茶屋、栈桥、小舟与纸伞，用固定随机种子生成。
- 🌅 **三种氛围**：春日／黄昏／夜晚，天空、光照与材质同步变化。
- 🏮 **茶屋许愿**：从三种心愿中选一枚，放一盏河灯顺水漂过木桥。
- 📝 **花枝短笺**：点击短笺阅读春日小诗。
- 💌 **春日明信片**：独立场景绘制带邮戳与印章的明信片，完成后可保存到本地。
- 🖱️ **交互**：拖拽环视、滚轮远近，轻触树冠／纸伞／短笺／茶屋，`Esc` 关闭弹窗。
- 📦 **零构建**：直接 ES Module 引用 `vendor/three.module.js`，任意静态服务器可运行。

## 🚀 本地运行

```bash
python3 -m http.server 4175
# → http://localhost:4175
```

也可用任意静态服务器（`npx serve .`）。页面从本地 `vendor/` 加载 three.js，无需 npm install，也无需联网。

## 📁 目录结构

```
├── index.html              # 页面、界面与弹窗
├── style.css               # 布局与纸墨风格
├── main.js                 # 程序化场景、交互、明信片绘制
├── vendor/
│   └── three.module.js     # 打包的 three.js r160（MIT）
├── README.md
├── README.zh-CN.md
└── LICENSE
```

原有的空目录 `assets/` 与空文件 `樱花落下的河畔.txt` 并非项目内容，未纳入本仓库。

## 📝 出处说明

本项目为**复刻／学习作品**，原始创意与参考资料来自：

- **[Tato 灵感发芽站｜AI 实战与项目笔记](https://pcnnazt82xpf.feishu.cn/wiki/Dms2w3aiViqqKgkD7uwco8Nbndf)**（土豆 / Tato）

该文档仅作为灵感与参考来源，不代表原作者背书。这里的 3D 场景是使用 three.js 独立实现的非商业作品。

第三方声明：`vendor/three.module.js` 为 three.js r160，采用 MIT 许可证，原始许可声明已保留在打包源码中。

## 📄 许可证

MIT © skywalkerqqq — 详见 [LICENSE](LICENSE)。
