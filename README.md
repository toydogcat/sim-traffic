# 🚗 幽靈塞車 3D 模擬器 | Phantom Traffic Jam Simulator

使用 **智慧駕駛模型 (IDM, Intelligent Driver Model)** 的 3D 微觀交通模擬器。
觀察「幽靈塞車」現象如何在環形車道上自發產生，以及衝擊波如何逆向傳播。

🔗 **線上展示**: [https://toydogcat.github.io/sim-traffic/](https://toydogcat.github.io/sim-traffic/)

## ✨ 功能特色

- 🏎️ **3D 即時渲染** — Three.js + WebGL 實例化渲染
- 📊 **即時儀表板** — 平均車速、塞車嚴重度、波動振幅
- 🎮 **行為預設** — 激進駕駛 / 標準駕駛 / 自動駕駛 三種模式
- 🎛️ **IDM 參數微調** — 車輛數、車頭時距、最小間距、目標車速
- 🎥 **多角度鏡頭** — 全景 / 追蹤 / 空拍
- 📚 **數學教學頁** — IDM 加速度公式 & 幽靈塞車成因

## 🚀 本地開發

```bash
npm install
npm run dev
```

## 📦 建置部署

```bash
npm run build     # 輸出至 dist/
npm run preview   # 本地預覽
```

Push 至 `main` 分支後，GitHub Actions 會自動建置並部署至 GitHub Pages。

## 🧮 IDM 模型公式

$$a = a_{max} \left[ 1 - \left(\frac{v}{v_0}\right)^4 - \left(\frac{s^*(v, \Delta v)}{s}\right)^2 \right]$$

$$s^* = s_0 + vT + \frac{v \Delta v}{2\sqrt{a_{max} b}}$$

## 📄 授權

MIT License
