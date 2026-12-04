/**
 * SEP-1865 MCP Apps (ui://) 自包含单文件 HTML 交互卡片
 * 遵循 mcp-app-development 规范：MIME text/html;profile=mcp-app，零外部脚本依赖，适配 default-src 'none' CSP。
 * 视觉与主应用 Persimmon Edition 统一：宣纸档案底 #F7F2E9 + 象牙纸 #FDFAF4 + 墨黑 #1C1917 + 柿红 #E05A2B。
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
  <title>押金盾 · 合同核查结果</title>
  <style>
    :root { --paper: var(--color-background-primary, #eceff2); --card: var(--color-background-secondary, #ffffff); --ink: var(--color-text-primary, #1c1917); --soft: var(--color-text-secondary, #57534e); --persimmon: #155eef; --seal: #c93524; --line: rgba(28,25,23,0.16); --line-strong: rgba(28,25,23,0.38); }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 12px; font-family: var(--font-sans, "Noto Sans SC", "PingFang SC", sans-serif); background: var(--paper); color: var(--ink); }
    .card { background: var(--card); border: 1px solid var(--line-strong); }
    .head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; padding: 14px 16px; border-bottom: 1px dashed var(--line-strong); }
    .title { font-family: "Noto Serif SC", "Songti SC", serif; font-size: 16px; font-weight: 700; }
    .flag { font-family: "IBM Plex Mono", monospace; font-size: 11px; font-weight: 600; color: var(--seal); border: 1px solid var(--seal); padding: 2px 7px; }
    .body { padding: 14px 16px; }
    .risk { padding: 10px 0; border-bottom: 1px dotted var(--line); font-size: 13px; line-height: 1.65; }
    .risk:last-child { border-bottom: none; }
    .risk strong { color: var(--seal); }
    .diff { font-size: 12px; color: var(--soft); margin-top: 4px; }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; padding: 12px 16px; border-top: 1px dashed var(--line-strong); }
    button { min-height: 36px; padding: 6px 14px; border: 1px solid var(--line-strong); background: var(--card); color: var(--ink); font-size: 13px; font-weight: 600; cursor: pointer; }
    button.primary { background: var(--persimmon); color: #fff; border-color: var(--ink); box-shadow: 2px 2px 0 var(--ink); }
    .foot { padding: 0 16px 12px; font-size: 11px; color: var(--soft); }
  </style>
</head>
<body>
  <div class="card">
    <div class="head">
      <span class="title">合同条款核查单</span>
      <span id="badge" class="flag">等待数据</span>
    </div>
    <div class="body">
      <p id="summary" style="font-size:13px;line-height:1.6;margin:0 0 8px;color:var(--soft);"></p>
      <div id="riskList"></div>
    </div>
    <div class="actions">
      <button type="button" class="primary" id="copyBtn">复制补充协议</button>
      <button type="button" id="zhimaBtn">直达支付宝芝麻免押</button>
      <button type="button" id="voiceBtn">播报 30 秒语音</button>
    </div>
    <div id="status" class="foot">人工确认后方可外跳 · 依据 2025《住房租赁条例》与住建部示范合同，免费零扣费。</div>
  </div>
  <script>
    let bundle = null;
    function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
    function render(data){
      bundle = data && (data.a2ui_cards || data);
      if(!bundle) return;
      const anns = bundle.annotations || [];
      document.getElementById('badge').textContent = '风险 ' + anns.length + ' 处';
      document.getElementById('summary').textContent = bundle.summary || '';
      document.getElementById('riskList').innerHTML = anns.map(a =>
        '<div class="risk"><strong>' + esc(a.clauseTitle) + '</strong><div style="margin-top:4px;">' + esc(a.plainVernacular) + '</div><div class="diff">修改建议：' + esc(a.negotiationScript) + '</div></div>'
      ).join('');
    }
    document.getElementById('copyBtn').addEventListener('click', () => {
      if (!bundle || !bundle.supplementAgreement) return;
      navigator.clipboard?.writeText(bundle.supplementAgreement).then(() => {
        document.getElementById('status').textContent = '已复制补充协议，签约前可手写附在合同末页。';
      }).catch(() => {});
    });
    document.getElementById('zhimaBtn').addEventListener('click', () => {
      document.getElementById('status').textContent = '人工确认：正在唤起支付宝「芝麻信用免押租房」（零扣费）。';
      try { window.location.href = 'alipays://platformapi/startapp?appId=20000067'; } catch {}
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
  <title>押金盾 · 退租沟通话术</title>
  <style>
    :root { --paper: var(--color-background-primary, #eceff2); --card: var(--color-background-secondary, #ffffff); --ink: var(--color-text-primary, #1c1917); --soft: var(--color-text-secondary, #57534e); --persimmon: #155eef; --line: rgba(28,25,23,0.16); --line-strong: rgba(28,25,23,0.38); }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 12px; font-family: var(--font-sans, "Noto Sans SC", "PingFang SC", sans-serif); background: var(--paper); color: var(--ink); }
    .card { background: var(--card); border: 1px solid var(--line-strong); }
    .head { padding: 14px 16px 10px; border-bottom: 1px dashed var(--line-strong); }
    .tabs { display: flex; gap: 16px; padding: 0 16px; border-bottom: 1px solid var(--line); }
    .tab { padding: 10px 0; border: none; border-bottom: 2px solid transparent; background: transparent; color: var(--soft); font-size: 13px; font-weight: 500; cursor: pointer; }
    .tab.active { color: var(--persimmon); border-bottom-color: var(--persimmon); font-weight: 700; }
    .body { padding: 14px 16px; }
    .msg { background: #eceff2; border: 1px dashed var(--line-strong); padding: 12px; font-size: 13px; line-height: 1.65; white-space: pre-wrap; }
    .actions { display: flex; gap: 8px; margin-top: 12px; }
    button.primary { min-height: 38px; padding: 8px 16px; border: 1px solid var(--ink); background: var(--persimmon); color: #fff; font-size: 13px; font-weight: 700; box-shadow: 2px 2px 0 var(--ink); cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <div class="head">
      <strong style="font-family:'Noto Serif SC','Songti SC',serif;font-size:16px;">退租沟通话术</strong>
      <div id="items" style="font-size:12px;color:var(--soft);margin-top:4px;">正在整理争议项</div>
    </div>
    <div class="tabs" id="tierTabs"></div>
    <div class="body">
      <div id="tierGoal" style="font-size:12px;color:var(--soft);margin-bottom:8px;"></div>
      <div id="tierMsg" class="msg">等待话术数据</div>
      <div class="actions">
        <button type="button" class="primary" id="copyScriptBtn">复制发给房东</button>
      </div>
      <div id="copyTip" style="font-size:12px;color:var(--soft);margin-top:8px;"></div>
    </div>
  </div>
  <script>
    let tiers = [];
    let activeIdx = 0;
    function showTier(idx){
      activeIdx = idx;
      const t = tiers[idx];
      if (!t) return;
      document.getElementById('tierGoal').textContent = t.goal || '';
      document.getElementById('tierMsg').textContent = t.message || '';
      document.querySelectorAll('.tab').forEach((b, i) => b.classList.toggle('active', i === idx));
    }
    function render(data){
      const b = data && (data.a2ui_cards || data);
      if (!b) return;
      tiers = b.tiers || [];
      document.getElementById('items').textContent = '涉及项目：' + ((b.extractedItems || []).join('、') || '押金扣款');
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
      navigator.clipboard?.writeText(t.message).then(() => { document.getElementById('copyTip').textContent = '已复制，可直接发给房东。'; }).catch(() => {});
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
  <title>押金盾 · 取证清单</title>
  <style>
    :root { --paper: var(--color-background-primary, #eceff2); --card: var(--color-background-secondary, #ffffff); --ink: var(--color-text-primary, #1c1917); --soft: var(--color-text-secondary, #57534e); --persimmon: #155eef; --line: rgba(28,25,23,0.16); --line-strong: rgba(28,25,23,0.38); }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 12px; font-family: var(--font-sans, "Noto Sans SC", "PingFang SC", sans-serif); background: var(--paper); color: var(--ink); }
    .card { background: var(--card); border: 1px solid var(--line-strong); }
    .head { padding: 14px 16px; border-bottom: 1px dashed var(--line-strong); font-family: "Noto Serif SC", "Songti SC", serif; font-size: 16px; font-weight: 700; }
    .voice { padding: 12px 16px; border-bottom: 1px dotted var(--line); background: #eceff2; font-size: 13px; line-height: 1.6; }
    label.item { display: flex; align-items: flex-start; gap: 10px; padding: 11px 16px; border-bottom: 1px dotted var(--line); font-size: 13px; cursor: pointer; }
    label.item:last-child { border-bottom: none; }
    input[type="checkbox"] { accent-color: var(--persimmon); }
  </style>
</head>
<body>
  <div class="card">
    <div class="head">维权取证清单</div>
    <div id="voice" class="voice">等待核查结论</div>
    <div id="checklist">
      <label class="item"><input type="checkbox" /> <span>租房合同原件或已涂黑隐私的清晰照片</span></label>
      <label class="item"><input type="checkbox" /> <span>支付宝《转账电子回单》（带官方电子签章 PDF）</span></label>
      <label class="item"><input type="checkbox" /> <span>入住 / 退房交房视频与水电表读数照</span></label>
      <label class="item"><input type="checkbox" /> <span>房东扣款理由与拒绝出具发票的聊天截图</span></label>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;padding:12px 16px;border-top:1px dashed var(--line-strong);">
      <button type="button" id="receiptBtn" style="min-height:36px;padding:6px 12px;border:1px solid var(--ink);background:var(--persimmon);color:#fff;font-size:12px;font-weight:700;cursor:pointer;">支付宝导电子回单</button>
      <button type="button" id="billBtn" style="min-height:36px;padding:6px 12px;border:1px solid var(--line-strong);background:var(--card);color:var(--ink);font-size:12px;font-weight:600;cursor:pointer;">生活缴费对原单</button>
      <button type="button" id="citizenBtn" style="min-height:36px;padding:6px 12px;border:1px solid var(--line-strong);background:var(--card);color:var(--ink);font-size:12px;font-weight:600;cursor:pointer;">市民中心提 12345</button>
    </div>
    <div id="tip" style="padding:0 16px 12px;font-size:11px;color:var(--soft);">点击按钮需经本人确认，全程免费不扣费。</div>
  </div>
  <script>
    function render(data){
      if (!data) return;
      const v = data.voice_summary_30s || data.voiceSummary || data.voice_summary || '';
      if (v) document.getElementById('voice').textContent = '30 秒语音结论：' + v;
    }
    document.getElementById('receiptBtn').addEventListener('click', () => {
      document.getElementById('tip').textContent = '已确认：正在打开支付宝账单导出《转账电子回单》PDF。';
      try { window.location.href = 'alipays://platformapi/startapp?appId=20000003'; } catch {}
    });
    document.getElementById('billBtn').addEventListener('click', () => {
      document.getElementById('tip').textContent = '已确认：正在打开支付宝「生活缴费」核对官方水电账单。';
      try { window.location.href = 'alipays://platformapi/startapp?appId=20000193'; } catch {}
    });
    document.getElementById('citizenBtn').addEventListener('click', () => {
      document.getElementById('tip').textContent = '已确认：正在打开支付宝「市民中心」12345 通道。';
      try { window.location.href = 'alipays://platformapi/startapp?appId=2018052360198061'; } catch {}
    });
    window.addEventListener('message', (e) => { if (e.data && e.data.method === 'ui/notifications/tool-result') render(e.data.params && (e.data.params.structuredContent || e.data.params)); });
    try { window.parent.postMessage({ jsonrpc: '2.0', id: 1, method: 'ui/initialize', params: { appInfo: { name: 'deposit-evidence-card', version: '6.0.0' }, appCapabilities: {}, protocolVersion: '2026-01-26' } }, '*'); window.parent.postMessage({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} }, '*'); } catch {}
  </script>
</body>
</html>`;
}
