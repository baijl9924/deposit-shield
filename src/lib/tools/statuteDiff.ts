import {
  MissingClauseItem,
  OcrLineBox,
  RedBoxAnnotation,
  StatuteItem,
  UtilityTariffResult,
} from '../types';

const DECREE_812_URL = 'https://www.mee.gov.cn/zcwj/gwywj/202507/t20250722_1123995.shtml';
const CIVIL_CODE_URL = 'https://www.gov.cn/xinwen/2020-06/01/content_5516649.htm';
const ELECTRICITY_LAW_URL = 'https://flk.npc.gov.cn/';

/**
 * 国家公开法规检索库（均附官方原文溯源 URL）
 * 覆盖 2025 国务院令第 812 号《住房租赁条例》与《民法典》合同编核心条文
 */
const STATUTE_DB: StatuteItem[] = [
  {
    id: 'decree-812-art10',
    lawName: '《住房租赁条例》（国务院令第812号，2025年9月15日施行）',
    article: '第十条',
    summary: '无合同明确约定情形，出租人无正当理由不得扣减押金。',
    fullText:
      '出租人收取押金的，应当在住房租赁合同中约定押金的数额、返还时间以及扣减押金的情形等事项。除住房租赁合同约定的情形以外，出租人无正当理由不得扣减押金。',
    sourceUrl: 'https://www.mee.gov.cn/zcwj/gwywj/202507/t20250722_1123995.shtml',
    tags: ['押金', '克扣', '提灯定损', '退租', '违约金'],
  },
  {
    id: 'civil-code-art710',
    lawName: '《中华人民共和国民法典》',
    article: '第七百一十条',
    summary: '承租人按照约定方法或租赁物性质使用导致正常损耗的，不承担赔偿责任。',
    fullText:
      '承租人按照约定的方法或者根据租赁物的性质使用租赁物，致使租赁物受到损耗的，不承担赔偿责任。',
    sourceUrl: 'https://www.gov.cn/xinwen/2020-06/01/content_5516649.htm',
    tags: ['自然损耗', '墙面发黄', '滤网', '老化', '提灯定损', '押金', '退租'],
  },
  {
    id: 'civil-code-art712',
    lawName: '《中华人民共和国民法典》',
    article: '第七百一十二条',
    summary: '出租人应当履行租赁物的维修义务，除非当事人另有约定。',
    fullText: '出租人应当履行租赁物的维修义务，但是当事人另有约定的除外。',
    sourceUrl: 'https://www.gov.cn/xinwen/2020-06/01/content_5516649.htm',
    tags: ['维修', '家电损坏', '空调', '洗衣机', '免责条款', '合同'],
  },
  {
    id: 'decree-812-art7',
    lawName: '《住房租赁条例》（国务院令第812号）',
    article: '第七条',
    summary: '出租住房必须符合建筑、消防、室内装饰装修强制标准（含甲醛），非居住空间不得单独出租。',
    fullText:
      '用于出租的住房应当符合建筑、消防、燃气、室内装饰装修等方面的法律、法规、规章和强制性标准，不得危及人身安全和健康。厨房、卫生间、阳台、过道、地下储藏室、车库等非居住空间，不得单独出租用于居住。',
    sourceUrl: 'https://www.mee.gov.cn/zcwj/gwywj/202507/t20250722_1123995.shtml',
    tags: ['甲醛', '隔断房', '厨房', '阳台', '地下室', '安全'],
  },
  {
    id: 'decree-812-art9',
    lawName: '《住房租赁条例》（国务院令第812号）',
    article: '第九条',
    summary: '出租人须出示权属证明，且未经承租人同意不得擅自进入租赁住房。',
    fullText:
      '出租人应当向承租人出示身份证明材料、拟出租住房的不动产权属证书或者其他证明其具有合法出租权利的材料；不得擅自进入租赁住房，但是经承租人同意或者依法可以进入的除外。',
    sourceUrl: 'https://www.mee.gov.cn/zcwj/gwywj/202507/t20250722_1123995.shtml',
    tags: ['擅自进门', '二房东', '产权证', '隐私', '转租'],
  },
  {
    id: 'decree-812-art11-12',
    lawName: '《住房租赁条例》（国务院令第812号）',
    article: '第十二条',
    summary: '禁止出租人以暴力、威胁、断水断电换锁等非法方式迫使腾退。',
    fullText:
      '出租人不得采取暴力、威胁或者其他非法方式迫使承租人解除住房租赁合同或者腾退租赁住房。',
    sourceUrl: 'https://www.mee.gov.cn/zcwj/gwywj/202507/t20250722_1123995.shtml',
    tags: ['断水断电', '换锁', '威胁', '赶人', '押金'],
  },
  {
    id: 'electricity-law-art44',
    lawName: '《中华人民共和国电力法》',
    article: '第四十四条',
    summary: '禁止任何单位和个人在电费中加收其他费用。',
    fullText: '禁止任何单位和个人在电费中加收其他费用；但是，法律、行政法规另有规定的，按照规定执行。',
    sourceUrl: ELECTRICITY_LAW_URL,
    tags: ['电费', '水电', '加价', '1.5元', '1.2元'],
  },
];

export function retrieveHousingStatute(queryIntent: string): StatuteItem[] {
  const q = (queryIntent || '').toLowerCase();
  const scored = STATUTE_DB.map((item) => {
    let score = 0;
    for (const tag of item.tags) {
      if (q.includes(tag.toLowerCase())) score += 3;
    }
    if (q.includes(item.article)) score += 4;
    if (q.includes('押金') && item.id === 'decree-812-art10') score += 2;
    if ((q.includes('损耗') || q.includes('发黄') || q.includes('脏')) && item.id === 'civil-code-art710') {
      score += 3;
    }
    return { item, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    // 默认返回最核心的两条押金与损耗底线法规
    return [STATUTE_DB[0], STATUTE_DB[1]];
  }
  return scored.slice(0, 4).map((s) => s.item);
}

function extractMatchedSnippet(text: string, pattern: RegExp, fallback: string): string {
  const lines = text
    .split(/[\n\r。；;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const hitLine = lines.find((line) => pattern.test(line));
  if (hitLine) return hitLine.slice(0, 120);
  const m = text.match(pattern);
  if (m && typeof m.index === 'number') {
    const start = Math.max(0, m.index - 12);
    const end = Math.min(text.length, m.index + m[0].length + 24);
    return text.slice(start, end).replace(/\s+/g, ' ').trim();
  }
  return fallback;
}

/**
 * 住建部《房屋租赁合同示范文本》语义 Diff + 红旗/缺失条款双检引擎
 * 当传入 OCR 行级坐标（ocrLines）时，按行号精确绑定红框坐标，杜绝 VLM 坐标漂移。
 */
export function diffContractWithModel(params: {
  contractText: string;
  ocrLines?: OcrLineBox[];
  reportedElectricityRate?: number;
  reportedWaterRate?: number;
  utilityTariff?: UtilityTariffResult;
}): {
  annotations: RedBoxAnnotation[];
  missingClauses: MissingClauseItem[];
  supplementAgreement: string;
  handoverScriptPack: string;
} {
  const text = params.contractText || '';
  const ocrLines = params.ocrLines || [];
  const annotations: RedBoxAnnotation[] = [];

  const findBox = (keywords: string[]) => {
    const hit = ocrLines.find((line) => keywords.some((kw) => line.text.includes(kw)));
    return hit ? { lineId: hit.lineId, bbox: hit.bbox } : {};
  };

  // 1. 提前退租没收全部押金 / 高额违约金
  const earlyTermRegex = /(提前退租|提前解约|单方解除).{0,25}(押金不退|没收押金|不予退还|200%|两个月|违约金)/;
  if (earlyTermRegex.test(text)) {
    const loc = findBox(['提前退租', '押金不退', '不予退还', '违约金']);
    const snippet = extractMatchedSnippet(
      text,
      earlyTermRegex,
      '合同约定了提前退租没收全部押金或高额违约金条款。'
    );
    const hasDoublePenalty = /(200%|两个月|另付.*违约金|双倍)/.test(snippet);
    annotations.push({
      id: 'risk-early-termination',
      ...loc,
      severity: 'high',
      clauseTitle: '霸王条款：提前退租没收全部押金',
      originalSnippet: snippet,
      plainVernacular: hasDoublePenalty
        ? '这句话的意思是：只要你提前搬走，哪怕你帮他找到了新租客，押金也会被全额没收，还要额外倒贴高额违约金。'
        : '这句话的意思是：只要你提前搬走，不管是否提前通知或帮忙转租，押金都可能被房东全额没收。',
      standardDiff: {
        modelContractClause:
          '住建部示范文本：承租人提前解除合同的，可提前 30 日书面通知，或经协商转租，违约金一般不超过 1 个月租金，且不可与没收押金重复惩罚。',
        deviationSummary: '房东删掉了“协商转租”和“提前通知期”，把押金直接变成惩罚性没收项。',
      },
      negotiationScript:
        '哥，合同里提前退租直接没收押金太重了，按住建示范合同，如果确实有工作变动，我提前30天通知并配合转租（转租成功不扣押金），您看我们把这条改温和点？',
      statuteRef: {
        title: '《住房租赁条例》（国务院令第812号）',
        article: '第十条',
        url: DECREE_812_URL,
      },
    });
  }

  // 2. 水电费违规加价（完全按合同实际单价或用户确认单价动态生成，绝不写死 1.5元/8元）
  const powerRegex = /(电费|用电)[^\d\n]{0,12}(\d+(?:\.\d+)?)\s*元\/?度/;
  const waterRegex = /(水费|用水)[^\d\n]{0,12}(\d+(?:\.\d+)?)\s*元\/?吨/;
  const powerMatch = text.match(powerRegex);
  const waterMatch = text.match(waterRegex);
  const actualPower =
    params.reportedElectricityRate ?? (powerMatch ? parseFloat(powerMatch[2]) : undefined);
  const actualWater =
    params.reportedWaterRate ?? (waterMatch ? parseFloat(waterMatch[2]) : undefined);

  const isPowerHigh =
    Boolean(params.utilityTariff?.isElectricityOvercharged) ||
    (typeof actualPower === 'number' && actualPower > 0.7);
  const isWaterHigh =
    Boolean(params.utilityTariff?.isWaterOvercharged) ||
    (typeof actualWater === 'number' && actualWater > 5.0);

  if (isPowerHigh || isWaterHigh) {
    const loc = findBox(['电费', '水费', actualPower ? String(actualPower) : '度', '吨']);
    const matchedUtilitySnippet = extractMatchedSnippet(
      text,
      isPowerHigh ? powerRegex : waterRegex,
      [
        typeof actualPower === 'number' ? `电费按 ${actualPower} 元/度结算` : '',
        typeof actualWater === 'number' ? `水费按 ${actualWater} 元/吨结算` : '',
      ]
        .filter(Boolean)
        .join('，')
    );

    const rateDesc = [
      typeof actualPower === 'number' && isPowerHigh ? `电费 ${actualPower} 元/度` : '',
      typeof actualWater === 'number' && isWaterHigh ? `水费 ${actualWater} 元/吨` : '',
    ]
      .filter(Boolean)
      .join('、');

    const officialDesc = params.utilityTariff
      ? `${params.utilityTariff.city}官方标准为${params.utilityTariff.officialRangeLabel}，按一年估算约多花 ¥${params.utilityTariff.estimatedYearlyOvercharge}`
      : '居民民电通常约 0.5~0.6 元/度、民水约 3~4.5 元/吨，长期住下来一年会白白多花上千元';

    annotations.push({
      id: 'risk-electricity-overcharge',
      ...loc,
      severity: 'high',
      clauseTitle: isPowerHigh && isWaterHigh ? '违规加价：水电双价远超居民标准' : isPowerHigh ? '违规加价：电费远超居民标准' : '违规加价：水费高于居民标准',
      originalSnippet: matchedUtilitySnippet,
      plainVernacular: `合同里把${rateDesc}定得明显高于政府指导价（${officialDesc}），属于典型的转供电/转供水加价吃差价。`,
      standardDiff: {
        modelContractClause:
          '住建部示范文本：水、电、燃气费按政府定价及实际表数结算，转供电方不得在电费中加收任何差价。',
        deviationSummary: `将政府定价的公共事业费偷换为固定高价（${rateDesc}），涉嫌违反《电力法》第 44 条。`,
      },
      negotiationScript: `我看合同里写的是${rateDesc}，咱们这是民用住宅吧？现在国家规定转供电水电不能加价，咱们按供电局/水务实际官方账单平摊结算，这样后面也不容易扯皮。`,
      statuteRef: {
        title: '《中华人民共和国电力法》',
        article: '第四十四条',
        url: ELECTRICITY_LAW_URL,
      },
    });
  }

  // 3. 维修义务转嫁（房东免责条款）
  const repairShiftRegex = /(家电|设施|维修|损坏).{0,25}(均由乙方承担|乙方自理|乙方自行承担|甲方概不负责|全部由承租人)/;
  if (repairShiftRegex.test(text)) {
    const loc = findBox(['家电', '维修', '乙方自理', '乙方自行承担', '概不负责']);
    const snippet = extractMatchedSnippet(
      text,
      repairShiftRegex,
      '合同约定了房屋家电及设施维修全部由承租人自行承担。'
    );
    annotations.push({
      id: 'risk-repair-shift',
      ...loc,
      severity: 'high',
      clauseTitle: '免责陷阱：把房东维修义务全甩给租客',
      originalSnippet: snippet,
      plainVernacular:
        '这句话的意思是：哪怕屋里是一台用了很多年的老家电，住进去自然老化坏了，你也得自掏腰包帮他修甚至换新的。',
      standardDiff: {
        modelContractClause:
          '住建部示范文本 + 《民法典》第712条：主体结构及配备家电的自然老化、非人为损坏，由出租人负责维修并承担费用。',
        deviationSummary: '房东偷偷删掉了“出租人维修义务”，把自然老化风险 100% 转移给租客。',
      },
      negotiationScript:
        '维修条款里写所有故障都由租客自理不太合理哈，老家电自然老化坏了肯定得房东修，人为弄坏的我负责，咱们在合同里注明“非人为及自然老化由甲方维修”就行。',
      statuteRef: {
        title: '《中华人民共和国民法典》',
        article: '第七百一十二条',
        url: CIVIL_CODE_URL,
      },
    });
  }

  // 4. 退租苛刻清洁 / 强制恢复原状（同时覆盖“深度保洁...扣款”与“支付300元深度保洁费”两种语序）
  const cleanRegex =
    /(?:(?:恢复原状|深度保洁|空气治理|折旧费|磨损费).{0,25}(?:扣|承担|支付|\d{2,4}\s*元|押金)|(?:扣|承担|支付|收取|交纳).{0,15}(?:\d{2,4}\s*元)?\s*(?:深度保洁|保洁费|空气治理|折旧费|磨损费|墙面复原费|恢复原状))/;
  if (cleanRegex.test(text)) {
    const loc = findBox(['恢复原状', '深度保洁', '折旧费', '磨损']);
    const snippet = extractMatchedSnippet(
      text,
      cleanRegex,
      '合同约定了退租强制保洁费、折旧费或恢复原状扣款条款。'
    );
    const feeMatch = snippet.match(/(\d{2,4})\s*元/);
    const feeLabel = feeMatch ? `${feeMatch[1]} 元` : '一笔固定';
    annotations.push({
      id: 'risk-forced-cleaning',
      ...loc,
      severity: 'medium',
      clauseTitle: '退租暗坑：借“深度保洁/恢复原状”预埋扣款口子',
      originalSnippet: snippet,
      plainVernacular: `这句话的意思是：不管你退租时打扫得多干净，房东都能借这条稳稳扣掉你${feeLabel}费用，还可能顺带找茬扣墙面翻新费。`,
      standardDiff: {
        modelContractClause:
          '住建部示范文本 + 《民法典》第710条：承租人正常居住产生的墙面自然氧化、地板轻微划痕等自然损耗免于赔偿，清扫干净即可交房。',
        deviationSummary: '用模糊的“恢复原状/深度保洁”架空了法定正常损耗免赔权。',
      },
      negotiationScript: `退租我肯定会打扫干净再交房，但合同里强制收${feeLabel}保洁或复原费不太合理，正常居住的自然损耗按民法典是免赔的，这条咱们改成“交房时自行打扫干净即可”。`,
      statuteRef: {
        title: '《中华人民共和国民法典》',
        article: '第七百一十条',
        url: CIVIL_CODE_URL,
      },
    });
  }

  // 若未命中任何特定文本（例如用户只上传了一段简短自定义文本），给出通用体检提醒
  if (annotations.length === 0) {
    annotations.push({
      id: 'risk-general-check',
      severity: 'medium',
      clauseTitle: '未检测到明确押金退还时限与损耗免责边界',
      originalSnippet: text.slice(0, 80) || '合同条款摘要',
      plainVernacular:
        '大白话提醒：合同里没写清楚的空白地带，退租时最容易被房东自由发挥扣押金。',
      standardDiff: {
        modelContractClause:
          '住建部示范文本：必须明确押金退还具体天数（建议 3 个工作日内）及正常使用损耗免赔。',
        deviationSummary: '缺少对出租人退押金时限的硬约束。',
      },
      negotiationScript:
        '麻烦我们在合同空白处补充一句：退租结清水电后 3 个工作日内无息退还全部押金，正常居住产生的自然损耗不扣押金。',
      statuteRef: {
        title: '《住房租赁条例》（国务院令第812号）',
        article: '第十条',
        url: DECREE_812_URL,
      },
    });
  }

  // 缺失条款双检（不仅查“写了什么坑”，更查“没写什么坑”）
  const missingClauses: MissingClauseItem[] = [];
  if (!/(自然损耗|正常损耗).{0,10}(免赔|不承担|不扣)/.test(text)) {
    missingClauses.push({
      id: 'missing-wear-tear',
      title: '缺失：正常使用自然损耗免赔条款',
      whyImportant: '不写明这条，退租时房东最爱拿“墙面发黄、沙发压痕、空调滤网积灰”提灯定损。',
      addendumText:
        '1. 正常损耗免赔：依据《民法典》第 710 条，乙方正常居住使用导致的墙面自然泛黄/轻微划痕、地板/家具正常磨损、家电自然老化等，均属正常损耗，退租时甲方不得以此为由扣减押金。',
    });
  }
  if (!/(押金).{0,15}(\d+\s*(日|天|工作日)内退还|当场退还)/.test(text)) {
    missingClauses.push({
      id: 'missing-deposit-deadline',
      title: '缺失：押金退还明确天数及逾期责任',
      whyImportant: '《住房租赁条例》第 10 条要求明确返还时间，不写天数房东可以无限期拖延。',
      addendumText:
        '2. 押金退还时限：租赁期满或合法解除合同、乙方腾退房屋并结清实际发生的水电燃气费后，甲方须于 3 个工作日内将押金全额无息原路退还；无正当理由逾期不退的，每逾期一日按未退押金的千分之三支付违约金。',
    });
  }
  if (!/(甲方负责维修|出租人.*维修|非人为损坏.*甲方)/.test(text)) {
    missingClauses.push({
      id: 'missing-repair-duty',
      title: '缺失：非人为故障的房东维修与时限约定',
      whyImportant: '避免入住后热水器、空调或下水道自然老化坏了，房东拖着不修或让你自费。',
      addendumText:
        '3. 维修责任划分：房屋主体结构、隐蔽水电管线及随房配备的家电设施，非因乙方故意或重大过失损坏的，由甲方在接到通知后 48 小时内负责维修并承担费用；逾期未修的，乙方可自行找第三方维修，凭正规票据从下期租金中抵扣。',
    });
  }

  const supplementAgreement = [
    '【房屋租赁合同补充协议】（可直接手写于合同末页空白处并双方签字）',
    ...missingClauses.map((m) => m.addendumText),
    '4. 效力优先：本补充协议与主合同条款不一致的，以本补充协议为准。',
    '甲方（签字）：________   乙方（签字）：________   日期：2026年__月__日',
  ].join('\n\n');

  const handoverScriptPack = [
    '【入住当天 1 分钟防坑留证话术（直接发房东微信/支付宝，借大厂服务器锁定免费第三方时间戳）】',
    '“房东您好，今天刚入住，我把入户水表、电表、燃气表当前读数，以及屋里原本已有的几处墙面小划痕/家具旧痕迹拍了照发您留个底，方便咱们以后退租核对，辛苦确认收到哈~”',
  ].join('\n');

  return {
    annotations,
    missingClauses,
    supplementAgreement,
    handoverScriptPack,
  };
}
