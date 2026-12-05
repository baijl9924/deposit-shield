# 押金盾 V6.0 · 租房防坑与退租押金维权智能体

> 支付宝「智能体涌现奖」（`abao.alipay.com/emerge`）· **生活好帮手**赛道参赛作品  
> 签前 3 分钟拍合同排雷 · 退租 30 秒拆穿“提灯定损”体面追回押金

- **QMuse 官方参赛体验地址**：https://oxgic91uazgy.app.qmuse.pub/
- **独立全栈演示与 API 节点**：https://yajindun.cc.cd/

---

## 核心能力与最新版本亮点

### 1. 签约前 3 分钟合同排雷（原图红框对照 + 补充协议）
- **本地 Canvas 隐私涂黑（原图不出设备）**：`AutoRedactor` 在浏览器本地自动遮盖抬头身份证、手机号、门牌与签字栏并压缩至 `<300KB`，原始照片绝不上传云端。
- **左右分栏红框标坑**：`RiskHighlighter` 在脱敏合同原图上精准红框标注霸王条款、二房东“长收短付”资金监管风险与违规水电加价，逐条对照住建部示范合同拆解偏差，并一键生成修改话术与手写/打印版《补充协议》。

### 2. 退租“提灯定损”反杀闭环
- **12 类维修市价动态锚定**：拆穿“墙面发黄、空调滤网积灰、自然磨损算全屋翻新”等套路，依据 2025《住房租赁条例》（国务院令第 812 号）与《民法典》第 710 条明确举证责任与免赔底线。
- **多工具一站输出**：实时微调押金/扣款金额与截止时间，0ms 同步更新**温和试探 / 法条施压 / 终极通牒**三档谈判话术、**12345 / 12315 投诉工单正文**、**支付宝《转账电子回单》分步取证指引**、**4 维动态评分模拟房东对线**、`.ics` 24h/48h/7 天维权日历与高清战报图。

### 3. 零幻觉法典底库与真实判例溯源（`/api/statutes`）
- 内置 **18 部现行有效法典、511 条官方条文原文**（服务端中文 BM25 实时全文检索）、**12 起最高人民法院「人民法院案例库」公开案号与地方政府水电执法罚单**，以及**全国 25 城发改委居民水电阶梯标准**，确保每条结论有法可依、可点击溯源。

### 4. 真人神经网络中文语音（`/api/tts`）
- 基于通义千问 `qwen3-tts-flash` 流式代理 + 口语化文本预处理 + 进程内 LRU 缓存，彻底取代早期机械浏览器朗读，点击即可收听自然流畅的 **30 秒中文真人结论播报**（同时支持阿宝语音 / AI 眼镜 ≤120 字口播规范）。

### 5. 轻量免短信账号与跨设备云端同步（`/api/auth/*` & `/api/account/state`）
- 保持**免登录零门槛即用**（本机保存 `DS51-` 续办快照与取证清单），同时支持 3 秒免短信注册/登录：密码经加盐 `scrypt` 加密存储，会话采用 `HttpOnly` HMAC 签名 Cookie + 跨源 `Authorization: Bearer` 双通道，自动同步案卷、取证进度与 12345 受理编号（本地涂黑照片绝不上传云端）。

### 6. PC / 手机双壳自适应与暖石宣纸视觉体系
- **暖石宣纸档案美学**：`#EBE7DF` 宣纸底色 × `#FDFCFA` 素白单据 × `#1C1917` 墨黑排版 × `#1F4E5F` 钢笔蓝黑主操作 × `#C43723` 朱砂风险印章 × `#2A6B46` 松石绿合规溯源。
- **桌面与移动端各得其所**：真实多页路由（`/`、`/statutes`、`/cases`）；PC 端采用 `1320px` 经典等比双栏工作台（主裁定区 + 右侧 `328px` 粘性取证指挥台）与合同左右分栏；手机端 `390px` 零溢出，配备可拖拽展开/关闭的 `Bottom Sheet` 取证抽屉、逐层右滑/返回键历史栈与右下角主动冒泡追问浮窗。

### 7. 标准 MCP Server + SEP-1865 MCP Apps + `skill/SKILL.md`
- `/api/mcp` 基于 `@modelcontextprotocol/sdk` 实现标准 Streamable HTTP 协议，提供 `audit_rental_contract`、`counter_deposit_dispute`、`quick_tariff_and_statute_check` 三大工具、3 张 `ui://` 自包含交互卡片与 2 组标准 Prompts，全链路具备 5/5 Prompt 注入拦截。
- 配套交付完整 `skill/SKILL.md` 及 12 条含正反例的评测集（[skill/evals/evals.json](skill/evals/evals.json)）。

### 8. QMuse 跨源托管安全白名单架构
- `src/middleware.ts` 与 `src/lib/server/cors.ts` 为 QMuse（`--cloud-mode EXTERNAL`）静态前端提供严格 CORS 白名单：仅放行 `*.app.qmuse.pub`、`*.qmuse.pub`、`*.qmuse.cn`、`*.alipay.com` 等官方域，拒绝未知外部来源（`403`），所有大模型与语音 API Key 严格保留在独立后端服务器内不外泄。

---

## 目录结构速览

```text
deposit-shield/
├── src/
│   ├── app/
│   │   ├── page.tsx / statutes/ / cases/     # 真实多页路由（工作台 / 511条法规库 / 案件夹）
│   │   └── api/
│   │       ├── chat/                         # NDJSON 流式自主 Agent（qwen-plus / qwen-vl-max + 离线兜底）
│   │       ├── tts/                          # qwen3-tts-flash 真人语音合成与 LRU 缓存
│   │       ├── statutes/                     # 18 部法典 511 条原文中文 BM25 检索
│   │       ├── auth/{register,login,me,logout}/ # scrypt 账号与签名会话（Cookie + Bearer）
│   │       ├── account/state/                # 隐私安全云端案卷同步
│   │       └── mcp/                          # 标准 Streamable HTTP MCP Server + SEP-1865 UI
│   ├── components/
│   │   ├── agent/AgentWorkspace.tsx          # 双壳自适应主工作台与冒泡追问
│   │   ├── a2ui/                             # 裁定单 / 合同排雷 / 法规库 / 案件夹 / 登录弹窗 / 战报图
│   │   ├── ui/AdaptiveSheet.tsx              # PC 居中弹窗 / 手机可拖拽 Bottom Sheet
│   │   └── vision/                           # AutoRedactor 本地脱敏画布 + RiskHighlighter 红框对照
│   ├── data/                                 # 511 条法典原文与 12 起真实判例/罚单
│   ├── lib/                                  # 自主 Agent 编排 / 25 城水电价 / 12 类市价 / 安全与 CORS
│   └── middleware.ts                         # 严格跨源白名单与预检拦截中间件
├── skill/                                    # 标准 Agent Skill 规范与 12 条量化评测集
├── tests/verify-all.mjs                      # 19 项全链路自动化验收测试
└── public/samples/                           # 4 套实拍租房凭证样本（合同/微信扣款/水电收据/搬离通知）
```

---

## 快速启动与自动化验收

```bash
cd deposit-shield
npm install
cp .env.example .env.local   # 可选：填入百炼 Key 开启实时大模型与真人语音；不填也可离线完整演示
npm run typecheck && npm run build
npm run start
npm test                     # 运行 19 项全链路自动化验收测试（支持 BASE_URL=https://yajindun.cc.cd）
```
