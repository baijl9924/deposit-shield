/**
 * 押金盾 · 中国住房租赁全量法典自动切片入库脚本
 * 数据源：MIT 开源项目 whthomas/china-laws（原始文件同步自国家法律法规数据库 flk.npc.gov.cn）
 * 依据《中华人民共和国著作权法》第 5 条，法律、法规及司法解释属公有领域文本。
 *
 * 用法：node scripts/build-law-corpus.mjs <whthomas-china-laws-dir>
 */
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_SRC =
  process.argv[2] ||
  'C:\\Users\\baiji\\.gemini\\antigravity\\brain\\fcf06fec-5889-4b11-b011-512bfa241949\\scratch\\law_sources\\whthomas-china-laws';
const OUT_FILE = path.resolve(process.cwd(), 'src/data/housing-laws-corpus.json');

const DECREE_812_OFFICIAL_URL =
  'https://www.mee.gov.cn/zcwj/gwywj/202507/t20250722_1123995.shtml';

/** 中文数字转阿拉伯数字（支持第一条至第一千二百六十条） */
function cnToInt(cn) {
  if (/^\d+$/.test(cn)) return parseInt(cn, 10);
  const digits = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const units = { 十: 10, 百: 100, 千: 1000 };
  let total = 0;
  let num = 0;
  for (const ch of cn) {
    if (ch in digits) {
      num = digits[ch];
    } else if (ch in units) {
      const u = units[ch];
      total += (num === 0 && u === 10 ? 1 : num) * u;
      num = 0;
    }
  }
  return total + num;
}

function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) return { meta: {}, body: raw };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_]+):\s*"?(.*?)"?\s*$/);
    if (kv) meta[kv[1]] = kv[2];
  }
  return { meta, body: m[2] };
}

function cleanLine(line) {
  return line.replace(/\u3000/g, ' ').replace(/\s+/g, ' ').trim();
}

/** 按「第X条」精准切分法律条文（自动跳过目录并清洗页码噪声） */
function parseArticles(markdownBody) {
  const rawLines = markdownBody.split(/\r?\n/);
  const articles = [];
  let started = false;
  let currentChapter = '';
  let current = null;

  const chapterRe = /^第[一二三四五六七八九十百]+(编|分编|章|节)[\s　]+(.+)$/;
  const articleRe = /^(第[一二三四五六七八九十百千零〇0-9]+条(?:之[一二三四五六七八九十])?)[\s　]+(.*)$/;

  for (const rawLine of rawLines) {
    const line = cleanLine(rawLine);
    if (!line) continue;
    if (/^PAGE$/i.test(line) || /^\d{1,3}$/.test(line) || /^#/.test(line)) continue;

    const artMatch = line.match(articleRe);
    if (artMatch) {
      started = true;
      if (current) articles.push(current);
      const artLabel = artMatch[1];
      const baseCn = artLabel.replace(/^第/, '').replace(/条.*$/, '');
      current = {
        article: artLabel,
        articleNum: cnToInt(baseCn),
        chapter: currentChapter,
        paragraphs: artMatch[2] ? [artMatch[2]] : [],
      };
      continue;
    }

    const chapMatch = line.match(chapterRe);
    if (chapMatch) {
      // 只在正文出现后或非目录块更新章节名
      if (started || !/^目\s*录/.test(line)) {
        currentChapter = `${chapMatch[0]}`;
      }
      continue;
    }

    if (started && current) {
      // 跳过落款附注类行
      if (/^附[:：]/.test(line)) break;
      current.paragraphs.push(line);
    }
  }
  if (current) articles.push(current);

  return articles
    .map((a) => ({
      ...a,
      fullText: a.paragraphs.join('\n').trim(),
    }))
    .filter((a) => a.fullText.length >= 12);
}

function inferCategory(lawTitle, fullText, isLocal) {
  if (/(转供电|政府定价|政府指导价|加收其他费用|价格违法|电费中加收|代收费人|水电燃气价格)/.test(fullText) || /(电力法|价格法|用水电燃气价格)/.test(lawTitle)) {
    return '水电加价罚则';
  }
  if (/(押金|正常损耗|自然损耗|损耗|腾退|断水|断电|换锁|迫使|解除)/.test(fullText)) {
    return '押金与损耗';
  }
  if (/(资金监管|转租|住房租赁企业|经纪机构|开业|备案|长收短付|收付|二房东|次承租)/.test(fullText)) {
    return '二房东与资金监管';
  }
  if (/(维修|甲醛|安全|健康|消防|非居住空间|厨房|阳台|地下室|隔断|人均|装饰装修|侵入住宅|威胁|恐吓)/.test(fullText)) {
    return '维修与居住安全';
  }
  if (/(小额诉讼|诉讼费|举证|提供证据|人民法院|支付令|调解|仲裁)/.test(fullText)) {
    return '举证与小额诉讼';
  }
  if (/(格式条款|违约金|合同无效|合同解除|买卖不破租赁|优先承租|优先购买|定金|预付|霸王)/.test(fullText)) {
    return '合同与霸王条款';
  }
  return isLocal ? '地方住房租赁条例' : '合同与霸王条款';
}

function buildSummary(fullText) {
  const flat = fullText.replace(/\n+/g, ' ').trim();
  const firstSentence = flat.split(/(?<=[。；])/)[0] || flat;
  if (firstSentence.length <= 78) return firstSentence;
  return `${firstSentence.slice(0, 76)}…`;
}

function extractAutoTags(lawTitle, cityScope, fullText) {
  const keywords = [
    '押金', '退租', '损耗', '维修', '转租', '二房东', '资金监管', '备案', '甲醛',
    '隔断', '非居住空间', '擅自进入', '断水', '断电', '换锁', '暴力', '威胁',
    '格式条款', '霸王条款', '违约金', '合同无效', '违章建筑', '装饰装修', '附合',
    '买卖不破租赁', '所有权变动', '优先承租', '优先购买', '电费', '水费', '燃气',
    '加价', '政府定价', '罚款', '举证', '证据', '小额诉讼', '诉讼费', '调解',
    '支付令', '定金', '预付', '物业', '隐私', '非法侵入住宅', '群租', '人均',
    '租金', '经纪', '中介', '发票', '收据', '安全', '健康', '消防',
  ];
  const tags = new Set();
  if (cityScope && cityScope !== '全国') tags.add(cityScope);
  for (const kw of keywords) {
    if (fullText.includes(kw) || lawTitle.includes(kw)) tags.add(kw);
  }
  if (fullText.includes('自然损耗') || fullText.includes('受到损耗')) {
    tags.add('自然损耗');
    tags.add('提灯定损');
  }
  if (fullText.includes('所有权变动') && fullText.includes('不影响租赁合同')) {
    tags.add('买卖不破租赁');
    tags.add('卖房');
  }
  if (fullText.includes('危及承租人的安全或者健康')) {
    tags.add('甲醛');
    tags.add('串串房');
  }
  return Array.from(tags).slice(0, 10);
}

/** 精选 19 部权威租房与民事维权法规配置 */
const SOURCES = [
  {
    file: 'markdown/行政法规/住房租赁条例.md',
    slug: 'decree-812',
    displayName: '《住房租赁条例》（国务院令第812号）',
    shortName: '住房租赁条例(812号令)',
    cityScope: '全国',
    level: '行政法规',
    sourceLabel: '国务院令第812号全文',
    sourceUrlOverride: DECREE_812_OFFICIAL_URL,
    filter: () => true, // 全文 50 条全量收录
  },
  {
    file: 'markdown/法律/中华人民共和国民法典.md',
    slug: 'civil-code',
    displayName: '《中华人民共和国民法典》',
    shortName: '民法典',
    cityScope: '全国',
    level: '法律',
    sourceLabel: '国家法律法规数据库',
    // 精准收录与租房/格式条款/解约/违约/租赁专章/物业/隐私强相关条款
    filter: (a) =>
      (a.articleNum >= 496 && a.articleNum <= 509) || // 格式条款、合同效力与履行
      (a.articleNum >= 562 && a.articleNum <= 594) || // 合同解除、违约金、定金
      (a.articleNum >= 703 && a.articleNum <= 734) || // 第十四章 租赁合同（全章 32 条）
      (a.articleNum >= 937 && a.articleNum <= 950) || // 物业服务合同
      (a.articleNum >= 1032 && a.articleNum <= 1034) || // 隐私权与住宅安宁
      a.articleNum === 1165 ||
      a.articleNum === 1184,
  },
  {
    file: 'markdown/司法解释/最高人民法院关于审理城镇房屋租赁合同纠纷案件具体应用法律若干问题的解释（2020）.md',
    slug: 'spc-housing-lease',
    displayName: '《最高法审理城镇房屋租赁合同纠纷司法解释》',
    shortName: '城镇房屋租赁司法解释',
    cityScope: '全国',
    level: '司法解释',
    sourceLabel: '最高法司法解释',
    filter: () => true, // 全文全量收录
  },
  {
    file: 'markdown/法律/中华人民共和国电力法.md',
    slug: 'electricity-law',
    displayName: '《中华人民共和国电力法》',
    shortName: '电力法',
    cityScope: '全国',
    level: '法律',
    sourceLabel: '国家法律法规数据库',
    filter: (a) => [33, 43, 44, 65, 66].includes(a.articleNum),
  },
  {
    file: 'markdown/法律/中华人民共和国价格法.md',
    slug: 'price-law',
    displayName: '《中华人民共和国价格法》',
    shortName: '价格法',
    cityScope: '全国',
    level: '法律',
    sourceLabel: '国家法律法规数据库',
    filter: (a) => [12, 13, 14, 39, 40, 41, 42].includes(a.articleNum),
  },
  {
    file: 'markdown/法律/中华人民共和国民事诉讼法（2023）.md',
    slug: 'civil-proc',
    displayName: '《中华人民共和国民事诉讼法》（2023修正）',
    shortName: '民事诉讼法',
    cityScope: '全国',
    level: '法律',
    sourceLabel: '国家法律法规数据库',
    filter: (a) =>
      (a.articleNum >= 66 && a.articleNum <= 71) || // 举证责任与证据
      (a.articleNum >= 160 && a.articleNum <= 169) || // 简易与小额诉讼程序
      (a.articleNum >= 225 && a.articleNum <= 228), // 督促程序支付令
  },
  {
    file: 'markdown/行政法规/诉讼费用交纳办法.md',
    slug: 'litigation-fee',
    displayName: '《诉讼费用交纳办法》（国务院令第481号）',
    shortName: '诉讼费用交纳办法',
    cityScope: '全国',
    level: '行政法规',
    sourceLabel: '国家法律法规数据库',
    filter: (a) => [13, 14, 15, 16, 17, 29].includes(a.articleNum),
  },
  {
    file: 'markdown/法律/中华人民共和国治安管理处罚法（2025）.md',
    slug: 'public-security-2025',
    displayName: '《中华人民共和国治安管理处罚法》（2025修订）',
    shortName: '治安管理处罚法(2025)',
    cityScope: '全国',
    level: '法律',
    sourceLabel: '国家法律法规数据库',
    filter: (a) =>
      /(非法侵入他人住宅|非法限制他人人身自由|恐吓|威胁|故意损毁公私财物|偷窥|偷拍|窃听|寻衅滋事|敲诈勒索)/.test(
        a.fullText
      ),
  },
  {
    file: 'markdown/行政法规/中华人民共和国消费者权益保护法实施条例.md',
    slug: 'consumer-reg-2024',
    displayName: '《消费者权益保护法实施条例》（2024）',
    shortName: '消保法实施条例',
    cityScope: '全国',
    level: '行政法规',
    sourceLabel: '国家法律法规数据库',
    filter: (a) => [17, 21, 22, 23, 50].includes(a.articleNum),
  },
  // ========== 地方核心城市住房租赁 / 水电加价法规（与城市选择器自动联动） ==========
  {
    file: 'markdown/地方性法规/北京市/北京市住房租赁条例.md',
    slug: 'bj-housing',
    displayName: '《北京市住房租赁条例》',
    shortName: '北京住房租赁条例',
    cityScope: '北京',
    level: '地方性法规',
    sourceLabel: '北京市人大地方性法规',
    filter: (a) => a.articleNum >= 12 && a.articleNum <= 70,
  },
  {
    file: 'markdown/地方性法规/上海市/上海市住房租赁条例（2025）.md',
    slug: 'sh-housing-2025',
    displayName: '《上海市住房租赁条例》（2025修正）',
    shortName: '上海住房租赁条例(2025)',
    cityScope: '上海',
    level: '地方性法规',
    sourceLabel: '上海市人大地方性法规',
    filter: (a) => a.articleNum >= 11 && a.articleNum <= 62,
  },
  {
    file: 'markdown/地方性法规/广东省/深圳经济特区居民生活用水电燃气价格管理若干规定.md',
    slug: 'sz-utility',
    displayName: '《深圳经济特区居民生活用水电燃气价格管理若干规定》',
    shortName: '深圳水电燃气加价规定',
    cityScope: '深圳',
    level: '地方性法规',
    sourceLabel: '深圳市人大特区法规',
    filter: () => true, // 全文收录（含最高罚 20 万条文！）
  },
  {
    file: 'markdown/地方性法规/广东省/广州市房屋租赁管理规定.md',
    slug: 'gz-housing',
    displayName: '《广州市房屋租赁管理规定》',
    shortName: '广州房屋租赁规定',
    cityScope: '广州',
    level: '地方性法规',
    sourceLabel: '广州市人大地方性法规',
    filter: (a) => a.articleNum >= 6 && a.articleNum <= 38,
  },
  {
    file: 'markdown/地方性法规/广东省/广东省城镇房屋租赁条例.md',
    slug: 'gd-housing',
    displayName: '《广东省城镇房屋租赁条例》',
    shortName: '广东城镇房屋租赁条例',
    cityScope: '广东',
    level: '地方性法规',
    sourceLabel: '广东省人大地方性法规',
    filter: (a) => a.articleNum >= 6 && a.articleNum <= 28,
  },
  {
    file: 'markdown/地方性法规/四川省/成都市住房租赁条例.md',
    slug: 'cd-housing',
    displayName: '《成都市住房租赁条例》',
    shortName: '成都住房租赁条例',
    cityScope: '成都',
    level: '地方性法规',
    sourceLabel: '成都市人大地方性法规',
    filter: (a) => a.articleNum >= 10 && a.articleNum <= 52,
  },
  {
    file: 'markdown/地方性法规/湖北省/武汉市住房租赁条例.md',
    slug: 'wh-housing',
    displayName: '《武汉市住房租赁条例》',
    shortName: '武汉住房租赁条例',
    cityScope: '武汉',
    level: '地方性法规',
    sourceLabel: '武汉市人大地方性法规',
    filter: (a) => a.articleNum >= 10 && a.articleNum <= 54,
  },
  {
    file: 'markdown/地方性法规/河南省/郑州市住房租赁管理条例（2026）.md',
    slug: 'zz-housing-2026',
    displayName: '《郑州市住房租赁管理条例》（2026）',
    shortName: '郑州住房租赁条例(2026)',
    cityScope: '郑州',
    level: '地方性法规',
    sourceLabel: '郑州市人大地方性法规',
    filter: (a) => a.articleNum >= 9 && a.articleNum <= 46,
  },
  {
    file: 'markdown/地方性法规/陕西省/西安市城市房屋租赁条例.md',
    slug: 'xa-housing',
    displayName: '《西安市城市房屋租赁条例》',
    shortName: '西安城市房屋租赁条例',
    cityScope: '西安',
    level: '地方性法规',
    sourceLabel: '西安市人大地方性法规',
    filter: (a) => a.articleNum >= 7 && a.articleNum <= 36,
  },
];

const corpus = [];
const lawSummary = [];

function buildFlkDetailUrl(meta, fallbackUrl) {
  const title = (meta.title || '').trim();
  const rawId = (meta.id || '').trim();
  if (!title || !rawId) return fallbackUrl;
  try {
    const unquoted = decodeURIComponent(rawId);
    const hexId = /^[0-9a-fA-F]{32}$/.test(unquoted)
      ? unquoted
      : Buffer.from(unquoted, 'base64').toString('utf8').trim();
    if (/^[0-9a-fA-F]{32}$/.test(hexId)) {
      return `https://flk.npc.gov.cn/detail?title=${encodeURIComponent(title)}&id=${hexId}`;
    }
  } catch {
    // fallback if non-standard id
  }
  return fallbackUrl;
}

for (const src of SOURCES) {
  const fullPath = path.join(DEFAULT_SRC, src.file);
  if (!fs.existsSync(fullPath)) {
    console.error(`MISSING FILE: ${fullPath}`);
    process.exit(1);
  }
  const raw = fs.readFileSync(fullPath, 'utf8');
  const { meta, body } = parseFrontmatter(raw);
  const parsed = parseArticles(body);
  const selected = parsed.filter(src.filter);

  const effectiveDate = meta.effective_date
    ? `${meta.effective_date.slice(0, 10)} 施行`
    : meta.publish
    ? `${meta.publish.slice(0, 10)} 公布`
    : '现行有效';

  const flkUrl = buildFlkDetailUrl(meta, src.sourceUrlOverride || 'https://flk.npc.gov.cn/');
  const sourceUrl = flkUrl;
  const detailUrl = flkUrl;
  const isLocal = src.cityScope !== '全国';

  for (const art of selected) {
    const id = `${src.slug}-art${art.articleNum}${art.article.includes('之') ? `-${art.article.split('之')[1]}` : ''}`;
    corpus.push({
      id,
      lawId: src.slug,
      lawName: src.displayName,
      shortName: src.shortName,
      article: art.article,
      articleNum: art.articleNum,
      chapter: art.chapter || '',
      category: inferCategory(src.displayName, art.fullText, isLocal),
      cityScope: src.cityScope,
      level: src.level,
      effectiveDate,
      sourceLabel: src.sourceLabel,
      sourceUrl,
      detailUrl,
      summary: buildSummary(art.fullText),
      fullText: art.fullText,
      tags: extractAutoTags(src.displayName, src.cityScope, art.fullText),
    });
  }

  lawSummary.push({
    lawId: src.slug,
    lawName: src.displayName,
    shortName: src.shortName,
    cityScope: src.cityScope,
    level: src.level,
    effectiveDate,
    count: selected.length,
    totalInSource: parsed.length,
    sourceUrl,
  });
}

// 去重 ID（极少数同编号之条款保护）
const seen = new Set();
const deduped = [];
for (const item of corpus) {
  let uid = item.id;
  let k = 2;
  while (seen.has(uid)) {
    uid = `${item.id}_${k}`;
    k += 1;
  }
  seen.add(uid);
  deduped.push({ ...item, id: uid });
}

const payload = {
  generatedAt: new Date().toISOString().slice(0, 10),
  sourceRepo: 'whthomas/china-laws (MIT, synced from flk.npc.gov.cn)',
  totalLaws: lawSummary.length,
  totalArticles: deduped.length,
  laws: lawSummary,
  articles: deduped,
};

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
fs.writeFileSync(OUT_FILE, JSON.stringify(payload), 'utf8');

console.log(`\n✅ 已构建真实中国住房租赁全量法典语料库：${OUT_FILE}`);
console.log(`   法规总数：${payload.totalLaws} 部 | 条文总数：${payload.totalArticles} 条 | 文件大小：${Math.round(fs.statSync(OUT_FILE).size / 1024)} KB\n`);
for (const l of lawSummary) {
  console.log(`   - [${l.cityScope}] ${l.lawName}：收录 ${l.count} 条（原文共 ${l.totalInSource} 条，${l.effectiveDate}）`);
}
