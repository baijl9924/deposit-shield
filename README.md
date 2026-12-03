# 押金盾 V5.1 · 租房防坑与退租反杀实战 Agent

> 支付宝「智能体涌现奖」（`abao.alipay.com/emerge`）· 生活好帮手（个人开发者主赛道）  
> 移动端优先 Web Agent + 标准 MCP 2024-11-05 Server (`/api/mcp`) + Agent Skill (`skill/SKILL.md`)

## 核心能力与 V5.1 深度加固清单
1. **真流式推送（全链路无卡死）**：`/api/chat` 为真 `ReadableStream` NDJSON 实时流，每完成一个外部工具或模型增强即推送 `step_start`/`step_done`（含真实耗时 `durationMs`），超时降级同样推送 `step_done` 绝不卡死。
2. **端侧 2 秒隐私脱敏 + 关键数值人工确认条**：`AutoRedactor.tsx` 支持快捷遮罩 + 拖拽补涂 + 实时压缩至 `< 300KB`；识别结果附带“关键数值 2 秒确认条”（押金、扣款额、水电单价、甲方公司均可即时微调重算），严禁上传自拍图时塞入虚构示例文案。
3. **12 类动态提灯定损引擎 + 千问定制生成**：`repairAnchor.ts` 动态识别 12 类退租争议；配置百炼 `OPENAI_API_KEY` 后由 Qwen 基于确定性核查结果直接定制三档反制话术与多轮真实房东陪练（不再重复调工具浪费延迟）。
4. **全国 25 城水电双价官方库 + 动态条款原文提取**：`statuteDiff.ts` 从合同原文实时抽取匹配片段与真实水电/保洁金额（绝不写死 `1.5元/度` 或 `500元`），核查 25 城电费与水费违规加价并计算年度多收总额。
5. **完整 MCP 2024-11-05 协议 + 第 3 工具**：支持 `initialize`、`notifications/initialized`、`ping`、`tools/list`、`tools/call`、`resources/list`、`resources/read`、`prompts/list`，内置阿宝语音/AI 眼镜 1 秒快查工具 `quick_tariff_and_statute_check`，修复非支付宝浏览器无死链引导。
6. **企业背调 + 长收短付爆雷预警**：识别“押二付三/半年付/年付 + 企业二房东”自动触发 2025《住房租赁条例》资金监管账户高危预警与签约四连问清单。
7. **安全与公网体验防线**：升级 `next@14.2.35` 安全补丁；全站一键复制内置 HTTP/HTTPS 双兼容兜底；浏览器独立持久化设备指纹防止多用户共享限流桶；所有 API 入参经 `zod` 严格校验并拦截 Prompt 注入。
8. **多案件断点续办 + 绑定本案金额的 4 维陪练**：恢复码升级为 `DS51-`（向后兼容 `DS50-`/`DS45-`）；陪练动态引用本案真实押金、扣款金额与争议项，杜绝写死数字。
9. **阿宝语音试听视角 + 全套维权包一键导出**：内置浏览器 `speechSynthesis` 口播试听条，支持一键复制全套维权证据包与导出《补充协议》。
10. **全链路自动化验收测试**：内置 `tests/verify-all.mjs` 14 项端到端回归与防穿帮断言，每次发版一键验收。

## 快速启动与自动化验收

```bash
cd deposit-shield
npm install
cp .env.example .env.local   # 可选：不填 Key 也可直接运行离线规则演示模式
npm run typecheck && npm run build
npm run start
npm test                     # 运行全链路自动化验收测试
```
