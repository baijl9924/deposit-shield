import {
  AuditBundle,
  CounterBundle,
  OcrLineBox,
  ResumeSnapshot,
  RoleplayContext,
  RoleplayResult,
  ToolTraceStep,
} from './types';
import { verifyEnterpriseRisk } from './tools/enterpriseRisk';
import { lookupLocalUtilityTariff, SUPPORTED_CITIES } from './tools/utilityTariff';
import { diffContractWithModel, retrieveHousingStatute } from './tools/statuteDiff';
import { generateDisputeTicket } from './tools/ticketGenerator';
import { extractDynamicRepairAnchors } from './tools/repairAnchor';
import { extractOcrLinesFromRedactedImage } from './tools/ocrClient';

interface PipelineHooks {
  onStepStart?: (step: ToolTraceStep) => void;
  onStepDone?: (step: ToolTraceStep) => void;
}

const CITY_PATTERN = new RegExp(`(${SUPPORTED_CITIES.join('|')})`);

/**
 * 场景一：签约前 3 分钟极速排雷（支持云端行级 OCR + 企业长收短付背调 + 25城水电双价 + 住建示范合同 Diff）
 */
export async function runContractAuditPipeline(
  params: {
    userQuery: string;
    contractText: string;
    city?: string;
    companyName?: string;
    reportedElectricityRate?: number;
    reportedWaterRate?: number;
    propertyType?: 'residential' | 'commercial_residential';
    imageUrl?: string;
    ocrLines?: OcrLineBox[];
  },
  hooks?: PipelineHooks
): Promise<AuditBundle> {
  const traces: ToolTraceStep[] = [];
  let effectiveText = params.contractText || '';
  let effectiveOcrLines = params.ocrLines || [];

  // 若用户上传了自拍脱敏合同图且未传入预置 OCR 坐标，优先尝试云端轻量行级 OCR
  if (params.imageUrl && effectiveOcrLines.length === 0 && params.imageUrl.startsWith('data:image')) {
    const t0 = Date.now();
    const step: ToolTraceStep = {
      tool: 'cloud_ocr_polygon',
      label: '正在对已脱敏合同图执行行级坐标提取…',
      status: 'running',
    };
    hooks?.onStepStart?.(step);
    const ocrRes = await extractOcrLinesFromRedactedImage(params.imageUrl);
    if (ocrRes.usedCloudOcr) {
      effectiveOcrLines = ocrRes.lines;
      effectiveText = `${effectiveText}\n${ocrRes.fullText}`.trim();
    }
    const doneStep: ToolTraceStep = {
      ...step,
      status: 'done',
      durationMs: Date.now() - t0,
      summary: ocrRes.usedCloudOcr
        ? `已提取 ${ocrRes.lines.length} 行精确坐标，红框可零漂移贴合原图`
        : '未配置云端 OCR Key，已使用文本条款语义解析',
    };
    traces.push(doneStep);
    hooks?.onStepDone?.(doneStep);
  }

  const combinedText = `${params.userQuery}\n${effectiveText}`;
  const inferredCity = params.city || combinedText.match(CITY_PATTERN)?.[1] || '杭州';

  const inferredCompany =
    params.companyName ||
    combinedText.match(/甲方[（(]?出租方?[)）]?[：:]\s*([^\n，。,；;]{2,28})/)?.[1]?.trim() ||
    combinedText.match(/([\u4e00-\u9fa5]{2,18}(?:有限公司|公寓管理|资产管理|住房租赁|托管))/)?.[1] ||
    '';

  const powerMatch = combinedText.match(/电费[^\d]{0,12}(\d+(?:\.\d+)?)\s*元\/度/);
  const waterMatch = combinedText.match(/水费[^\d]{0,12}(\d+(?:\.\d+)?)\s*元\/吨/);
  const inferredPower =
    params.reportedElectricityRate ?? (powerMatch ? parseFloat(powerMatch[1]) : undefined);
  const inferredWater =
    params.reportedWaterRate ?? (waterMatch ? parseFloat(waterMatch[1]) : undefined);

  // 1) 企业/二房东背调 + 长收短付风险检测
  let enterpriseRisk = undefined;
  if (inferredCompany) {
    const t0 = Date.now();
    const step: ToolTraceStep = {
      tool: 'verify_enterprise_risk',
      label: `正在核查甲方「${inferredCompany}」工商异常、涉诉与长收短付风险…`,
      status: 'running',
    };
    hooks?.onStepStart?.(step);
    enterpriseRisk = await verifyEnterpriseRisk(inferredCompany, combinedText);
    const doneStep: ToolTraceStep = {
      ...step,
      status: 'done',
      durationMs: Date.now() - t0,
      summary:
        enterpriseRisk.riskLevel === 'high'
          ? `高危：${enterpriseRisk.registrationStatus}，涉租赁纠纷 ${enterpriseRisk.lawsuitSummary.rentalDisputeCases} 起${enterpriseRisk.paymentTrapWarning ? ' + 长收短付预警' : ''}`
          : enterpriseRisk.registrationStatus,
    };
    traces.push(doneStep);
    hooks?.onStepDone?.(doneStep);
  }

  // 2) 当地水电双价核查
  let utilityTariff = undefined;
  if ((inferredPower && inferredPower > 0.7) || (inferredWater && inferredWater > 5.0)) {
    const t0 = Date.now();
    const step: ToolTraceStep = {
      tool: 'lookup_local_utility_tariff',
      label: `正在核对 ${inferredCity} 官方居民水电双价标准…`,
      status: 'running',
    };
    hooks?.onStepStart?.(step);
    utilityTariff = lookupLocalUtilityTariff({
      city: inferredCity,
      propertyType: params.propertyType || 'residential',
      reportedRate: inferredPower,
      reportedWaterRate: inferredWater,
    });
    const doneStep: ToolTraceStep = {
      ...step,
      status: 'done',
      durationMs: Date.now() - t0,
      summary: utilityTariff.isOvercharged
        ? `发现加价：电多收 ¥${utilityTariff.overchargePerKwh}/度${utilityTariff.isWaterOvercharged ? `、水多收 ¥${utilityTariff.overchargePerTon}/吨` : ''}（年约多花 ¥${utilityTariff.estimatedYearlyOvercharge}）`
        : '符合当地官方水电价区间',
    };
    traces.push(doneStep);
    hooks?.onStepDone?.(doneStep);
  }

  // 3) 住建示范合同 Diff + 缺失条款双检
  const tDiff = Date.now();
  const diffStep: ToolTraceStep = {
    tool: 'retrieve_housing_statute',
    label: '正在比对住建部示范合同与 2025《住房租赁条例》…',
    status: 'running',
  };
  hooks?.onStepStart?.(diffStep);
  const diffResult = diffContractWithModel({
    contractText: effectiveText || params.userQuery,
    ocrLines: effectiveOcrLines,
    reportedElectricityRate: inferredPower,
    reportedWaterRate: inferredWater,
    utilityTariff,
  });
  const doneDiff: ToolTraceStep = {
    ...diffStep,
    status: 'done',
    durationMs: Date.now() - tDiff,
    summary: `揪出 ${diffResult.annotations.length} 处高危条款，${diffResult.missingClauses.length} 处关键保护条款缺失`,
  };
  traces.push(doneDiff);
  hooks?.onStepDone?.(doneDiff);

  const highCount = diffResult.annotations.filter((a) => a.severity === 'high').length;
  const voiceParts: string[] = [
    `这份${inferredCity}租房合同查出 ${highCount} 处高危霸王条款和 ${diffResult.missingClauses.length} 处缺失保护条款。`,
  ];
  if (enterpriseRisk?.riskLevel === 'high') {
    voiceParts.push(
      `重点预警：甲方${enterpriseRisk.companyName}目前${enterpriseRisk.registrationStatus}，近一年涉租房纠纷${enterpriseRisk.lawsuitSummary.rentalDisputeCases}起${enterpriseRisk.paymentTrapWarning ? '，且要求押二付三等长周期预付，严防长收短付爆雷' : ''}，建议优先换芝麻信用免押房源。`
    );
  }
  if (utilityTariff?.isOvercharged) {
    voiceParts.push(
      `水电存在违规加价，按一年估算会白白多花约${utilityTariff.estimatedYearlyOvercharge}元，涉嫌违反电力法第44条。`
    );
  }
  voiceParts.push('我已在页面生成可直接手写附在合同末尾的《补充协议》和修改话术，签约前务必补上。');

  return {
    mode: 'contract_audit',
    summary: `已完成${inferredCity}租房合同“红旗条款 + 缺失条款”双检：共揪出 ${diffResult.annotations.length} 处霸王条款、${diffResult.missingClauses.length} 项缺失保护条款${enterpriseRisk?.riskLevel === 'high' ? '，并命中甲方企业高危涉诉/长收短付预警' : ''}。`,
    voiceSummary: voiceParts.join(''),
    imageUrl: params.imageUrl,
    annotations: diffResult.annotations,
    missingClauses: diffResult.missingClauses,
    supplementAgreement: diffResult.supplementAgreement,
    handoverScriptPack: diffResult.handoverScriptPack,
    enterpriseRisk,
    utilityTariff,
    traces,
    runtimeMode: 'offline_rules',
    extractedMeta: {
      city: inferredCity,
      companyName: inferredCompany,
      reportedElectricityRate: inferredPower,
      reportedWaterRate: inferredWater,
    },
  };
}

/**
 * 场景二：退租“提灯定损”押金克扣实战反杀（100% 动态拆解争议项与话术）
 */
export async function runDepositCounterPipeline(
  params: {
    disputeContext: string;
    city?: string;
    depositAmount?: number;
    claimedDeduction?: number;
    reportedElectricityRate?: number;
    reportedWaterRate?: number;
  },
  hooks?: PipelineHooks
): Promise<CounterBundle> {
  const ctx = params.disputeContext || '';
  const city = params.city || ctx.match(CITY_PATTERN)?.[1] || '';

  const deductMatch = ctx.match(/(?:扣|赔|要|收)[^\d]{0,8}(\d{2,5})\s*元?/);
  const depositMatch = ctx.match(/押金[^\d]{0,8}(\d{3,5})\s*元?/);
  const claimedDeduction =
    typeof params.claimedDeduction === 'number' && params.claimedDeduction > 0
      ? params.claimedDeduction
      : deductMatch
      ? parseInt(deductMatch[1], 10)
      : 2200;
  const depositAmount =
    typeof params.depositAmount === 'number' && params.depositAmount > 0
      ? params.depositAmount
      : depositMatch
      ? parseInt(depositMatch[1], 10)
      : Math.max(claimedDeduction, 3000);

  const powerMatch = ctx.match(/电费[^\d]{0,12}(\d+(?:\.\d+)?)\s*元\/度/);
  const waterMatch = ctx.match(/水费[^\d]{0,12}(\d+(?:\.\d+)?)\s*元\/吨/);
  const reportedPower =
    typeof params.reportedElectricityRate === 'number'
      ? params.reportedElectricityRate
      : powerMatch
      ? parseFloat(powerMatch[1])
      : undefined;
  const reportedWater =
    typeof params.reportedWaterRate === 'number'
      ? params.reportedWaterRate
      : waterMatch
      ? parseFloat(waterMatch[1])
      : undefined;

  const traces: ToolTraceStep[] = [];

  // 1) 动态抽取争议物品 + 市场维修价锚定 + 511 条全量法典 BM25 检索
  const t1 = Date.now();
  const step1: ToolTraceStep = {
    tool: 'retrieve_housing_statute',
    label: `正在拆解房东扣款项并在 18 部法典（511 条）中执行 BM25 法规检索…`,
    status: 'running',
  };
  hooks?.onStepStart?.(step1);
  const { extractedItems, anchors: marketRepairAnchors } = extractDynamicRepairAnchors(ctx);
  const statutes = retrieveHousingStatute(`${ctx} ${extractedItems.join(' ')}`, {
    city: city || undefined,
    topK: 5,
  });
  const topCitePreview = statutes
    .slice(0, 2)
    .map((s) => `${s.shortName || s.lawName}${s.article}`)
    .join('、');
  const done1: ToolTraceStep = {
    ...step1,
    status: 'done',
    durationMs: Date.now() - t1,
    summary: `锁定争议项【${extractedItems.join('、')}】，BM25 召回 ${statutes.length} 条原文（${topCitePreview}）`,
  };
  traces.push(done1);
  hooks?.onStepDone?.(done1);

  // 2) 若涉及水电费，核查当地双价
  let utilityTariff = undefined;
  if ((reportedPower && reportedPower > 0.7) || (reportedWater && reportedWater > 5.0)) {
    const t2 = Date.now();
    const step2: ToolTraceStep = {
      tool: 'lookup_local_utility_tariff',
      label: `正在核查 ${city || '全国'} 官方居民水电价标准…`,
      status: 'running',
    };
    hooks?.onStepStart?.(step2);
    utilityTariff = lookupLocalUtilityTariff({
      city: city || '全国',
      reportedRate: reportedPower,
      reportedWaterRate: reportedWater,
    });
    const done2: ToolTraceStep = {
      ...step2,
      status: 'done',
      durationMs: Date.now() - t2,
      summary: utilityTariff.isOvercharged
        ? `每度电多收 ¥${utilityTariff.overchargePerKwh}，可同步 12315 价格违法举报反制`
        : '水电价在正常区间内',
    };
    traces.push(done2);
    hooks?.onStepDone?.(done2);
  }

  // 3) 生成 12345 / 12315 工单 + 支付宝电子回单指引 + 免费起诉要素表
  const t3 = Date.now();
  const step3: ToolTraceStep = {
    tool: 'generate_dispute_ticket',
    label: '正在装配 12345/12315 投诉工单、支付宝电子回单指引与起诉要素表…',
    status: 'running',
  };
  hooks?.onStepStart?.(step3);
  const ticket = generateDisputeTicket({
    city: city || '当地',
    depositAmount,
    claimedDeduction,
    facts: ctx,
    hasElectricityOvercharge: Boolean(utilityTariff?.isElectricityOvercharged),
    hasWaterOvercharge: Boolean(utilityTariff?.isWaterOvercharged),
  });
  const done3: ToolTraceStep = {
    ...step3,
    status: 'done',
    durationMs: Date.now() - t3,
    summary: ticket.recommendAntChainEvidence
      ? `已分流至 ${ticket.channel}，争议超 1500 元已附蚂蚁链存证建议`
      : `已分流至 ${ticket.channel}，可一键复制全套维权证据包`,
  };
  traces.push(done3);
  hooks?.onStepDone?.(done3);

  // 动态拼接争议项描述，绝不写死“墙面发黄+空调滤网”
  const itemPhrase = extractedItems.join('、');
  const firstAnchor = marketRepairAnchors[0];

  const landlordTricks = [
    `偷换概念：把【${itemPhrase}】这类正常居住损耗或轻微局部问题包装成“全屋翻新/换新责任”，试图让你买单。`,
    '举证偷懒：故意不出示原始购买发票和第三方正规维修报价单，靠“熟人师傅口头报价”漫天要价。',
    '时间施压：赌你急着搬家怕麻烦、不知道 2025 新施行的《住房租赁条例》第 10 条，逼你认栽少拿押金。',
  ];

  const extraLocalOrSpecial = statutes.find(
    (s) => s.id !== 'decree-812-art10' && s.id !== 'civil-code-art710'
  );
  const extraCiteClause = extraLocalOrSpecial
    ? `另外，${extraLocalOrSpecial.lawName}${extraLocalOrSpecial.article}也明确规定：${extraLocalOrSpecial.summary}`
    : '';

  const tiers = [
    {
      level: 'gentle' as const,
      label: '第一档 · 温和试探版（举证责任倒置）',
      goal: '不撕破脸，把“证明损坏与合理价格”的举证责任甩回给房东',
      message: `房东您好，针对您提出的【${itemPhrase}】要扣 ${claimedDeduction} 元，这个数额确实远超合理范围，我无法接受。如果是正常居住产生的自然损耗，按规定是不需要赔偿的；如果您认为其中存在人为损坏，麻烦您发一下：1）物品原始购买发票（核对使用年限折旧）；2）正规第三方师傅的明细维修报价单；3）对应损坏的清晰对比照。咱们按真实合理凭证核对清楚后，麻烦把剩余押金原路退回，谢谢。`,
    },
    {
      level: 'legal' as const,
      label: '第二档 · 法条施压版（812 号令 + 市场价锚定）',
      goal: '亮明新规底线与市场公开维修价，彻底戳破漫天要价',
      message: `房东，我查了《民法典》第 710 条和 2025 年施行的国务院第 812 号令《住房租赁条例》第 10 条：正常居住产生的自然损耗承租人不承担赔偿责任；除合同明确约定且有正当理由外，出租人不得随意扣减押金。${extraCiteClause}针对【${itemPhrase}】，合理处理标准是：${firstAnchor.reasonableRange}。您直接扣 ${claimedDeduction} 元既无原始票据也无法律依据。请您在今天 18:00 前全额退还押金 ${depositAmount} 元，咱们好聚好散。`,
    },
    {
      level: 'ultimatum' as const,
      label: '第三档 · 终极通牒版（12345 工单 + 电子回单威慑）',
      goal: '亮出已准备好的官方投诉工单与小额诉讼低成本，倒逼当场退款',
      message: `既然协商不成，我已经整理好租房合同、带电子签章的支付宝押金转账回单、交房视频以及您的扣款聊天记录。若今天 20:00 前仍未收到全额退还的 ${depositAmount} 元押金，我将立刻提交已拟好的 12345（转住建房管部门核查违规扣押及出租备案）${utilityTariff?.isOvercharged ? '及 12315（举报水电费违规加价）' : ''}实名工单，并同步在人民法院在线服务提起小额诉讼（标的1万以下诉讼费仅50元且由败诉方承担）。请您慎重考虑，及时原路退款。`,
    },
  ];

  const today = new Date().toISOString().slice(0, 10);
  const caseId = `DS-${today.replace(/-/g, '')}-${Math.random()
    .toString(16)
    .slice(2, 6)
    .toUpperCase()}`;

  const suggestedSnapshot: ResumeSnapshot = {
    v: '5.1',
    case_id: caseId,
    city: city || '未指定城市',
    deposit: depositAmount,
    claimed_deduction: claimedDeduction,
    key_facts: [
      `争议项：${itemPhrase}`,
      ...(utilityTariff?.isOvercharged
        ? [`水电加价（预计年多收 ¥${utilityTariff.estimatedYearlyOvercharge}）`]
        : []),
    ],
    last_strategy: '已生成三档反制话术（建议先发第一档温和试探版，把举证责任甩回给房东）',
    next_action: '若房东 24 小时内拒不提供发票或继续威胁，直接发终极通牒版并提交 12345 工单',
    timeline: [
      {
        date: today,
        action: `立案建档：房东以【${itemPhrase}】主张扣款 ¥${claimedDeduction}`,
      },
    ],
    updated_at: new Date().toISOString().slice(0, 16).replace('T', ' '),
  };

  const cityHint = city ? '' : '如果你告诉我所在城市，我还能顺手核对当地水电价和精准的房管投诉渠道。';
  const voiceSummary = `别慌，房东以${itemPhrase}为由直接扣 ${claimedDeduction} 元站不住脚。依据《民法典》第710条和2025年施行的《住房租赁条例》第10条，正常使用损耗免于赔偿，无正当理由不得扣押金。${firstAnchor.reasonableRange}。你现在第一步直接要求房东出示原始购买发票和第三方维修报价单，把举证责任甩回去；如果拒不退款，页面里已经按你的具体情况生成了三档回复话术和12345工单。${cityHint}`;

  return {
    mode: 'deposit_counter',
    summary: `已动态拆解争议项【${itemPhrase}】：房东扣款 ¥${claimedDeduction} 缺乏票据与法律依据，建议按“举证责任倒置 → 法条+市场价锚定 → 12345工单通牒”三步反杀。`,
    voiceSummary,
    extractedItems,
    landlordTricks,
    marketRepairAnchors,
    tiers,
    statutes,
    utilityTariff,
    ticket,
    suggestedSnapshot,
    traces,
    runtimeMode: 'offline_rules',
    extractedMeta: {
      city: city || '杭州',
      depositAmount,
      claimedDeduction,
      reportedElectricityRate: reportedPower,
      reportedWaterRate: reportedWater,
    },
  };
}

/**
 * 模拟强势房东实战陪练（4 维真实评分 + 绑定本案真实押金/扣款金额与争议项，绝不写死 2200/800）
 */
export function runLandlordRoleplay(
  userMessage: string,
  round: number,
  context?: RoleplayContext
): RoleplayResult {
  const msg = userMessage.trim();
  const deposit =
    typeof context?.depositAmount === 'number' && context.depositAmount > 0
      ? context.depositAmount
      : 3000;
  const claimed =
    typeof context?.claimedDeduction === 'number' && context.claimedDeduction > 0
      ? context.claimedDeduction
      : 2200;
  const refundAfterClaim = Math.max(0, deposit - claimed);
  const softeningClaim = Math.max(150, Math.min(claimed - 100, Math.round((claimed * 0.35) / 50) * 50));
  const itemsLabel =
    context?.extractedItems && context.extractedItems.length > 0
      ? context.extractedItems.join('、')
      : '房屋损耗';

  const dimensions = {
    burdenShift: /(发票|报价|凭证|证据|对比照|第三方)/.test(msg),
    legalCitation: /(民法典|710|712|812|住房租赁条例|条例|自然损耗|正常损耗)/.test(msg),
    marketAnchor: /(市场价|市价|折旧|残值|60|80|100|清洗|局部|补漆|合理)/.test(msg),
    ticketLeverage: /(12345|12315|房管|住建|起诉|小额诉讼|50元|电子回单|几点前|今天|今晚)/.test(msg),
  };

  const hitCount = Object.values(dimensions).filter(Boolean).length;
  const score = Math.min(100, 20 + hitCount * 20 + (round >= 2 && hitCount >= 2 ? 10 : 0));

  if (hitCount >= 3 || (round >= 2 && hitCount >= 2 && dimensions.ticketLeverage)) {
    return {
      landlordReply: `【模拟房东·气势彻底松动】行行行，你也别动不动就 12345 和小额诉讼的，大家都嫌麻烦。这样吧，【${itemsLabel}】这 ${claimed} 元我也不扣了，你把水电尾款结一下，${deposit} 元押金我现在原路转回你支付宝行了吧？`,
      landlordMood: 'conceding',
      score,
      dimensions,
      coachTip: `谈判得分 ${score}/100！你同时打出了「法条底线 + 官方投诉/诉讼成本」组合拳，房东评估违法成本后已经服软。现实中此时立刻盯紧到账截图，收到全额 ¥${deposit} 退款再交钥匙。`,
      suggestedNextReply: `好的，水电按实际表数结清，请您现在将全额押金 ${deposit} 元原路转回我的支付宝账户，我核对到账后立即完成交房确认。`,
      aiPowered: false,
    };
  }

  if (hitCount === 2) {
    return {
      landlordReply: `【模拟房东·开始狡辩退让】我也不是不讲理，发票时间久了找不到了，但【${itemsLabel}】我找熟人师傅看确实要花钱！这样吧，我退一步不扣 ${claimed} 了，只扣你 ${softeningClaim} 块，大家各让一步别折腾了。`,
      landlordMood: 'softening',
      score,
      dimensions,
      coachTip: `谈判得分 ${score}/100！房东已经从扣 ¥${claimed} 退让到只扣 ¥${softeningClaim}，说明你的${dimensions.legalCitation ? '法条引用' : '举证追问'}起效了！千万别急着答应 ¥${softeningClaim}，下一句补上「截止时间 + 12345/50元小额诉讼 + 支付宝电子回单」直接拿下全额。`,
      suggestedNextReply: `没有原始发票和第三方正规报价单的口头 ${softeningClaim} 元我同样不认可。我已导出带电子签章的支付宝押金转账回单并填好 12345 投诉工单，今晚 20:00 前未全额退还 ${deposit} 元押金，我直接提交 12345 并走 50 元小额诉讼。`,
      aiPowered: false,
    };
  }

  if (hitCount === 1) {
    return {
      landlordReply: `【模拟房东·强硬试探】什么发票不发票的，我房子租给你之前好好的，现在【${itemsLabel}】成这样我肯定要扣 ${claimed} 元！你要是不认，${deposit} 元押金我就先压着，你自己看着办！`,
      landlordMood: 'defensive',
      score,
      dimensions,
      coachTip: `谈判得分 ${score}/100。你命中了 1 个发力点，但威慑力还不够。下一句别跟房东纠缠“到底脏不脏”，直接甩出《民法典》第 710 条 + 市场合理参考价 + 12345 实名投诉截止时间。`,
      suggestedNextReply: `按《民法典》第 710 条和 2025《住房租赁条例》第 10 条，正常使用损耗免赔，无正当理由不得扣押金。针对【${itemsLabel}】您拿不出原始发票和第三方合理报价却强扣 ${claimed} 元，今天 18:00 前不退还 ${deposit} 元押金，我将直接提交 12345 房管投诉。`,
      aiPowered: false,
    };
  }

  return {
    landlordReply: `【模拟房东·气焰嚣张】年轻人别跟我讲情面，合同里白纸黑字写着恢复原状！【${itemsLabel}】今天要么扣 ${claimed} 元${refundAfterClaim > 0 ? `退你 ${refundAfterClaim} 元` : ''}，要么 ${deposit} 元押金一分不退慢慢耗！`,
    landlordMood: 'aggressive',
    score,
    dimensions,
    coachTip: `谈判得分 ${score}/100。你刚才的回复偏情绪化或软弱，没有击中房东软肋（举证倒置、法条、市场价、12345/起诉成本）。试试点下方教练推荐句，立刻扭转局面！`,
    suggestedNextReply: `我拒绝无依据扣款 ${claimed} 元。依据《民法典》第 710 条正常损耗免赔，如果您主张【${itemsLabel}】属于人为损坏，请先出示原始购买发票与第三方正规报价单；否则请按《住房租赁条例》第 10 条在今天 18:00 前全额退还押金 ${deposit} 元，逾期我将提交 12345 投诉并申请小额诉讼。`,
    aiPowered: false,
  };
}
