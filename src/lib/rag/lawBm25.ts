import corpusJson from '@/data/housing-laws-corpus.json';
import { StatuteCategory, StatuteItem } from '../types';

export interface LawMetaSummary {
  lawId: string;
  lawName: string;
  shortName: string;
  cityScope: string;
  level: string;
  effectiveDate: string;
  count: number;
  totalInSource: number;
  sourceUrl: string;
}

interface RawCorpusFile {
  generatedAt: string;
  sourceRepo: string;
  totalLaws: number;
  totalArticles: number;
  laws: LawMetaSummary[];
  articles: StatuteItem[];
}

const CORPUS = corpusJson as RawCorpusFile;

/** 中文租房法律核心复合词表（精准捕获专业法律短语，避免单纯 2-gram 稀释） */
const LEGAL_COMPOUND_TERMS = [
  '住房租赁条例', '民法典', '司法解释', '电力法', '价格法', '民事诉讼法', '治安管理处罚法',
  '自然损耗', '正常损耗', '受到损耗', '不承担赔偿责任', '提灯定损', '扣减押金', '退还押金',
  '返还时间', '三个工作日', '押金托管', '押金', '租金监管', '资金监管', '专用账户', '长收短付',
  '押二付三', '住房租赁企业', '开业信息', '转租', '次承租人', '二房东', '擅自转租',
  '霸王条款', '格式条款', '无效', '违约金', '过分高于', '适当减少', '定金', '提前解除',
  '解除合同', '买卖不破租赁', '所有权变动', '不影响租赁合同', '优先承租', '优先购买',
  '装饰装修', '形成附合', '未形成附合', '拆除', '残值损失', '扩建', '恢复原状',
  '违章建筑', '建设工程规划许可证', '临时建筑', '一房数租', '合法占有',
  '维修义务', '自行维修', '减少租金', '延长租期', '老旧家电',
  '甲醛', '室内空气', '室内装饰装修', '强制性标准', '危及', '人身安全', '健康', '随时解除',
  '隔断', '群租', '非居住空间', '厨房', '卫生间', '阳台', '地下室', '地下储藏室', '车库', '人均',
  '擅自进入', '非法侵入', '侵入他人住宅', '隐私', '安宁',
  '断水', '断电', '换锁', '暴力', '威胁', '恐吓', '迫使', '腾退', '合理时间', '寻衅滋事',
  '电费', '水费', '燃气', '转供电', '代收费人', '政府定价', '政府指导价', '加收其他费用',
  '五倍以下', '二十万元', '价格违法', '发票', '收据',
  '合同备案', '登记备案', '不收取任何费用', '实名',
  '举证', '提供证据', '小额诉讼', '一审终审', '简易程序', '诉讼费', '减半交纳', '50元', '支付令', '调解',
  '物业服务', '保洁', '清洁', '预付',
];

/** 口语表达 → 正式法典术语扩展表（让大白话精准召回专业法条） */
const COLLOQUIAL_EXPANSIONS: Array<{ pattern: RegExp; expand: string[] }> = [
  { pattern: /提灯定损|发黄|积灰|划痕|脏|旧|磨损|老化|折旧/, expand: ['自然损耗', '正常损耗', '受到损耗', '不承担赔偿责任', '押金', '扣减押金'] },
  { pattern: /不退押金|扣押金|克扣|拖着不退|压着押金/, expand: ['押金', '扣减押金', '返还时间', '三个工作日', '退还押金', '举证'] },
  { pattern: /二房东|托管|中介|公寓|暴雷|跑路|押二付三|年付|长收短付/, expand: ['资金监管', '押金托管', '专用账户', '住房租赁企业', '开业信息', '转租', '次承租人'] },
  { pattern: /卖房|过户|新房东|新买家|赶我走/, expand: ['所有权变动', '不影响租赁合同', '买卖不破租赁', '优先购买', '继续履行'] },
  { pattern: /装修|装空调|装家具|改造|添置|拆走|拆不走/, expand: ['装饰装修', '形成附合', '未形成附合', '拆除', '残值损失', '恢复原状'] },
  { pattern: /违建|顶楼加盖|小产权|没房产证|隔断房|阳台改|厨房改|地下室|群租/, expand: ['建设工程规划许可证', '临时建筑', '合同无效', '非居住空间', '隔断', '厨房', '阳台', '地下储藏室'] },
  { pattern: /甲醛|串串房|异味|头晕|空气质量|装修污染/, expand: ['室内装饰装修', '强制性标准', '危及', '健康', '随时解除', '室内空气'] },
  { pattern: /擅自进门|拿钥匙开门|私自进屋|看房|偷拍|隐私/, expand: ['擅自进入', '非法侵入', '侵入他人住宅', '隐私', '偷拍'] },
  { pattern: /断水|断电|换锁|停水|停电|砸门|威胁|赶人|暴力|报警/, expand: ['暴力', '威胁', '迫使', '腾退', '合理时间', '非法侵入', '恐吓', '故意损毁'] },
  { pattern: /电费|水费|1\.\d元|加价|商水商电|城中村|水电刺客|差价/, expand: ['电费', '水费', '燃气', '政府定价', '加收其他费用', '代收费人', '五倍以下', '二十万元'] },
  { pattern: /家电坏|热水器|洗衣机|空调坏|漏水|不修|拖着不修|维修/, expand: ['维修义务', '自行维修', '减少租金', '延长租期'] },
  { pattern: /提前退租|违约金|没收押金|转租费|霸王条款|概不负责|保洁费/, expand: ['格式条款', '无效', '违约金', '过分高于', '适当减少', '转租'] },
  { pattern: /备案|居住证|公积金|抵税|实名/, expand: ['合同备案', '登记备案', '不收取任何费用', '实名'] },
  { pattern: /起诉|法院|打官司|诉讼费|小额诉讼|怎么告|多少钱|没发票|举证/, expand: ['小额诉讼', '一审终审', '诉讼费', '减半交纳', '提供证据', '举证', '支付令'] },
  { pattern: /续租|涨租|到期|优先/, expand: ['优先承租', '不定期租赁', '租赁期限届满'] },
  { pattern: /一房二租|一房多租|重复出租/, expand: ['一房数租', '合法占有', '登记备案'] },
];

const STOP_CHARS = new Set([
  '的', '了', '在', '是', '我', '你', '他', '她', '它', '们', '这', '那', '有', '和', '与',
  '或', '及', '等', '对', '把', '被', '给', '让', '要', '就', '都', '也', '还', '很', '吗',
  '呢', '吧', '啊', '呀', '么', '怎', '啥', '说', '问', '帮', '请', '下', '个', '一',
]);

const CITY_REGION_MAP: Record<string, string[]> = {
  深圳: ['深圳', '广东'],
  广州: ['广州', '广东'],
  东莞: ['广东'],
  佛山: ['广东'],
  北京: ['北京'],
  上海: ['上海'],
  成都: ['成都'],
  武汉: ['武汉'],
  郑州: ['郑州'],
  西安: ['西安'],
};

function normalizeArticleRefs(text: string): string[] {
  const out: string[] = [];
  const arabicRe = /第?\s*(\d{1,4})\s*条/g;
  let m: RegExpExecArray | null;
  while ((m = arabicRe.exec(text)) !== null) {
    out.push(`art_${m[1]}`);
  }
  return out;
}

function tokenizeChineseLegal(text: string): string[] {
  const clean = (text || '').toLowerCase();
  const tokens: string[] = [];

  // 1. 法条号归一化
  tokens.push(...normalizeArticleRefs(clean));

  // 2. 命中领域复合词（加双份权重体现语义专指性）
  for (const term of LEGAL_COMPOUND_TERMS) {
    if (clean.includes(term)) {
      tokens.push(term, term);
    }
  }

  // 3. 中文 2-gram 切分（覆盖所有未登录词与长尾法律短语）
  const cnRuns = clean.match(/[\u4e00-\u9fa5]{2,}/g) || [];
  for (const run of cnRuns) {
    for (let i = 0; i < run.length - 1; i += 1) {
      const bi = run.slice(i, i + 2);
      if (!STOP_CHARS.has(bi[0]) || !STOP_CHARS.has(bi[1])) {
        tokens.push(bi);
      }
    }
  }

  // 4. 关键数字/英文词（如 812, 12345, 710）
  const alnum = clean.match(/[a-z0-9]{2,8}/g) || [];
  for (const w of alnum) tokens.push(w);

  return tokens;
}

interface IndexedDoc {
  item: StatuteItem;
  tf: Map<string, number>;
  length: number;
}

interface Bm25Index {
  docs: IndexedDoc[];
  idf: Map<string, number>;
  avgDocLen: number;
}

let cachedIndex: Bm25Index | null = null;

function getIndex(): Bm25Index {
  if (cachedIndex) return cachedIndex;

  const docs: IndexedDoc[] = [];
  const df = new Map<string, number>();
  let totalLen = 0;

  for (const item of CORPUS.articles) {
    const weightedText = [
      item.lawName,
      item.article,
      item.articleNum ? `第${item.articleNum}条` : '',
      item.chapter || '',
      (item.tags || []).join(' '),
      item.fullText,
    ].join(' ');

    const tokens = tokenizeChineseLegal(weightedText);
    const tf = new Map<string, number>();
    for (const t of tokens) {
      tf.set(t, (tf.get(t) || 0) + 1);
    }
    tf.forEach((_, term) => {
      df.set(term, (df.get(term) || 0) + 1);
    });
    totalLen += tokens.length;
    docs.push({ item, tf, length: tokens.length });
  }

  const N = docs.length || 1;
  const idf = new Map<string, number>();
  df.forEach((freq, term) => {
    idf.set(term, Math.log(1 + (N - freq + 0.5) / (freq + 0.5)));
  });

  cachedIndex = {
    docs,
    idf,
    avgDocLen: totalLen / N,
  };
  return cachedIndex;
}

export interface SearchLawsOptions {
  city?: string;
  category?: StatuteCategory | '全部';
  lawId?: string;
  cityScope?: string;
  topK?: number;
}

/**
 * 本地中文 BM25 + 同义词扩展 + 城市地方条例联动加权检索引擎（511 条真实法典毫秒级召回）
 */
export function searchHousingLawsBM25(query: string, opts?: SearchLawsOptions): StatuteItem[] {
  const index = getIndex();
  const topK = opts?.topK ?? 6;
  const rawQuery = (query || '').trim();

  // 从 query 本身也自动识别城市（例如用户直接问“北京押金超过一个月合法吗”）
  let effectiveCity = (opts?.city || '').trim();
  if (!effectiveCity) {
    for (const c of Object.keys(CITY_REGION_MAP)) {
      if (rawQuery.includes(c)) {
        effectiveCity = c;
        break;
      }
    }
  }
  const preferredRegions = effectiveCity ? CITY_REGION_MAP[effectiveCity] || [effectiveCity] : [];

  // 查询词扩展（口语 → 正式法条词）
  const expandedTerms: string[] = [];
  for (const rule of COLLOQUIAL_EXPANSIONS) {
    if (rule.pattern.test(rawQuery)) {
      expandedTerms.push(...rule.expand);
    }
  }

  const queryTokens = tokenizeChineseLegal(`${rawQuery} ${expandedTerms.join(' ')}`);
  const uniqueQueryTerms = Array.from(new Set(queryTokens));

  const k1 = 1.5;
  const b = 0.75;
  const scored: Array<{ item: StatuteItem; score: number; matchedTerms: string[] }> = [];

  for (const doc of index.docs) {
    const it = doc.item;
    if (opts?.category && opts.category !== '全部' && it.category !== opts.category) continue;
    if (opts?.lawId && it.lawId !== opts.lawId) continue;
    if (opts?.cityScope && opts.cityScope !== '全部' && it.cityScope !== opts.cityScope) continue;

    if (!rawQuery) {
      scored.push({ item: it, score: 1, matchedTerms: [] });
      continue;
    }

    let score = 0;
    const matched = new Set<string>();

    for (const term of uniqueQueryTerms) {
      const f = doc.tf.get(term);
      if (!f) continue;
      const termIdf = index.idf.get(term) || 0.5;
      const denom = f + k1 * (1 - b + (b * doc.length) / index.avgDocLen);
      score += termIdf * ((f * (k1 + 1)) / denom);

      if (LEGAL_COMPOUND_TERMS.includes(term)) {
        matched.add(term);
      } else if (term.startsWith('art_')) {
        matched.add(`第${term.slice(4)}条`);
      }
    }

    if (score <= 0) continue;

    // 国家权威核心法与地方城市联动加权
    const scope = it.cityScope || '全国';
    if (scope === '全国') {
      if (
        it.lawId === 'decree-812' ||
        it.lawId === 'civil-code' ||
        it.lawId === 'spc-housing-lease' ||
        it.lawId === 'electricity-law' ||
        it.lawId === 'price-law'
      ) {
        score *= 1.24;
      }
    } else if (preferredRegions.includes(scope)) {
      // 用户就在该城市（如深圳问水电、北京问押金、上海问群租），优先召回当地最新地方性法规！
      score *= 1.52;
    } else if (!opts?.cityScope && !opts?.lawId) {
      // 跨城非目标地方法规适度降权，避免杭州用户优先看到西安条例
      score *= 0.52;
    }

    // 精准法条号直达加权
    if (it.articleNum && uniqueQueryTerms.includes(`art_${it.articleNum}`)) {
      score *= 2.2;
    }

    scored.push({
      item: it,
      score: Number(score.toFixed(2)),
      matchedTerms: Array.from(matched).slice(0, 5),
    });
  }

  scored.sort((a, b2) => b2.score - a.score);

  // 多部法典平衡多样性（未限定单部法规时，每部法规在 TopK 内最多占 3 条，确保国家法 + 司法解释 + 地方法协同覆盖）
  if (!opts?.lawId && rawQuery) {
    const perLaw = new Map<string, number>();
    const diverse: StatuteItem[] = [];
    for (const entry of scored) {
      const lid = entry.item.lawId || 'other';
      const cnt = perLaw.get(lid) || 0;
      if (cnt >= 3 && topK <= 8) continue;
      perLaw.set(lid, cnt + 1);
      diverse.push({
        ...entry.item,
        bm25Score: entry.score,
        matchedTerms: entry.matchedTerms,
      });
      if (diverse.length >= topK) break;
    }
    return diverse;
  }

  return scored.slice(0, topK).map((entry) => ({
    ...entry.item,
    bm25Score: entry.score,
    matchedTerms: entry.matchedTerms,
  }));
}

export function getCorpusMetadata() {
  return {
    generatedAt: CORPUS.generatedAt,
    sourceRepo: CORPUS.sourceRepo,
    totalLaws: CORPUS.totalLaws,
    totalArticles: CORPUS.totalArticles,
    laws: CORPUS.laws,
  };
}

export function getArticlesByLawId(lawId: string): StatuteItem[] {
  return CORPUS.articles.filter((a) => a.lawId === lawId);
}

export function getAllCorpusArticles(): StatuteItem[] {
  return CORPUS.articles;
}

export function getStatuteById(id: string): StatuteItem | undefined {
  return CORPUS.articles.find((a) => a.id === id);
}
