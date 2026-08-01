# 🚀 Single-time Low Traffic Generator (Cloudflare Workers)

基于 Cloudflare Workers 和 KV 存储构建的“无服务器”保号脚本。
通过利用边缘节点动态生成精准大小的字节流，消耗纯下行流量，并且自带跨节点的基于客户端 IP 每日限额熔断机制。

## ✨ 核心安全特性升级
在原有的流式传输（防 OOM）和单 IP 每日配额（防刷）基础上，本版本新增了 **全局密码鉴权拦截 (Access Password)** 机制：
- 🛡️ **防恶意扫描**：未携带正确密码的请求将在边缘节点直接被拦截（返回 401 状态码），不仅无法执行流量消耗逻辑，连 HTML 页面本身都不会被渲染。
- 🔒 **无缝验证**：只需在网页 URL 末尾携带一次密码参数，前端脚本会自动将其注入到后续的 API 请求中，无需进行复杂的表单登录。

---

## ✨ 核心优势
- ⚡ **边缘计算防 OOM**：利用 `ReadableStream` 分块流式传输数据，突破 Cloudflare Workers 128MB 的单实例内存限制。
- 🛡️ **严格的流量防护**：防大流量滥用设计。单次硬限制最高 50MB，并通过 Cloudflare KV 控制单 IP 每日累积流量配额。
- 🚫 **无视缓存穿透**：强制多重 `no-store` 和 `max-age=0` 响应头，确保每次请求的二进制有效负载都不被 CDN 节点缓存，强制真实网关发生流量交互。
- 💰 **零成本维护**：利用 Cloudflare 免费版每天 10万次读取/1000次写入 的 KV 额度和每天 10万次 Worker 请求额度，足以支持个人甚至小型群体的日常保号。

## 🛠️ 部署指南

### 第一步：创建 KV 存储空间 (用于记录 IP 使用量)
1. 登录 Cloudflare 控制台，进入左侧菜单 **Workers & Pages** -> **KV**。
2. 点击 **Create a namespace (创建命名空间)**。
3. 命名空间名称填写为：`Data control`（可自定义），点击 **Add** 保存。

### 第二步：部署 Worker 与环境绑定
1. 在 **Workers & Pages** 概览页，点击 **Create Worker**，自定义名称（如 `low-traffic-generator`），然后部署。
2. 进入该 Worker 的详情页，切换到 **Settings (设置)** -> **Variables and Secrets (变量与机密)** 选项卡。
3. **绑定 KV 命名空间**：
   - 点击 `Add binding`，**Variable name** 必须严格填写：`TRAFFIC_KV`。
   - 在右侧下拉选择你在第一步创建的 `Data control`。
4. **绑定配额环境变量**：
   - 点击 `Add variable`，选择 `Plain text`。
   - **Variable name** 必须填写：`DAILY_QUOTA_MB`。
   - **Value** 填写你需要限制的**每日单 IP 最大流量 (MB)**，例如 `10`（如不设置则默认为 10MB）。
   - **`ACCESS_PASSWORD`** (推荐)
   - **说明**: 站点的全局访问密码。
   - **示例值**: `mysec123`（设置后，必须在访问链接中携带此密码才能使用）。

如果你设置了 `ACCESS_PASSWORD=mysec123`，你的访问姿势必须如下：

### 1. 访问网页面板
在浏览器中打开：
```text
https://你的自定义域名或worker域名.workers.dev/?pwd=mysec123
```
*（如果忘记加 `?pwd=...`，页面将直接拒绝访问。）*
5. 点击底部的 **Deploy (保存并部署)**。

### 第三步：应用源码
1. 返回 Worker 详情页，点击右上角 **Edit code (编辑代码)**。
2. 清空默认代码，将本项目中的核心代码粘贴进去并部署即可。
   
### 第四步：绑定自定义域名
由于 `*.workers.dev` 域名在国内可能会遇到 DNS 污染，建议前往 Worker 的 **Triggers (触发器)** 选项卡，在 **Custom Domains (自定义域)** 处绑定自己托管在 Cloudflare 上的域名。
