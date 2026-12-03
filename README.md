# 押金盾 V6.0 · 租房防坑与退租反杀自主智能体

> 支付宝「智能体涌现奖」（`abao.alipay.com/emerge`）· 生活好帮手（个人开发者主赛道）  
> **Ant Design X 对话式自主 Agent** + **Vercel AI SDK 多步 Tool Calling** + **标准 `@modelcontextprotocol/sdk` Streamable HTTP MCP Server & SEP-1865 MCP Apps** + **高质量 `skill/SKILL.md`**

## V6.0 核心大升级亮点
1. **真自主 Tool Calling Agent 内核（`src/lib/autonomousAgent.ts`）**：基于 Vercel AI SDK `ai`（`generateText` + `tool` + `maxSteps: 6`）将合同排雷、企业背调、25 城水电双价、退租反杀、4 维陪练与支付宝取证卡拆分为可自主规划编排的工具集；支持缺参主动追问（如缺城市/扣款明细时弹出快捷 Chips）、支持同一对话内自动串联「合同排雷 → 支付宝电子回单/免费文书固化 → 模拟房东陪练」；未配置 `OPENAI_API_KEY` 时自动切换至离线确定性意图规划器，零配置同样可完整体验真 NDJSON 流式 `ThoughtChain`。
2. **Ant Design X 对话式移动端优先界面（彻底去表单化）**：集成官方 `antd` + `@ant-design/x`（`Welcome`、`Prompts`、`Bubble`、`ThoughtChain`、`Sender`），采用法务深蓝 `#1E3A8A` + 信任琥珀金 `#B45309` 视觉系统，顶部保留轻量城市与 `DS51-` 案件快照胶囊，内置 4 个 3 秒评委演示场景。
3. **标准 `@modelcontextprotocol/sdk` MCP Server + SEP-1865 MCP Apps（`/api/mcp`）**：全面升级至 `McpServer` + `WebStandardStreamableHTTPServerTransport`，新增 `prompts/get`、限流与全量注入防护；注册 3 张 SEP-1865 `ui://` 自包含交互卡片（合同风险标红卡、三档话术切换卡、维权取证清单卡），全部工具均输出面向阿宝语音 / AI 眼镜的 `voice_summary_30s`（≤120 字 / ≤30 秒）。
4. **支付宝生态可信闭环（Human-in-the-Loop · 永久免费）**：新增 [AlipayTrustCard.tsx](src/components/a2ui/AlipayTrustCard.tsx)，提供支付宝《转账电子回单》分步取证引导与公益免费法律文书模板人工确认导出卡，严禁自主扣款或模拟支付。
5. **不可降级的安全与确定性红线**：端侧 Canvas 隐私涂抹与 `<300KB` 压缩（`AutoRedactor.tsx`）、5/5 Prompt 注入全量剥离（`security.ts`）、25 城水电官方价库与 2025 国务院令第 812 号法条精确溯源 100% 保留。
6. **对外交付标准 `skill/SKILL.md`**：内置完整正反触发边界、参数 Schema、AHA 多端与 30 秒语音规范及 12 条自测集（[skill/evals/evals.json](skill/evals/evals.json)）。

## 快速启动与自动化验收

```bash
cd deposit-shield
npm install
cp .env.example .env.local   # 可选：不填 Key 也可直接运行离线确定性 Agent 演示模式
npm run typecheck && npm run build
npm run start
npm test                     # 运行 19 项全链路自动化验收测试
```
