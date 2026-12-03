# 押金盾 V5.0（10 轮毒舌红队重造版）· 租房防坑与退租反杀实战 Agent

> 支付宝「智能体涌现奖」（`abao.alipay.com/emerge`）· 生活好帮手（个人开发者主赛道）  
> 移动端优先 Web Agent + 标准 MCP 2024-11-05 Server (`/api/mcp`) + Agent Skill (`skill/SKILL.md`)

## 10 轮毒舌红队审计与代码级重造清单
1. **真流式推送（破假流式）**：`/api/chat` 升级为真 `ReadableStream` NDJSON 实时流，每完成一个外部工具即推送 `step_start`/`step_done`（含真实耗时 `durationMs`）到前端逐条点亮。
2. **自拍真合同行级 OCR + 端侧防 OOM 压缩**：新增 `src/lib/tools/ocrClient.ts` 对接脱敏图云端行级 polygon OCR；`AutoRedactor.tsx` 支持 3 组快捷遮罩 + 拖拽补涂 + 实时压缩至 `< 300KB`。
3. **12 类动态提灯定损引擎（破写死回复）**：新增 `src/lib/tools/repairAnchor.ts`，动态识别墙面、空调、地板、沙发、马桶五金、家电老化、保洁、提前退租、水电加价、甲醛、门锁、纱窗 12 类争议，三档话术 100% 按用户实际被扣项定制。
4. **全国 25 城水电双价官方库**：扩充至北上广深杭蓉宁汉渝苏西津长青厦郑合福莞佛宁锡济沈昆 25 城，同时核查电费与水费违规加价并计算年度多收总额。
5. **完整 MCP 2024-11-05 协议 + 第 3 工具**：支持 `initialize`、`notifications/initialized`、`ping`、`tools/list`、`tools/call`、`resources/list`、`resources/read`、`prompts/list`，新增阿宝语音/AI 眼镜专用 1 秒快查工具 `quick_tariff_and_statute_check`，修复非支付宝普通浏览器下的无死链引导提示。
6. **企业背调 + 长收短付爆雷预警**：识别“押二付三/半年付/年付 + 企业二房东”自动触发 2025《住房租赁条例》资金监管账户高危预警与签约四连问清单。
7. **安全与防内存泄漏防线**：`rateLimit.ts` 增加 LRU + TTL 自动回收防 OOM；新增 `security.ts` 拦截 Prompt 注入；所有 API 入参经 `zod` 严格校验。
8. **多案件时间线断点续办 + 4 维评分实战陪练**：恢复码升级为带 FNV-1a 校验和的 `DS50-`（兼容 `DS45-`），支持多案件切换；陪练按【举证倒置/法条威慑/市场价锚定/工单诉讼】4 维实时打分演进房东态度。
9. **阿宝语音试听视角 + 全套维权包一键导出**：页面新增浏览器原生 `speechSynthesis` 口播试听条，支持一键复制全套维权证据包与导出打印版《补充协议》。
10. **全链路自动化测试锁死红线**：内置 `tests/verify-all.mjs` 9 组核心端到端断言，每次发版前一键跑通验证。

## 快速启动与自动化验收

```bash
cd deposit-shield-v5.0
npm install
cp .env.example .env.local   # 可选：不填 Key 也可直接运行完整演示模式
npm run typecheck && npm run build
npm run start &
npm test                     # 运行全链路自动化验收测试
```
