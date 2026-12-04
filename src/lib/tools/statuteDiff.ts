import {
  MissingClauseItem,
  OcrLineBox,
  RedBoxAnnotation,
  StatuteCategory,
  StatuteItem,
  UtilityTariffResult,
} from '../types';

const DECREE_812_URL = 'https://www.mee.gov.cn/zcwj/gwywj/202507/t20250722_1123995.shtml';
/** 国家法律法规数据库官方入口（HTTP 200，覆盖《民法典》《电力法》《价格法》《民事诉讼法》及国务院行政法规） */
const NPC_FLK_URL = 'https://flk.npc.gov.cn/';

export const STATUTE_CATEGORIES: StatuteCategory[] = [
  '押金与损耗',
  '合同与霸王条款',
  '维修与居住安全',
  '二房东与资金监管',
  '水电加价罚则',
  '举证与小额诉讼',
];

/**
 * 国家公开租房维权法规库（22 条核验原文，附 HTTP 200 官方溯源入口）
 * 覆盖：2025《住房租赁条例》（国务院令第812号）、《民法典》、《电力法》、《价格法》、《民事诉讼法》及《诉讼费用交纳办法》
 */
const STATUTE_DB: StatuteItem[] = [
  {
    id: 'decree-812-art10',
    lawName: '《住房租赁条例》（国务院令第812号）',
    article: '第十条',
    category: '押金与损耗',
    effectiveDate: '2025-09-15 施行',
    sourceLabel: '国务院令第812号全文',
    summary: '未在合同中明确约定扣减情形的，出租人无正当理由不得扣减押金。',
    fullText:
      '出租人收取押金的，应当在住房租赁合同中约定押金的数额、返还时间以及扣减押金的情形等事项。除住房租赁合同约定的情形以外，出租人无正当理由不得扣减押金。',
    sourceUrl: DECREE_812_URL,
    tags: ['押金', '克扣', '提灯定损', '退租', '违约金', '扣款', '返还时间'],
  },
  {
    id: 'civil-code-art710',
    lawName: '《中华人民共和国民法典》',
    article: '第七百一十条',
    category: '押金与损耗',
    effectiveDate: '2021-01-01 施行',
    sourceLabel: '国家法律法规数据库',
    summary: '按约定或房屋性质正常使用产生的自然损耗，租客不承担赔偿责任。',
    fullText:
      '承租人按照约定的方法或者根据租赁物的性质使用租赁物，致使租赁物受到损耗的，不承担赔偿责任。',
    sourceUrl: NPC_FLK_URL,
    tags: ['自然损耗', '正常损耗', '墙面发黄', '滤网', '老化', '提灯定损', '押金', '退租', '地板', '划痕'],
  },
  {
    id: 'civil-code-art497',
    lawName: '《中华人民共和国民法典》',
    article: '第四百九十七条',
    category: '合同与霸王条款',
    effectiveDate: '2021-01-01 施行',
    sourceLabel: '国家法律法规数据库',
    summary: '房东格式合同中不合理免除己方责任、加重租客责任或排除主要权利的霸王条款无效。',
    fullText:
      '有下列情形之一的，该格式条款无效：（一）具有本法第一编第六章第三节和本法第五百零六条规定的无效情形；（二）提供格式条款一方不合理地免除或者减轻其责任、加重对方责任、限制对方主要权利；（三）提供格式条款一方排除对方主要权利。',
    sourceUrl: NPC_FLK_URL,
    tags: ['霸王条款', '格式条款', '无效', '免责', '合同', '保洁费', '概不负责'],
  },
  {
    id: 'civil-code-art585',
    lawName: '《中华人民共和国民法典》',
    article: '第五百八十五条',
    category: '合同与霸王条款',
    effectiveDate: '2021-01-01 施行',
    sourceLabel: '国家法律法规数据库',
    summary: '合同约定的违约金过分高于实际损失的，租客可依法请求法院或仲裁机构适当调减。',
    fullText:
      '当事人可以约定一方违约时应当根据违约情况向对方支付一定数额的违约金，也可以约定因违约产生的损失赔偿额的计算方法。约定的违约金低于造成的损失的，人民法院或者仲裁机构可以根据当事人的请求予以增加；约定的违约金过分高于造成的损失的，人民法院或者仲裁机构可以根据当事人的请求予以适当减少。',
    sourceUrl: NPC_FLK_URL,
    tags: ['违约金', '提前退租', '转租', '没收押金', '双倍', '200%', '合同'],
  },
  {
    id: 'decree-812-art8',
    lawName: '《住房租赁条例》（国务院令第812号）',
    article: '第八条',
    category: '合同与霸王条款',
    effectiveDate: '2025-09-15 施行',
    sourceLabel: '国务院令第812号全文',
    summary: '租房须实名签约并向房产管理部门免费备案；房东不办备案的，租客可自行办理。',
    fullText:
      '出租人和承租人应当使用实名签订住房租赁合同。出租人应当按照规定，通过住房租赁管理服务平台等方式将住房租赁合同向租赁住房所在地房产管理部门备案，不得收取任何费用。出租人未办理住房租赁合同备案的，承租人可以办理备案。',
    sourceUrl: DECREE_812_URL,
    tags: ['备案', '实名', '合同', '备案费', '居住证', '公积金'],
  },
  {
    id: 'civil-code-art712',
    lawName: '《中华人民共和国民法典》',
    article: '第七百一十二条',
    category: '维修与居住安全',
    effectiveDate: '2021-01-01 施行',
    sourceLabel: '国家法律法规数据库',
    summary: '出租人应当履行租赁物的维修义务，老旧家电自然故障原则上由房东负责。',
    fullText: '出租人应当履行租赁物的维修义务，但是当事人另有约定的除外。',
    sourceUrl: NPC_FLK_URL,
    tags: ['维修', '家电损坏', '空调', '洗衣机', '热水器', '免责条款', '合同'],
  },
  {
    id: 'civil-code-art713',
    lawName: '《中华人民共和国民法典》',
    article: '第七百一十三条',
    category: '维修与居住安全',
    effectiveDate: '2021-01-01 施行',
    sourceLabel: '国家法律法规数据库',
    summary: '房东拖着不修的，租客可自行找人修且费用由房东承担；影响居住的可减租或延租期。',
    fullText:
      '承租人在租赁物需要维修时可以请求出租人在合理期限内维修。出租人未履行维修义务的，承租人可以自行维修，维修费用由出租人负担。因维修租赁物影响承租人使用的，应当相应减少租金或者延长租期。因承租人的过错致使租赁物需要维修的，出租人不承担前款规定的维修义务。',
    sourceUrl: NPC_FLK_URL,
    tags: ['维修', '拖着不修', '自行维修', '抵扣租金', '漏水', '家电'],
  },
  {
    id: 'decree-812-art7',
    lawName: '《住房租赁条例》（国务院令第812号）',
    article: '第七条',
    category: '维修与居住安全',
    effectiveDate: '2025-09-15 施行',
    sourceLabel: '国务院令第812号全文',
    summary: '出租房须符合消防、燃气与室内装修环保标准（含甲醛），厨房阳台地下室等非居住空间禁租。',
    fullText:
      '用于出租的住房应当符合建筑、消防、燃气、室内装饰装修等方面的法律、法规、规章和强制性标准，不得危及人身安全和健康。厨房、卫生间、阳台、过道、地下储藏室、车库等非居住空间，不得单独出租用于居住。',
    sourceUrl: DECREE_812_URL,
    tags: ['甲醛', '串串房', '隔断房', '厨房', '阳台', '地下室', '安全', '健康'],
  },
  {
    id: 'civil-code-art731',
    lawName: '《中华人民共和国民法典》',
    article: '第七百三十一条',
    category: '维修与居住安全',
    effectiveDate: '2021-01-01 施行',
    sourceLabel: '国家法律法规数据库',
    summary: '房屋甲醛超标等危及安全健康时，即便签约时明知质量不合格，租客仍可随时无责解约。',
    fullText:
      '租赁物危及承租人的安全或者健康的，即使承租人订立合同时明知该租赁物质量不合格，承租人仍然可以随时解除合同。',
    sourceUrl: NPC_FLK_URL,
    tags: ['甲醛', '解约', '退租', '串串房', '健康', '安全', '异味'],
  },
  {
    id: 'decree-812-art9',
    lawName: '《住房租赁条例》（国务院令第812号）',
    article: '第九条',
    category: '二房东与资金监管',
    effectiveDate: '2025-09-15 施行',
    sourceLabel: '国务院令第812号全文',
    summary: '房东须出示身份及房产证/合法转租证明，未经同意严禁擅自进门。',
    fullText:
      '出租人应当向承租人出示身份证明材料、拟出租住房的不动产权属证书或者其他证明其具有合法出租权利的材料，并配合承租人查询核实；不得擅自进入租赁住房，但是经承租人同意或者依法可以进入的除外。',
    sourceUrl: DECREE_812_URL,
    tags: ['擅自进门', '二房东', '产权证', '隐私', '转租', '权属证明', '看房'],
  },
  {
    id: 'decree-812-art11-12',
    lawName: '《住房租赁条例》（国务院令第812号）',
    article: '第十二条',
    category: '押金与损耗',
    effectiveDate: '2025-09-15 施行',
    sourceLabel: '国务院令第812号全文',
    summary: '依法解约须留合理腾退期，严禁房东以断水断电、换锁、威胁等方式暴力赶人。',
    fullText:
      '出租人依法解除住房租赁合同的，应当通知承租人，并为承租人腾退租赁住房留出合理时间。出租人不得采取暴力、威胁或者其他非法方式迫使承租人解除住房租赁合同或者腾退租赁住房。',
    sourceUrl: DECREE_812_URL,
    tags: ['断水断电', '换锁', '威胁', '赶人', '暴力腾退', '押金', '解除合同'],
  },
  {
    id: 'decree-812-art15',
    lawName: '《住房租赁条例》（国务院令第812号）',
    article: '第十五条',
    category: '二房东与资金监管',
    effectiveDate: '2025-09-15 施行',
    sourceLabel: '国务院令第812号全文',
    summary: '住房租赁企业须在领取执照 30 日内向房产管理部门报送开业信息并在醒目位置公示。',
    fullText:
      '从事住房租赁经营业务的企业，登记的经营范围应当使用“住房租赁”的表述。住房租赁企业应当自领取营业执照之日起30日内，向所在地房产管理部门报送开业信息。房产管理部门应当将住房租赁企业开业信息向社会公开。住房租赁企业应当在其经营场所醒目位置公示本企业开业信息、服务规范和标准等。',
    sourceUrl: DECREE_812_URL,
    tags: ['住房租赁企业', '二房东', '公寓管理', '备案', '开业信息', '托管'],
  },
  {
    id: 'decree-812-art19',
    lawName: '《住房租赁条例》（国务院令第812号）',
    article: '第十九条',
    category: '二房东与资金监管',
    effectiveDate: '2025-09-15 施行',
    sourceLabel: '国务院令第812号全文',
    summary: '从事转租经营的租赁企业必须设立并公示资金监管账户，严防“押二付三/长收短付”暴雷跑路。',
    fullText:
      '从事转租经营的住房租赁企业应当按照规定设立住房租赁资金监管账户并向社会公示，并通过该账户办理住房租赁资金收付业务，具体办法由国务院住房城乡建设主管部门会同有关部门制定。',
    sourceUrl: DECREE_812_URL,
    tags: ['资金监管', '长收短付', '押二付三', '年付', '跑路', '暴雷', '二房东', '托管'],
  },
  {
    id: 'civil-code-art716',
    lawName: '《中华人民共和国民法典》',
    article: '第七百一十六条',
    category: '二房东与资金监管',
    effectiveDate: '2021-01-01 施行',
    sourceLabel: '国家法律法规数据库',
    summary: '转租须经原房东同意；二房东未经原房东书面允许擅自转租的，原房东有权解约收房。',
    fullText:
      '承租人经出租人同意，可以将租赁物转租给第三人。承租人转租的，承租人与出租人之间的租赁合同继续有效；第三人造成租赁物损失的，承租人应当赔偿损失。承租人未经出租人同意转租的，出租人可以解除合同。',
    sourceUrl: NPC_FLK_URL,
    tags: ['转租', '二房东', '原房东', '书面同意', '清退'],
  },
  {
    id: 'civil-code-art725',
    lawName: '《中华人民共和国民法典》',
    article: '第七百二十五条',
    category: '合同与霸王条款',
    effectiveDate: '2021-01-01 施行',
    sourceLabel: '国家法律法规数据库',
    summary: '“买卖不破租赁”：租期内房东把房子卖了，原租房合同继续有效，新买家无权直接赶你走。',
    fullText: '租赁物在承租人按照租赁合同占有期限内发生所有权变动的，不影响租赁合同的效力。',
    sourceUrl: NPC_FLK_URL,
    tags: ['卖房', '买卖不破租赁', '过户', '赶人', '提前解约'],
  },
  {
    id: 'civil-code-art734',
    lawName: '《中华人民共和国民法典》',
    article: '第七百三十四条',
    category: '合同与霸王条款',
    effectiveDate: '2021-01-01 施行',
    sourceLabel: '国家法律法规数据库',
    summary: '租期届满继续使用未提异议的转为不定期租赁；续租时原租客在同等条件下享有优先承租权。',
    fullText:
      '租赁期限届满，承租人继续使用租赁物，出租人没有提出异议的，原租赁合同继续有效，但是租赁期限为不定期。租赁期限届满，房屋承租人享有以同等条件优先承租的权利。',
    sourceUrl: NPC_FLK_URL,
    tags: ['续租', '优先承租', '到期', '涨租', '不定期租赁'],
  },
  {
    id: 'electricity-law-art44',
    lawName: '《中华人民共和国电力法》',
    article: '第四十四条',
    category: '水电加价罚则',
    effectiveDate: '2018-12-29 修正',
    sourceLabel: '国家法律法规数据库',
    summary: '禁止任何单位和个人在电费中加收其他费用（转供电加价吃差价属违法行为）。',
    fullText: '禁止任何单位和个人在电费中加收其他费用；但是，法律、行政法规另有规定的，按照规定执行。',
    sourceUrl: NPC_FLK_URL,
    tags: ['电费', '水电', '加价', '1.5元', '1.2元', '转供电', '12315'],
  },
  {
    id: 'electricity-law-art66',
    lawName: '《中华人民共和国电力法》',
    article: '第六十六条',
    category: '水电加价罚则',
    effectiveDate: '2018-12-29 修正',
    sourceLabel: '国家法律法规数据库',
    summary: '违法在电费中加收其他费用的，市场监管部门责令返还多收费用，可并处五倍以下罚款。',
    fullText:
      '违反本法第三十三条、第四十三条、第四十四条规定，未按照国家核准的电价和用电计量装置的记录向用户计收电费、超越权限制定电价或者在电费中加收其他费用的，由物价行政主管部门给予警告，责令返还违法收取的费用，可以并处违法收取费用五倍以下的罚款；情节严重的，对有关主管人员和直接责任人员给予行政处分。',
    sourceUrl: NPC_FLK_URL,
    tags: ['电费', '罚款', '返还', '加价', '12315', '价格违法'],
  },
  {
    id: 'price-law-art39',
    lawName: '《中华人民共和国价格法》',
    article: '第三十九条',
    category: '水电加价罚则',
    effectiveDate: '1998-05-01 施行',
    sourceLabel: '国家法律法规数据库',
    summary: '经营者不执行政府指导价或政府定价的（含违规水电加价），没收违法所得并处五倍以下罚款。',
    fullText:
      '经营者不执行政府指导价、政府定价以及法定的价格干预措施、紧急措施的，责令改正，没收违法所得，可以并处违法所得五倍以下的罚款；没有违法所得的，可以处以罚款；情节严重的，责令停业整顿。',
    sourceUrl: NPC_FLK_URL,
    tags: ['水费', '电费', '政府定价', '价格法', '12315', '加价'],
  },
  {
    id: 'civil-proc-art67',
    lawName: '《中华人民共和国民事诉讼法》',
    article: '第六十七条',
    category: '举证与小额诉讼',
    effectiveDate: '2024-01-01 施行',
    sourceLabel: '国家法律法规数据库',
    summary: '“谁主张、谁举证”：房东声称物品损坏要扣押金，必须拿出原始发票与客观维修证据。',
    fullText:
      '当事人对自己提出的主张，有责任提供证据。当事人及其诉讼代理人因客观原因不能自行收集的证据，或者人民法院认为审理案件需要的证据，人民法院应当调查收集。',
    sourceUrl: NPC_FLK_URL,
    tags: ['举证', '发票', '证据', '谁主张谁举证', '报价单', '起诉'],
  },
  {
    id: 'civil-proc-art165',
    lawName: '《中华人民共和国民事诉讼法》',
    article: '第一百六十五条',
    category: '举证与小额诉讼',
    effectiveDate: '2024-01-01 施行',
    sourceLabel: '国家法律法规数据库',
    summary: '事实清楚、押金争议不大的简单金钱案件适用小额诉讼程序，实行一审终审，省时快捷。',
    fullText:
      '基层人民法院和它派出的法庭审理事实清楚、权利义务关系明确、争议不大的简单金钱给付民事案件，标的额为各省、自治区、直辖市上年度就业人员年平均工资百分之五十以下的，适用小额诉讼的程序审理，实行一审终审。',
    sourceUrl: NPC_FLK_URL,
    tags: ['小额诉讼', '起诉', '法院', '一审终审', '诉讼', '押金'],
  },
  {
    id: 'litigation-fee-art13-16',
    lawName: '《诉讼费用交纳办法》（国务院令第481号）',
    article: '第十三条 / 第十五条 / 第十六条',
    category: '举证与小额诉讼',
    effectiveDate: '2007-04-01 施行',
    sourceLabel: '国家法律法规数据库',
    summary: '押金争议不超过 1 万元的诉讼费每件 50 元；适用简易/小额程序或调解结案减半仅 25 元。',
    fullText:
      '财产案件根据诉讼请求的金额或者价额，不超过1万元的，每件交纳50元（第十三条）。以调解方式结案或者当事人申请撤诉的，减半交纳案件受理费（第十五条）。适用简易程序审理的案件减半交纳案件受理费（第十六条）。',
    sourceUrl: NPC_FLK_URL,
    tags: ['诉讼费', '50元', '25元', '小额诉讼', '起诉成本', '调解'],
  },
];

export const ALL_STATUTES: StatuteItem[] = STATUTE_DB;

export function retrieveHousingStatute(queryIntent: string): StatuteItem[] {
  const q = (queryIntent || '').toLowerCase();
  const scored = STATUTE_DB.map((item) => {
    let score = 0;
    for (const tag of item.tags) {
      if (q.includes(tag.toLowerCase())) score += 3;
    }
    if (q.includes(item.article)) score += 4;
    if (q.includes(item.lawName.toLowerCase())) score += 2;
    if (q.includes('押金') && item.id === 'decree-812-art10') score += 2;
    if ((q.includes('损耗') || q.includes('发黄') || q.includes('脏')) && item.id === 'civil-code-art710') {
      score += 3;
    }
    if ((q.includes('电费') || q.includes('水费') || q.includes('加价')) && item.id === 'electricity-law-art44') {
      score += 2;
    }
    return { item, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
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
        url: NPC_FLK_URL,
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
        url: NPC_FLK_URL,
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
        url: NPC_FLK_URL,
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
