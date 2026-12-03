import { DisputeTicketResult } from '../types';

export function generateDisputeTicket(params: {
  city?: string;
  depositAmount?: number;
  claimedDeduction?: number;
  facts: string;
  hasElectricityOvercharge?: boolean;
  hasWaterOvercharge?: boolean;
  evidenceList?: string[];
}): DisputeTicketResult {
  const city = params.city?.trim() || '当地';
  const deposit = params.depositAmount || 3000;
  const deduction = params.claimedDeduction || 2000;
  const hasUtilityIssue =
    Boolean(params.hasElectricityOvercharge) ||
    Boolean(params.hasWaterOvercharge) ||
    /(电费|水费|水电|1\.\d元\/度|加价)/.test(params.facts);

  const channel: DisputeTicketResult['channel'] = hasUtilityIssue
    ? '12345_12315双通道'
    : '12345_住建房产管理';

  const channelReason = hasUtilityIssue
    ? '同时涉及“无正当理由克扣押金”（归口住建/房管部门，走 12345 转办）与“水电费违规加价”（归口市场监管部门，走 12315 价格违法举报），双线施压退款效率最高。'
    : '属于典型的退租押金克扣争议，依据 2025《住房租赁条例》第 4 条与第 10 条，优先通过 12345 政务服务热线转办至当地县级以上房产管理部门介入调解与监管。';

  const evidenceChecklist = params.evidenceList?.length
    ? params.evidenceList
    : [
        '房屋租赁合同完整照片（含签字页与押金条款）',
        '支付宝《转账电子回单》（带电子签章，证明押金与租金支付事实）',
        '入住及退租当天房屋照片/视频（证明无恶意损坏、已打扫干净）',
        '房东微信/支付宝聊天记录完整录屏（含不合理扣款理由及拒不提供发票的回复）',
        ...(hasUtilityIssue ? ['房东收取高价水电费的账单截图或微信催收记录'] : []),
      ];

  const alipayReceiptGuide = [
    '打开支付宝 → 点击右下角「我的」→「账单」',
    '顶部搜索房东姓名/转账金额 → 找到押金或首月房租转账记录',
    '点击底部「申请电子回单」→ 输入对方真实姓名验证 → 10 秒下载带电子签章的 PDF 凭证，直接作为 12345 投诉与小额诉讼铁证！',
  ];

  const cleanFacts = params.facts.replace(/\s+/g, ' ').slice(0, 120);

  const demandItems: string[] = [
    `请房管部门依法介入核查，督促出租人限期全额退还被非法克扣的押金 ${deduction} 元；`,
  ];
  if (hasUtilityIssue) {
    demandItems.push(
      '请市场监管部门依法查处出租人违规加价收取水电费的行为并责令退还多收差价；'
    );
  }
  demandItems.push('如出租人为住房租赁企业或二房东，请核查其是否依法完成开业备案与资金监管。');
  const formattedDemands = demandItems.map((item, idx) => `${idx + 1}. ${item}`).join('');

  const ticketDraft = [
    `【投诉标题】举报${city}出租人违反《住房租赁条例》无正当理由克扣押金${hasUtilityIssue ? '并违规加收水电费' : ''}`,
    `【事实经过】本人承租${city}涉案房屋，合同约定押金 ${deposit} 元。现已按约退租交房，出租人以“${cleanFacts}”等正常使用损耗或无依据理由，强行扣留押金 ${deduction} 元，且拒绝出示原始购买发票与第三方合理维修报价单。`,
    `【法律依据】1. 2025 年国务院令第 812 号《住房租赁条例》第十条：除合同约定情形外，出租人无正当理由不得扣减押金；2. 《民法典》第七百一十条：正常使用导致租赁物损耗的，承租人不承担赔偿责任。${hasUtilityIssue ? ' 3. 《电力法》第四十四条：禁止任何单位和个人在电费中加收其他费用。' : ''}`,
    `【明确诉求】${formattedDemands}`,
  ].join('\n');

  const recommendAntChainEvidence = deduction > 1500;

  const litigationReferenceTable = {
    claimType: '房屋租赁合同纠纷（小额诉讼程序，一审终审快审）',
    defendantInfoHint:
      '个人房东需提供姓名+身份证号/手机号；企业二房东直接写营业执照全称与统一社会信用代码。',
    coreClaims: [
      `判令被告立即向原告返还房屋租赁押金人民币 ${deduction} 元；`,
      '判令被告支付自逾期退还之日起至实际付清之日止的资金占用利息（按 LPR 计算）；',
      '本案诉讼费用由被告承担。',
    ],
    statutoryBasis: [
      '《住房租赁条例》（国务院令第812号）第十条',
      '《中华人民共和国民法典》第七百一十条、第五百七十七条',
    ],
    feeEstimate: '标的额 1 万元以下，法院受理费仅 50 元（适用小额诉讼/调解减半仅 25 元），由败诉方承担。',
  };

  const fullPackageText = [
    `================ ${city} 租房押金维权全套证据与工单包 ================`,
    '',
    '一、标准化投诉工单（直接复制到 12345 / 12315 小程序提交）',
    ticketDraft,
    '',
    '二、必备证据清单',
    ...evidenceChecklist.map((e, i) => `${i + 1}. ${e}`),
    '',
    '三、支付宝 10 秒导出带电子签章《转账电子回单》步骤',
    ...alipayReceiptGuide.map((s, i) => `${i + 1}. ${s}`),
    '',
    '四、免费《小额诉讼起诉要素参考表》（人民法院在线服务小程序）',
    `案由：${litigationReferenceTable.claimType}`,
    `被告信息：${litigationReferenceTable.defendantInfoHint}`,
    `诉讼费用：${litigationReferenceTable.feeEstimate}`,
    ...litigationReferenceTable.coreClaims.map((c, i) => `诉求${i + 1}：${c}`),
    '',
    '（本材料由押金盾 V5.1 免费生成，仅作生活维权参考，不构成执业律师法律意见）',
  ].join('\n');

  return {
    channel,
    channelReason,
    title: `${city} · ${channel} 标准化维权工单草稿`,
    ticketDraft,
    evidenceChecklist,
    alipayReceiptGuide,
    fullPackageText,
    litigationReferenceTable,
    recommendAntChainEvidence,
    antChainReason: recommendAntChainEvidence
      ? `当前争议金额（${deduction} 元）已超过 1500 元，建议前往「蚂蚁链（鹊凿）」对微信/支付宝聊天记录进行司法级录屏存证，防止对方撤回或拉黑灭失证据。`
      : undefined,
  };
}
