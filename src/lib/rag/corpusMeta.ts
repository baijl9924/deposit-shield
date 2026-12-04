import { StatuteCategory } from '../types';

/**
 * 轻量级客户端安全元数据（严禁在客户端直接 import 572KB 全量法典 JSON，保证首屏 JS ~125kB）
 */
export const LAW_CORPUS_META = {
  totalLaws: 18,
  totalArticles: 511,
  totalPrecedents: 12,
  sourceAttribution: 'whthomas/china-laws（MIT · 同步自国家法律法规数据库 flk.npc.gov.cn）',
  categories: [
    '押金与损耗',
    '合同与霸王条款',
    '维修与居住安全',
    '二房东与资金监管',
    '水电加价罚则',
    '举证与小额诉讼',
    '地方住房租赁条例',
  ] as StatuteCategory[],
  localCities: ['全国', '北京', '上海', '深圳', '广州', '广东', '成都', '武汉', '郑州', '西安'],
} as const;
