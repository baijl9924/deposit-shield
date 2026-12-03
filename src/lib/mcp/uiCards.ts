/**
 * SEP-1865 MCP Apps (ui://) 自包含单文件 HTML 交互卡片（押金盾 V6.0）
 * 遵循 mcp-app-development 规范：MIME text/html;profile=mcp-app，零外部脚本依赖，适配 default-src 'none' CSP。
 */

export const CONTRACT_AUDIT_CARD_URI = 'ui://deposit-shield/contract-audit-card.html';
export const COUNTER_STRATEGY_CARD_URI = 'ui://deposit-shield/counter-strategy-card.html';
export const EVIDENCE_CHECKLIST_CARD_URI = 'ui://deposit-shield/evidence-checklist-card.html';

export function getContractAuditCardHtml(): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>押金盾 · 合同风险标红卡</title>
  <style>
    :root { --bg: var(--color-background-primary, #f8fafc); --card: var(--color-background-secondary, #ffffff); --text: var(--color-text-primary, #0f172a); --muted: var(--color-text-secondary, #475569); --primary: #1e3a8a; --accent: #b45309; --danger: #dc2626; --border: #cbd5e1; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 12px; font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif); background: var(--bg); color: var(--text); }
    .card { background: var(--card); border: 1.5px solid var(--border); border-radius: 16px; padding: 16px; }
    .head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
    .tag { padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; background: #fee2e2; color: var(--danger); }
    .risk { border-left: 4px solid var(--danger); background: #fef2f2; padding: 10px 12px; border-radius: 10px; margin-top: 10px; font-size: 13px; }
    .diff { font-size: 12px; color: var(--muted); margin-top: 4px; }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
    button { min-height: 38px; padding: 7px 13px; border-radius: 10px; border: 1px solid var(--border); background: #fff; color: var(--text); font-size: 12px; font-weight: 700; cursor: pointer; }
    button.primary { background: var(--primary); color: #fff; border-color: var(--primary); }
  </style>
</head>
<body>
  <div class="card">
    <div class="head">
      <strong style="font-size:16px;color:var(--primary);">押金盾 · 合同风险标红卡</strong>
      <span id="badge" class="tag">等待合同核查数据…</span>
    </div>
    <p id="summary" style="font-size:13px;margin:10px 0 0;"></p>
    <div id="riskList"></div>
    <div class="actions">
      <button type="button" class="primary" id="copyBtn">复制《缺失条款补充协议》</button>
      <button type="button" id="voiceBtn">朗读 30 秒口播版</button>
    </div>
    <div id="status" style="font-size:12px;color:var(--muted);margin-top:8px;">依据 2025 国务院 812 号令与住建部示范合同，免费公益仅供参考。</div>
  </div>
  <script>
    let bundle = null;
    function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
    function render(data){
      bundle = data && (data.a2ui_cards || data);
      if(!bundle) return;
      const anns = bundle.annotations || [];
      document.getElementById('badge').textContent = '揪出 ' + anns.length + ' 处风险条款';
      document.getElementById('summary').textContent = bundle.summary || '';
      document.getElementById('riskList').innerHTML = anns.map(a =>
        '<div class="risk"><strong>' + esc(a.clauseTitle) + '</strong><div>' + esc(a.plainVernacular) + '</div><div class="diff">修改话术：' + esc(a.negotiationScript) + '</div></div>'
      ).join('');
    }
    document.getElementById('copyBtn').addEventListener('click', () => {
      if (!bundle || !bundle.supplementAgreement) return;
      navigator.clipboard?.writeText(bundle.supplementAgreement).then(() => {
        document.getElementById('status').textContent = '已复制《补充协议》，签约前请手写或打印附在合同末尾。';
      }).catch(() => {});
    });
    document.getElementById('voiceBtn').addEventListener('click', () => {
      const text = (bundle && (bundle.voice_summary_30s || bundle.voiceSummary)) || '';
      if (text && 'speechSynthesis' in window) { window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'zh-CN'; window.speechSynthesis.speak(u); }
    });
    window.addEventListener('message', (e) => { if (e.data && e.data.method === 'ui/notifications/tool-result') render(e.data.params && (e.data.params.structuredContent || e.data.params)); });
    try { window.parent.postMessage({ jsonrpc: '2.0', id: 1, method: 'ui/initialize', params: { appInfo: { name: 'deposit-contract-audit-card', version: '6.0.0' }, appCapabilities: {}, protocolVersion: '2026-01-26' } }, '*'); window.parent.postMessage({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} }, '*'); } catch {}
  </script>
</body>
</html>`;
}

export function getCounterStrategyCardHtml(): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>押金盾 · 三档反杀话术切换卡</title>
  <style>
    :root { --bg: var(--color-background-primary, #f8fafc); --card: var(--color-background-secondary, #ffffff); --text: var(--color-text-primary, #0f172a); --muted: var(--color-text-secondary, #475569); --primary: #1e3a8a; --accent: #b45309; --border: #cbd5e1; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 12px; font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif); background: var(--bg); color: var(--text); }
    .card { background: var(--card); border: 1.5px solid var(--border); border-radius: 16px; padding: 16px; }
    .tabs { display: flex; gap: 6px; margin: 10px 0; flex-wrap: wrap; }
    .tab { min-height: 36px; padding: 6px 12px; border-radius: 999px; border: 1px solid var(--border); background: #f1f5f9; color: var(--text); font-size: 12px; font-weight: 700; cursor: pointer; }
    .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); }
    .msg { background: #f8fafc; border: 1px solid var(--border); border-radius: 12px; padding: 12px; font-size: 13px; line-height: 1.65; white-space: pre-wrap; }
    .actions { display: flex; gap: 8px; margin-top: 10px; }
    button.primary { min-height: 38px; padding: 7px 14px; border-radius: 10px; border: none; background: var(--accent); color: #fff; font-size: 12px; font-weight: 700; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <strong style="font-size:16px;color:var(--primary);">押金盾 · 三档反杀话术切换卡</strong>
    <div id="items" style="font-size:12px;color:var(--muted);margin-top:4px;">动态拆解争议项…</div>
    <div class="tabs" id="tierTabs"></div>
    <div id="tierGoal" style="font-size:12px;font-weight:700;color:var(--accent);margin-bottom:6px;"></div>
    <div id="tierMsg" class="msg">等待反制话术数据…</div>
    <div class="actions">
      <button type="button" class="primary" id="copyScriptBtn">一键复制当前档位话术</button>
    </div>
    <div id="copyTip" style="font-size:12px;color:var(--muted);margin-top:6px;"></div>
  </div>
  <script>
    let tiers = [];
    let activeIdx = 0;
    function showTier(idx){
      activeIdx = idx;
      const t = tiers[idx];
      if (!t) return;
      document.getElementById('tierGoal').textContent = '目标：' + (t.goal || '');
      document.getElementById('tierMsg').textContent = t.message || '';
      document.querySelectorAll('.tab').forEach((b, i) => b.classList.toggle('active', i === idx));
    }
    function render(data){
      const b = data && (data.a2ui_cards || data);
      if (!b) return;
      tiers = b.tiers || [];
      document.getElementById('items').textContent = '锁定争议项：' + ((b.extractedItems || []).join('、') || '押金扣款');
      const wrap = document.getElementById('tierTabs');
      wrap.innerHTML = '';
      tiers.forEach((t, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tab' + (idx === 0 ? ' active' : '');
        btn.textContent = idx === 0 ? '温和试探' : idx === 1 ? '法条施压' : '终极通牒';
        btn.addEventListener('click', () => showTier(idx));
        wrap.appendChild(btn);
      });
      showTier(0);
    }
    document.getElementById('copyScriptBtn').addEventListener('click', () => {
      const t = tiers[activeIdx];
      if (!t) return;
      navigator.clipboard?.writeText(t.message).then(() => { document.getElementById('copyTip').textContent = '已复制该档话术，可直接粘贴发送给房东。'; }).catch(() => {});
    });
    window.addEventListener('message', (e) => { if (e.data && e.data.method === 'ui/notifications/tool-result') render(e.data.params && (e.data.params.structuredContent || e.data.params)); });
    try { window.parent.postMessage({ jsonrpc: '2.0', id: 1, method: 'ui/initialize', params: { appInfo: { name: 'deposit-counter-card', version: '6.0.0' }, appCapabilities: {}, protocolVersion: '2026-01-26' } }, '*'); window.parent.postMessage({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} }, '*'); } catch {}
  </script>
</body>
</html>`;
}

export function getEvidenceChecklistCardHtml(): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>押金盾 · 维权取证清单与电子回单卡</title>
  <style>
    :root { --bg: var(--color-background-primary, #f8fafc); --card: var(--color-background-secondary, #ffffff); --text: var(--color-text-primary, #0f172a); --muted: var(--color-text-secondary, #475569); --primary: #1e3a8a; --border: #cbd5e1; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 12px; font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif); background: var(--bg); color: var(--text); }
    .card { background: var(--card); border: 1.5px solid var(--border); border-radius: 16px; padding: 16px; }
    label.item { display: flex; align-items: flex-start; gap: 8px; padding: 8px 10px; border: 1px solid #e2e8f0; border-radius: 10px; margin-top: 8px; font-size: 13px; cursor: pointer; }
    .voice { margin-top: 10px; padding: 10px; border-radius: 10px; background: #eff6ff; color: var(--primary); font-size: 12px; font-weight: 600; }
  </style>
</head>
<body>
  <div class="card">
    <strong style="font-size:16px;color:var(--primary);">押金盾 · 维权清单与支付宝电子回单指引</strong>
    <div id="voice" class="voice">等待核查结论…</div>
    <div id="checklist">
      <label class="item"><input type="checkbox" /> <span>租房合同原件或已脱敏清晰照片</span></label>
      <label class="item"><input type="checkbox" /> <span>支付宝《转账电子回单》（带官方电子签章 PDF）</span></label>
      <label class="item"><input type="checkbox" /> <span>入住/退房交房验房视频与水电表读数照</span></label>
      <label class="item"><input type="checkbox" /> <span>房东主张扣款与拒绝出具发票的聊天记录截图</span></label>
    </div>
  </div>
  <script>
    function render(data){
      if (!data) return;
      const v = data.voice_summary_30s || data.voiceSummary || data.voice_summary || '';
      if (v) document.getElementById('voice').textContent = '30 秒口播结论：' + v;
    }
    window.addEventListener('message', (e) => { if (e.data && e.data.method === 'ui/notifications/tool-result') render(e.data.params && (e.data.params.structuredContent || e.data.params)); });
    try { window.parent.postMessage({ jsonrpc: '2.0', id: 1, method: 'ui/initialize', params: { appInfo: { name: 'deposit-evidence-card', version: '6.0.0' }, appCapabilities: {}, protocolVersion: '2026-01-26' } }, '*'); window.parent.postMessage({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} }, '*'); } catch {}
  </script>
</body>
</html>`;
}
