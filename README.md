# Sakura Riverside

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![three.js](https://img.shields.io/badge/three.js-r160-blue.svg)](https://threejs.org/)
[![No build step](https://img.shields.io/badge/build-none-green.svg)](#running)
[![Pure static](https://img.shields.io/badge/site-static-orange.svg)](#running)
[![English](https://img.shields.io/badge/Language-English-blue.svg)](README.md)
[![中文](https://img.shields.io/badge/语言-中文-red.svg)](README.zh-CN.md)

> 🌸 A procedural three.js spring riverside where you can stroll, make a wish at the teahouse and send a spring postcard.

**[简体中文](README.zh-CN.md)**

---

## 📖 Overview

`樱花落下的河畔 / 桜の舞う川辺` is a single-page WebGL scene built with native ES Modules and a locally bundled three.js (r160). A river, banks, cherry trees, a wooden bridge, a teahouse, a boat and paper umbrellas are constructed procedurally at runtime. All textures are drawn to canvases in code; no external image, audio or model files are fetched.

## ✨ Features

- 🌸 **Cherry trees and falling petals** — instanced blossom clusters, drifting petals and a toggleable "sakura rain".
- 🌊 **Riverside scene** — curved river banks, wooden bridge, teahouse, dock, boat and paper umbrellas, built with seeded randomness.
- 🌅 **Three atmospheres** — spring day / dusk / night, with sky, lighting and materials changing together.
- 🏮 **Teahouse wishes** — choose one of three wishes and release a paper lantern down the river under the bridge.
- 📝 **Notes on branches** — click a note to read a short spring poem.
- 💌 **Spring postcard** — a separate scene renders a postcard with a postmark and seal; the finished image can be saved locally.
- 🖱️ **Interaction** — drag to orbit, wheel to zoom, click tree crowns / umbrellas / notes / teahouse; `Esc` closes dialogs.
- 📦 **No build step** — plain ES Module import from `vendor/three.module.js`, served by any static server.

## 🚀 Running

```bash
python3 -m http.server 4175
# → http://localhost:4175
```

Or use any static server (`npx serve .`). The page loads three.js from the local `vendor/` directory; no npm install or network access is needed.

## 📁 Structure

```
├── index.html              # page, UI, dialogs
├── style.css               # layout and paper/ink styling
├── main.js                 # procedural scene, interactions, postcard renderer
├── vendor/
│   └── three.module.js     # bundled three.js r160 (MIT)
├── README.md
├── README.zh-CN.md
└── LICENSE
```

The original empty `assets/` directory and empty `樱花落下的河畔.txt` are not part of the project and are excluded from this repository.

## 📝 Attribution

This is a **recreation / study project**. The original idea and reference material come from:

- **[Tato 灵感发芽站｜AI 实战与项目笔记](https://pcnnazt82xpf.feishu.cn/wiki/Dms2w3aiViqqKgkD7uwco8Nbndf)** (土豆 / Tato)

The linked document is the inspiration and reference source only; it does not imply endorsement by the original author. The 3D scene here is an independent, non-commercial implementation built with three.js.

Third-party notice: `vendor/three.module.js` is three.js r160, distributed under the MIT License; its original license notice is preserved in the bundled source.

## 📄 License

MIT © skywalkerqqq — see [LICENSE](LICENSE).
