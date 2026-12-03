---
name: deposit-shield-v5-1
description: 租房防坑与退租反杀实战 Agent。支持签约前 3 分钟合同排雷（企业背调+长收短付预警、25 城水电双价核查、住建示范合同 Diff 与补充协议、关键数值 2 秒人工确认）、退租 12 类动态“提灯定损”反杀（三档动态话术、4 维评分实战陪练、12345/12315 标准化投诉工单与免费起诉要素表）及阿宝语音/AI 眼镜 1 秒快查。
---

# 押金盾 V5.1 · Agent Skill（AHA / MCP 2024-11-05 接入规范）

## MCP 端点与能力（`/api/mcp`）
- **Tools**：
  1. `audit_rental_contract`：审查脱敏合同照片或文本，输出企业与长收短付预警、25 城水电双价核查、原图红框行级坐标、示范合同 Diff 与《补充协议》。
  2. `counter_deposit_dispute`：动态拆解 12 类退租扣款理由，结合 2025 国务院令第 812 号《住房租赁条例》与《民法典》生成三档定制反制话术、支付宝《转账电子回单》取证指引与 12345/12315 工单。
  3. `quick_tariff_and_statute_check`：专为阿宝语音/AI 眼镜设计的 1 秒极速查询工具，支持口语查水电加价与单条法条底线。
- **Resources**：
  - `deposit-shield://statutes/decree-812-2025`（2025 国务院令第 812 号核心法条）
  - `deposit-shield://templates/supplement-agreement`（签约防坑《缺失条款补充协议》模板）
- **Prompts**：`pre_sign_3min_check`、`move_out_counter_attack`
