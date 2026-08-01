export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // ==========================================
    // 0. 全局密码鉴权拦截 (防恶意刷量)
    // ==========================================
    const userPwd = url.searchParams.get('pwd');
    const correctPwd = env.ACCESS_PASSWORD;

    // 如果服务端设置了 ACCESS_PASSWORD 环境变量，则必须校验
    if (correctPwd && userPwd !== correctPwd) {
      // 故意返回模糊的 404 或 403 避免暴露这是个有用的 API
      return new Response('Unauthorized Access', { status: 401 });
    }

    // ==========================================
    // 1. 获取客户端 IP 和 每日额度配置
    // ==========================================
    const clientIP = request.headers.get('cf-connecting-ip') || 'unknown';
    const quotaMB = parseInt(env.DAILY_QUOTA_MB) || 10;
    const maxDailyBytes = quotaMB * 1024 * 1024;

    // ==========================================
    // 2. 流量消耗接口处理 (当 payload=1 时)
    // ==========================================
    if (url.searchParams.get('payload') === '1') {
      const bytesStr = url.searchParams.get('bytes') || '0';
      const targetBytes = parseInt(bytesStr, 10);
      
      const MAX_BYTES = 52428800; // 单次最大 50MB 熔断限制
      
      if (isNaN(targetBytes) || targetBytes <= 0) {
        return new Response('无效的字节参数', { status: 400 });
      }
      if (targetBytes > MAX_BYTES) {
        return new Response('超出单次 50MB 安全限制', { status: 403 });
      }
      if (!env.TRAFFIC_KV) {
        return new Response('未绑定 KV 命名空间', { status: 500 });
      }

      // KV 键格式：usage_192.168.1.1_2026-08-01
      const today = new Date().toISOString().split('T')[0];
      const kvKey = `usage_${clientIP}_${today}`;
      
      const currentUsageStr = await env.TRAFFIC_KV.get(kvKey);
      const currentUsage = parseInt(currentUsageStr) || 0;

      if (currentUsage + targetBytes > maxDailyBytes) {
        return new Response(
          `429 Too Many Requests: 超过每日 ${quotaMB}MB 限制。\n今日已用: ${(currentUsage / 1024 / 1024).toFixed(2)}MB`, 
          { status: 429 }
        );
      }

      ctx.waitUntil(
        env.TRAFFIC_KV.put(kvKey, (currentUsage + targetBytes).toString(), { expirationTtl: 86400 })
      );

      // 流式下发防 OOM
      const CHUNK_SIZE = 65536; 
      let sentBytes = 0;
      const stream = new ReadableStream({
        async pull(controller) {
          if (sentBytes >= targetBytes) {
            controller.close();
            return;
          }
          const remaining = targetBytes - sentBytes;
          const chunkSize = Math.min(CHUNK_SIZE, remaining);
          controller.enqueue(new Uint8Array(chunkSize));
          sentBytes += chunkSize;
        }
      });

      return new Response(stream, {
        headers: {
          'Content-Type': 'application/octet-stream',
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
          'Pragma': 'no-cache',
          'Expires': '0'
        }
      });
    }

    // ==========================================
    // 3. HTML 前端 UI 渲染 (附带将 pwd 传给 fetch)
    // ==========================================
    // 【关键改动】：将用户 URL 里的密码参数注入到前端 JS，确保后续发起下载 API 时带上密码
    const safePwd = userPwd ? encodeURIComponent(userPwd) : '';

    const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>单次低流量</title>
<link rel="icon" href="data:,">
<style>
:root{--bg:#08111f;--panel:#0f1d33;--line:#2a3d5d;--text:#eef4ff;--muted:#a9b6cd;--blue:#2d77ff;--btn2:#24344f;--warnbg:#33280d;--warnbd:#7c6221;--warn:#f5d57a;}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:var(--bg);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif}
body{padding:18px}
.wrap{max-width:560px;margin:0 auto;background:var(--panel);border:1px solid var(--line);border-radius:20px;padding:22px 18px 18px;}
h1{margin:0 0 8px;font-size:22px;line-height:1.25;}
.desc{margin:0 0 18px;color:var(--muted);font-size:14px;line-height:1.65;}
.grid{display:grid;grid-template-columns:1fr;gap:12px;}
.field label{display:block;margin:0 0 8px;color:var(--muted);font-size:14px;}
.input{width:100%;height:52px;border:1px solid var(--line);background:#0b1830;color:var(--text);border-radius:16px;padding:0 14px;font-size:18px;outline:none;}
.input:focus{border-color:#4d7ddd;}
.bar{margin:16px 0 14px;width:100%;height:10px;background:#27354d;border-radius:999px;overflow:hidden;}
.bar > i{display:block;width:0%;height:100%;background:var(--blue);transition:width .2s ease;}
.actions{display:grid;grid-template-columns:1fr 180px;gap:12px;margin-bottom:12px;}
button{border:0;border-radius:16px;height:54px;font-size:17px;font-weight:700;cursor:pointer;}
.primary{background:var(--blue);color:#fff;}
.primary:disabled{opacity:.65;cursor:not-allowed}
.secondary{background:var(--btn2);color:#d9e4f7;}
.status{min-height:44px;margin:0 0 14px;color:#dfe8f8;font-size:14px;line-height:1.7;}
.warn{border:1px solid var(--warnbd);background:var(--warnbg);color:var(--warn);border-radius:16px;padding:14px;font-size:14px;line-height:1.75;}
@media (max-width:560px){.grid,.actions{grid-template-columns:1fr};.wrap{padding:18px 14px 16px}}
</style>
</head>
<body>
<div class="wrap">
<h1>达到设定流量后停止加载</h1>
<p class="desc">1，先用wifi网络或其他网络打开本页。<br>2，关闭其他所有程序，再关闭wifi开启你想要保号的卡为上网卡。<br>3，点击下方【开始一次】保号。<br>4，点击后立马开飞行模式或关闭该卡流量数据，避免偷跑。</p>
<div class="grid">
<div class="field">
<label for="kb">目标总流量（KB，最大 51200）</label>
<input id="kb" class="input" type="number" inputmode="decimal" min="1" max="51200" step="0.1" value="10">
</div>
</div>
<div class="bar"><i id="barFill"></i></div>
<div class="actions">
<button id="startBtn" class="primary">开始一次</button>
<button id="unlockBtn" class="secondary" type="button">解除锁定</button>
</div>
<div id="status" class="status">等待执行</div>
<div class="warn">当前系统已开启防滥用控制与全局访问保护。</div>
</div>
<script>
(() => {
const currentPwd = '${safePwd}'; // 从后端注入的密码
const LOCK_KEY = 'ptg_tools_lowflow_lock_v3';
const LOCK_MS = 24 * 60 * 60 * 1000;
const OVERHEAD = 1800;
const els = {
  kb: document.getElementById('kb'),
  start: document.getElementById('startBtn'),
  unlock: document.getElementById('unlockBtn'),
  status: document.getElementById('status'),
  bar: document.getElementById('barFill')
};
let running = false;
function getLock() {
  try {
    const raw = localStorage.getItem(LOCK_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !data.until || Date.now() >= data.until) {
      localStorage.removeItem(LOCK_KEY);
      return null;
    }
    return data;
  } catch (e) {
    localStorage.removeItem(LOCK_KEY);
    return null;
  }
}
function setLock(meta) {
  localStorage.setItem(LOCK_KEY, JSON.stringify({ until: Date.now() + LOCK_MS, meta: meta || {} }));
}
function clearLock() {
  localStorage.removeItem(LOCK_KEY);
}
function renderLockState() {
  const lock = getLock();
  if (lock) {
    els.status.textContent = '已锁定。到期时间：' + new Date(lock.until).toLocaleString();
    return true;
  }
  return false;
}
function setBusy(busy) {
  running = busy;
  els.start.disabled = busy;
  els.kb.disabled = busy;
}
els.unlock.addEventListener('click', () => {
  clearLock();
  els.bar.style.width = '0%';
  els.status.textContent = '已解除锁定';
});
els.start.addEventListener('click', async () => {
  if (running) return;
  if (renderLockState()) return;
  const kb = parseFloat(els.kb.value);
  if (!Number.isFinite(kb) || kb <= 0 || kb > 51200) {
    els.status.textContent = '请输入正确的流量大小 (1 - 51200 KB)';
    return;
  }
  const targetBytes = Math.round(kb * 1000);
  let remain = targetBytes - OVERHEAD;
  if (remain < 0) remain = 0;
  setBusy(true);
  els.bar.style.width = '35%';
  els.status.textContent = \`准备发送 \${remain} B，请勿立刻切断网络\`;
  try {
    if (remain > 0) {
      // 拼接 API 请求时，自动带上当前网页 URL 里的密码参数
      const res = await fetch(\`?payload=1&bytes=\${remain}&pwd=\${currentPwd}&t=\${Date.now()}\`, {
        method: 'GET',
        cache: 'no-store',
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || '请求失败：' + res.status);
      }
      const buf = await res.arrayBuffer();
      if (buf.byteLength !== remain) {
        throw new Error(\`返回字节异常，期望 \${remain}，实际 \${buf.byteLength}\`);
      }
    }
    setLock({ kb, remain });
    els.bar.style.width = '100%';
    els.status.textContent = \`已完成：已发送 \${remain} B。\`;
  } catch (err) {
    els.bar.style.width = '0%';
    els.status.textContent = '执行失败：' + (err && err.message ? err.message : String(err));
  } finally {
    setBusy(false);
  }
});
renderLockState();
})();
</script>
</body>
</html>`;

    return new Response(html, { headers: { 'Content-Type': 'text/html;charset=UTF-8' } });
  }
};
