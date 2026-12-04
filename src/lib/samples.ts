import { OcrLineBox } from './types';

export const SAMPLE_CONTRACT_TEXT = `房屋租赁合同（合同编号：HZ-2026-CH08419）
甲方（出租方）：杭州安居优品公寓管理有限公司
统一社会信用代码：91330105MA2K88416G
委托经办人：陈伟强  经办人手机：138****9021
乙方（承租方）：林小川  身份证号：3301061998****1234
房屋地址：杭州市拱墅区朝晖六区 14 幢 2 单元 402 室（民用住宅 56.8㎡）

第一条 租期与用途
租赁期限共计 12 个月，自 2026 年 12 月 10 日起至 2027 年 12 月 9 日止。

第二条 租金、押金及付款方式
月租金 3000 元，押二付三，押金 6000 元，首期租金 9000 元，合计 15000 元。

第三条 水电及物业费用
租赁期内电费统一按 1.5 元/度结算，水费按 8 元/吨结算，乙方不得异议。

第五条 提前退租与违约责任
乙方若提前退租，无论原因，已交押金一律不予退还，且须另付 200% 违约金。

第七条 房屋与家电维修责任
房屋内所有家电、管道及家具在租期内发生任何故障，均由乙方自行承担维修及更换费用，甲方概不负责。

第九条 退租补充约定（手写加注）
退租时乙方须支付 500 元深度保洁及墙面复原费，否则从押金直接扣除。`;

/**
 * 与 public/samples/sample-contract.jpg 实拍合同照片精确对齐的归一化 OCR 行级坐标（0..1000）
 */
export const SAMPLE_CONTRACT_OCR_LINES: OcrLineBox[] = [
  {
    lineId: 'L3',
    text: '租赁期内电费统一按 1.5 元/度结算，水费按 8 元/吨结算，乙方不得异议。',
    bbox: { x: 96, y: 405, w: 808, h: 56 },
  },
  {
    lineId: 'L5',
    text: '乙方若提前退租，无论原因，已交押金一律不予退还，且须另付 200% 违约金。',
    bbox: { x: 95, y: 500, w: 808, h: 56 },
  },
  {
    lineId: 'L7',
    text: '房屋内所有家电、管道及家具在租期内发生任何故障，均由乙方自行承担维修及更换费用，甲方概不负责。',
    bbox: { x: 93, y: 595, w: 808, h: 56 },
  },
  {
    lineId: 'L9',
    text: '退租时乙方须支付 500 元深度保洁及墙面复原费，否则从押金直接扣除。',
    bbox: { x: 91, y: 693, w: 810, h: 86 },
  },
];

export const SAMPLE_DISPUTE_CONTEXT =
  '我在杭州朝晖租了一年民宅，押金 3000 元。今天退租交房我已经打扫干净了，房东拿强光手电照墙说“墙面发黄、空调滤网积灰，还要算折旧”，硬要扣我 2200 元押金，还不肯出示发票和维修报价单！平时电费也一直按 1.5 元/度收我。';

export interface EvidenceSamplePreset {
  id: 'contract' | 'chat' | 'utility_bill' | 'evict_notice';
  shortLabel: string;
  title: string;
  city: string;
  imageUrl: string;
  prompt: string;
  contractText?: string;
  ocrLines?: OcrLineBox[];
  defaultMask: { x: number; y: number; w: number; h: number; label: string };
}

export const EVIDENCE_SAMPLES: EvidenceSamplePreset[] = [
  {
    id: 'contract',
    shortLabel: 'A4 租房合同',
    title: '杭州二房东“押二付三”纸质合同实拍',
    city: '杭州',
    imageUrl: '/samples/sample-contract.jpg',
    prompt:
      '刚看中杭州朝晖一套房，帮我审一下这份合同，查查甲方公司风险和水电加价，顺便整理支付宝电子回单证据清单，再带我练一轮怎么跟房东谈。',
    contractText: SAMPLE_CONTRACT_TEXT,
    ocrLines: SAMPLE_CONTRACT_OCR_LINES,
    defaultMask: { x: 0.1, y: 0.15, w: 0.805, h: 0.12, label: '已遮盖抬头隐私区（身份证 / 手机 / 门牌）' },
  },
  {
    id: 'chat',
    shortLabel: '微信扣款截图',
    title: '退租遇“提灯定损”强扣 ¥2,200 微信记录',
    city: '杭州',
    imageUrl: '/samples/sample-chat-deduction.jpg',
    prompt: SAMPLE_DISPUTE_CONTEXT,
    defaultMask: { x: 0.22, y: 0.065, w: 0.56, h: 0.055, label: '已遮盖房东微信备注与门牌' },
  },
  {
    id: 'utility_bill',
    shortLabel: '深圳水电收据',
    title: '深圳龙华大浪城中村手写水电收据实拍',
    city: '深圳',
    imageUrl: '/samples/sample-sz-utility-bill.jpg',
    prompt: '深圳城中村电费收 1.5 元/度、水费 9 元/吨，这是房东开的手写水电收据，这算违法吗？',
    defaultMask: { x: 0.4, y: 0.175, w: 0.29, h: 0.065, label: '已遮盖租户姓名手机号' },
  },
  {
    id: 'evict_notice',
    shortLabel: '门上搬离通知',
    title: '新买家贴门上的《限期搬离通知》实拍',
    city: '',
    imageUrl: '/samples/sample-evict-notice.jpg',
    prompt: '租期还剩 7 个月，房东把房子卖了，新买家在我家防盗门贴了《限期搬离通知》让我下周必须搬走，还说不搬就换锁停水电，这合法吗？',
    defaultMask: { x: 0.53, y: 0.72, w: 0.34, h: 0.065, label: '已遮盖手机号' },
  },
];
