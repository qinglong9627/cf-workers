# 🌩️ Cloudflare Workers 脚本集合 (Workers Scripts Collection)

[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![JavaScript/TypeScript](https://img.shields.io/badge/Language-JS%20%2F%20TS-F7DF1E?logo=javascript&logoColor=black)]()
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

本仓库主要用于集中存储、管理和持续迭代个人开发的 **Cloudflare Workers** 脚本代码。

利用 Cloudflare 的全球边缘网络（Edge Network）与 Serverless 架构，这里的脚本旨在实现**零服务器成本**、**高可用性**以及**极简运维**的轻量级后端服务。

---

## 🎯 仓库主要应用场景

未来本仓库将涵盖但不限于以下方向的 Worker 脚本：
- **流量与网络工具**：边缘节点下发、流量控制、请求重定向与重写。
- **通知与消息网关**：VPS 日常巡检告警、Telegram Bot 消息安全分发与鉴权拦截。
- **API 代理与中转**：突破跨域限制 (CORS)、隐藏源站 IP、第三方 API 请求封装与缓存。
- **轻量级自动化**：结合 Cloudflare Cron Triggers 实现的定时巡检与数据抓取。
- **状态存储与管理**：结合 Cloudflare KV / D1 / Turnstile 等产品实现的数据持久化应用。

---

## 📂 目录结构规范

本仓库采用模块化结构，每个 Worker 项目独立存放于各自的文件夹中。每个目录下均包含该脚本的核心逻辑以及独立的配置说明：

```text
.
├── 📁 script-name-1/           # 项目 A（如：单次低流量保号工具）
│   ├── _worker.js              # Worker 核心逻辑代码
│   ├── wrangler.toml           # (可选) Wrangler 部署配置
│   └── README.md               # 该脚本的独立使用说明与环境变量配置
│
├── 📁 script-name-2/           # 项目 B（如：SSH-Telegram 告警网关）
│   ├── _worker.js
│   └── README.md
│
└── 📄 README.md                # 仓库总览说明（本文档）
```

*(进入各个子目录可查看对应脚本的详细功能、环境变量要求及 KV 绑定说明。)*

---

## 🚀 通用部署指南

所有子目录下的代码均兼容 Cloudflare 官方标准的部署流程：

### 1. 网页端直接部署
直接在 [Cloudflare 控制台](https://dash.cloudflare.com/) 创建全新的 Worker，将子目录下的 `.js` 或 `.ts` 源码复制粘贴至控制台编辑器，并按照子目录 README 中的要求绑定对应的 `Variables` (环境变量) 或 `KV Namespace` 即可。

### 2. Wrangler CLI 命令行部署
若本地已配置好 Node.js 与 [Wrangler](https://developers.cloudflare.com/workers/wrangler/) 环境：
```bash
# 1. 全局安装 wrangler
npm install -g wrangler

# 2. 授权登录
wrangler login

# 3. 进入目标脚本目录并一键部署
cd <target-script-folder>
wrangler deploy
```

---

## 📄 许可证

本仓库代码遵循 [MIT License](LICENSE) 开源协议。所有脚本均仅供学习交流与日常自动化提效使用。
