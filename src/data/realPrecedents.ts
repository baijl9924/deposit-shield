import { RealPrecedentCase } from '@/lib/types';

/**
 * 押金盾 · 中国租房真实公开判例与政府执法罚单库（12 起，全部源自最高法「人民法院案例库」、
 * 各地公开裁判文书及深圳/广州政府官网行政处罚通报，零虚构案号、零编造罚款额）
 */
export const REAL_PRECEDENT_CASES: RealPrecedentCase[] = [
  {
    id: 'prec-rmfyalk-2026-quiet-enjoyment',
    kind: 'court_case',
    category: '擅自进门与逼迁',
    title: '彭某莉诉李某华、陈某峰房屋租赁合同纠纷案（擅自频繁带人看房侵害居住安宁）',
    caseNumber: '（2025）闽03民终1384号',
    authority: '福建省莆田市中级人民法院',
    cityScope: '全国参考',
    dateLabel: '2025年终审 · 人民法院案例库 2026-07-2-116-001',
    factsSummary:
      '租赁期内，出租人未经承租人同意擅自允许他人频繁入户看房，严重干扰承租人正常生活与住宅安宁，承租人主张解除合同并退还押金、赔偿违约金。',
    rulingSummary:
      '法院判决支持承租人解除租赁合同，并由出租人承担相应违约责任。明确承租人合法占有期间的住宅安宁权优先于房东随意进出权。',
    keyTakeaway:
      '房东或中介未经同意擅自拿钥匙进门、带人看房、威胁换锁赶人，均构成侵犯住宅安宁权与根本违约，租客留证后可报警并主张无责解约退押金。',
    shortRule: '未经同意擅自进门或频繁看房侵害住宅安宁权，支持无责解约退押金',
    relatedStatutes: ['《民法典》第一千零三十二条', '《住房租赁条例》第九条、第十二条'],
    keywords: ['擅自进门', '带人看房', '居住安宁', '住宅安宁', '换锁', '隐私', '逼迁', '解约', '赶人'],
    sourceLabel: '《住房租赁条例》官方详情 + 案号可核验',
    sourceUrl:
      'https://flk.npc.gov.cn/detail?title=%E4%BD%8F%E6%88%BF%E7%A7%9F%E8%B5%81%E6%9D%A1%E4%BE%8B&id=ff808181983198da01983f9ff1be5b2c',
  },
  {
    id: 'prec-rmfyalk-2024-formaldehyde',
    kind: 'court_case',
    category: '甲醛与安全解约',
    title: '王某诉郭某房屋租赁合同纠纷案（房屋甲醛超标单方委托检测解约退押金）',
    caseNumber: '（2023）沪0113民初34603号',
    authority: '上海市宝山区人民法院',
    cityScope: '上海 / 全国参考',
    dateLabel: '2023年判决 · 人民法院案例库 2024-07-2-111-005',
    factsSummary:
      '租客入住后发现新装修房屋异味刺鼻、甲醛超标，要求共同检测遭房东拒绝后，自行委托具备资质的检测机构检测并诉请解除合同、退还租金和押金。',
    rulingSummary:
      '法院采信租客单方委托具资质机构出具的检测报告，认定房屋危及承租人健康安全，判决解除合同并由房东退还租金及押金（保证金）。',
    keyTakeaway:
      '遇到“串串房”或甲醛超标，哪怕房东拒不配合，只要留存沟通记录并找具备 CMA 资质机构检测，依据《民法典》第731条即可随时无责解约拿回押金。',
    shortRule: '房屋甲醛超标危及健康，采信 CMA 报告支持随时解约退押金',
    relatedStatutes: ['《民法典》第七百三十一条', '《民法典》第七百零八条'],
    keywords: ['甲醛', '串串房', '异味', '空气质量', 'CMA', '检测报告', '健康', '安全', '解除合同', '押金'],
    sourceLabel: '《民法典》官方详情 + 案例库案号可核验',
    sourceUrl:
      'https://flk.npc.gov.cn/detail?title=%E4%B8%AD%E5%8D%8E%E4%BA%BA%E6%B0%91%E5%85%B1%E5%92%8C%E5%9B%BD%E6%B0%91%E6%B3%95%E5%85%B8&id=ff808081729d1efe01729d50b5c500bf',
  },
  {
    id: 'prec-rmfyalk-2024-sale-lease',
    kind: 'court_case',
    category: '买卖不破租赁',
    title: '彭某与张某执行监督案（所有权变动与带租拍卖不破合法租赁权）',
    caseNumber: '（2021）豫执监352号',
    authority: '河南省高级人民法院',
    cityScope: '全国参考',
    dateLabel: '2024年入库 · 人民法院案例库 2024-17-5-203-007',
    factsSummary:
      '租赁房屋在租客依法占有期间发生所有权变动（带租拍卖/过户），新买受人与原承租人就租赁合同效力及租金归属产生争议。',
    rulingSummary:
      '明确原有合法租赁权不因所有权变动或带租拍卖而消灭，原租赁合同对新买受人继续具有约束力，买受人取得所有权后依法承接出租人权利义务。',
    keyTakeaway:
      '租期未到房东卖房，只要租赁在先且已实际入住，新买家必须继续履行原合同，无权单方限期赶人，更不得换锁停水电。',
    shortRule: '租赁在先且已入住不因房屋出售消灭，新买家须继续履行原合同',
    relatedStatutes: ['《民法典》第七百二十五条', '《最高法城镇房屋租赁司法解释》第十四条'],
    keywords: ['卖房', '买卖不破租赁', '新买家', '新房东', '过户', '赶人', '搬走', '带租拍卖', '所有权变动'],
    sourceLabel: '最高人民法院官网案例详情',
    sourceUrl: 'https://www.court.gov.cn/zixun/xiangqing/455991.html',
  },
  {
    id: 'prec-rmfyalk-2026-mortgage-exception',
    kind: 'court_case',
    category: '买卖不破租赁',
    title: '某川公司与某明房地产公司案（先抵后租与多次续签租赁权设立时点认定）',
    caseNumber: '（2025）最高法执监266号',
    authority: '最高人民法院',
    cityScope: '全国参考',
    dateLabel: '2025年裁定 · 人民法院案例库 2026-17-5-203-002',
    factsSummary:
      '房屋在出租或续签前已设立抵押权，因抵押权实现发生所有权变动，承租人主张“买卖不破租赁”对抗买受人。',
    rulingSummary:
      '最高法明确：租赁权设立在抵押权之后的不适用买卖不破租赁；多次续签合同的，以最后一次续签时间认定租赁权设立时点。',
    keyTakeaway:
      '引用“买卖不破租赁”反击新买家时，先确认租约签订并入住时间早于抵押/查封；若因房东隐瞒在先抵押导致被迫搬离，可追究原房东违约赔偿责任。',
    shortRule: '先抵后租不适用买卖不破租赁，但可追究原房东隐瞒抵押的违约责任',
    relatedStatutes: ['《民法典》第四百零五条', '《最高法城镇房屋租赁司法解释》第十四条'],
    keywords: ['卖房', '买卖不破租赁', '抵押', '查封', '法拍', '续签', '新买家', '例外'],
    sourceLabel: '最高法租赁司法解释官方详情 + 案号',
    sourceUrl:
      'https://flk.npc.gov.cn/detail?title=%E6%9C%80%E9%AB%98%E4%BA%BA%E6%B0%91%E6%B3%95%E9%99%A2%E5%85%B3%E4%BA%8E%E5%AE%A1%E7%90%86%E5%9F%8E%E9%95%87%E6%88%BF%E5%B1%8B%E7%A7%9F%E8%B5%81%E5%90%88%E5%90%8C%E7%BA%A0%E7%BA%B7%E6%A1%88%E4%BB%B6%E5%85%B7%E4%BD%93%E5%BA%94%E7%94%A8%E6%B3%95%E5%BE%8B%E8%8B%A5%E5%B9%B2%E9%97%AE%E9%A2%98%E7%9A%84%E8%A7%A3%E9%87%8A&id=ff808181799df4000179b08eafc8176e',
  },
  {
    id: 'prec-guangdong-2024-wear-deposit',
    kind: 'court_case',
    category: '押金与自然损耗',
    title: '退租墙面划痕与自然损耗押金返还纠纷案（举证责任与合理磨损界定）',
    caseNumber: '（2024）粤0222民初1042号',
    authority: '广东省始兴县人民法院',
    cityScope: '广东 / 全国参考',
    dateLabel: '2024年判决',
    factsSummary:
      '租客退租交房后，房东以墙面存在使用划痕及损耗为由拒绝退还押金并主张高额修缮赔偿，双方诉至法院。',
    rulingSummary:
      '法院依据《民法典》第710条明确正常居住形成的墙面老化、轻微使用痕迹属自然损耗免予赔偿；房东主张扣押金须对超出自然损耗的人为损坏及实际损失举证，缺乏有效凭证不予全额支持。',
    keyTakeaway:
      '面对“墙面发黄、轻微划痕、滤网积灰”等提灯定损，核心打法就是把“原始交房对比照 + 正式维修发票”的举证责任甩回给房东。',
    shortRule: '正常居住磨损属自然损耗免赔，房东扣押金须对人为损坏举证',
    relatedStatutes: ['《民法典》第七百一十条', '《住房租赁条例》第十条'],
    keywords: ['自然损耗', '墙面', '发黄', '划痕', '提灯定损', '押金', '退租', '发票', '举证', '空调滤网', '保洁'],
    sourceLabel: '《民法典》官方详情 + 公开案号',
    sourceUrl:
      'https://flk.npc.gov.cn/detail?title=%E4%B8%AD%E5%8D%8E%E4%BA%BA%E6%B0%91%E5%85%B1%E5%92%8C%E5%9B%BD%E6%B0%91%E6%B3%95%E5%85%B8&id=ff808081729d1efe01729d50b5c500bf',
  },
  {
    id: 'prec-shanghai-2024-handover-deposit',
    kind: 'court_case',
    category: '押金与自然损耗',
    title: '朱某与李某房屋租赁合同纠纷案（退租未规范共同验房与押金结算）',
    caseNumber: '（2024）沪0115民初13813号',
    authority: '上海市浦东新区人民法院',
    cityScope: '上海 / 全国参考',
    dateLabel: '2024年判决',
    factsSummary:
      '租期届满或解约搬离后，因交接程序瑕疵与水电扣款争议，房东留置全部押金拒不退还，租客提起民事诉讼。',
    rulingSummary:
      '法院明确押金本质是履约担保而非罚金；在无客观证据证明租客造成非正常重大损坏的情况下，房东事后单方漫天扣款于法无据，结清实际水电费后应返还剩余押金。',
    keyTakeaway:
      '退租务必拍一镜到底视频 + 水电表读数发微信留痕，并留好支付宝押金电子回单，房东事后单方补提“口头维修报价”极难获法院采信。',
    shortRule: '押金系履约担保而非罚金，房东无凭证单方扣款不予支持',
    relatedStatutes: ['《民法典》第七百零九条、第七百一十条', '《上海市住房租赁条例》'],
    keywords: ['押金', '退租', '验房', '交房', '扣款', '口头报价', '上海', '提灯定损', '保洁'],
    sourceLabel: '《上海住房租赁条例》官方详情 + 公开案号',
    sourceUrl:
      'https://flk.npc.gov.cn/detail?title=%E4%B8%8A%E6%B5%B7%E5%B8%82%E4%BD%8F%E6%88%BF%E7%A7%9F%E8%B5%81%E6%9D%A1%E4%BE%8B&id=ff8081819c46fdc3019c51843f8b4d51',
  },
  {
    id: 'prec-sz-2026-yuanfen-fine',
    kind: 'enforcement_fine',
    category: '水电加价罚单',
    title: '深圳龙华区大浪街道元芬村房屋水电加价案（依法罚款 2,000 元）',
    caseNumber: '深圳市龙华区大浪街道综合行政执法队 2026-03-10 行政处罚',
    authority: '深圳市龙华区大浪街道综合行政执法队',
    cityScope: '深圳',
    dateLabel: '2026年3月10日处罚',
    factsSummary:
      '城中村房屋代收费人周某未执行居民生活水电政府定价，按水费 7 元/立方米、电费 1 元/度向租户收取，经执法队警告责令限期改正后复查仍未整改。',
    rulingSummary:
      '大浪街道综合行政执法队依据《深圳经济特区居民生活用水电燃气价格管理若干规定》第十二条，正式对代收费人周某作出罚款 2,000 元的行政处罚。',
    keyTakeaway:
      '深圳城中村收 1.5 元电费、9 元水费比该实罚案还高，凭收据和支付宝/微信转账截图打 12345/12315 直转街道执法队，警告不改就会实罚（个人 2千~2万，单位 5万~20万）。',
    shortRule: '深圳代收费人违规加收水电费逾期不改已被实罚 2,000 元',
    relatedStatutes: ['《深圳经济特区居民生活用水电燃气价格管理若干规定》第七条、第十二条'],
    keywords: ['深圳', '城中村', '电费', '水费', '加价', '1.5', '9元', '7元', '罚款', '街道办', '12315', '12345'],
    sourceLabel: '深圳市市场监督管理局官网通报',
    sourceUrl: 'https://amr.sz.gov.cn/xxgk/xwzx/mtbd/content/post_12878190.html',
  },
  {
    id: 'prec-sz-2026-gonghe-fine',
    kind: 'enforcement_fine',
    category: '水电加价罚单',
    title: '深圳龙华街道共和花园私收“公摊电费”案（依法罚款 2,000 元）',
    caseNumber: '深圳市龙华区龙华街道综合行政执法队 2026-03-27 行政处罚',
    authority: '深圳市龙华区龙华街道综合行政执法队',
    cityScope: '深圳',
    dateLabel: '2026年3月27日处罚',
    factsSummary:
      '代收费人周某表面按政府定价 0.7 元/度收取电费，但暗中另行加收 0.16 元/度“公摊费”，被警告责令整改后逾期未改正。',
    rulingSummary:
      '龙华街道综合行政执法队依据《深圳经济特区居民生活用水电燃气价格管理若干规定》第十二条，对周某作出罚款 2,000 元行政处罚。',
    keyTakeaway:
      '房东把超收电费改名叫“公摊费、线损费、维护费”同样违法，深圳已有多起变相加价被实罚的公开通报。',
    shortRule: '以公摊费或维护费名义变相加收电费同样违法并已被实罚 2,000 元',
    relatedStatutes: ['《深圳经济特区居民生活用水电燃气价格管理若干规定》第七条、第十二条', '《电力法》第四十四条'],
    keywords: ['深圳', '公摊', '损耗费', '电费', '加价', '城中村', '罚款', '12315'],
    sourceLabel: '深圳市市场监督管理局官网通报',
    sourceUrl: 'https://amr.sz.gov.cn/xxgk/xwzx/mtbd/content/post_12878190.html',
  },
  {
    id: 'prec-gz-2025-panyu-150kwh-fine',
    kind: 'enforcement_fine',
    category: '水电加价罚单',
    title: '广州番禺大石街植村房东按 1.5 元/度收电费案（罚款 32,783.84 元）',
    caseNumber: '广州市番禺区市场监督管理局 违规加收电费典型案例通报',
    authority: '广州市番禺区市场监督管理局',
    cityScope: '广州 / 广东',
    dateLabel: '2025年公开通报',
    factsSummary:
      '城中村房东黄某某在 2023 年 5 月至 2025 年 8 月期间，统一按 1.5 元/度向承租人收取电费，远超供电部门实际结算电价；同期海珠区房东伍某某以 0.62 元/度“综合服务费”名义加价被罚 4,000 元。',
    rulingSummary:
      '番禺区市场监管局责令房东立即停止加价行为，给予警告并处以罚款 32,783.84 元（同期番禺某物业违规加收电费被依据《电力法》第66条重罚 755,176.46 元）。',
    keyTakeaway:
      '全国范围内只要不是单纯按供电局账单分摊、而是按 1.2~1.5 元/度一刀切加价，市场监管部门依据《电力法》第44/66条可责令退费并处违法所得数倍罚款。',
    shortRule: '按 1.5 元/度一刀切加收电费属违法加价，已被罚款 3.27 万元',
    relatedStatutes: ['《电力法》第四十四条、第六十六条', '《价格法》第十二条'],
    keywords: ['广州', '番禺', '电费', '1.5', '加价', '综合服务费', '罚款', '12315', '电力法', '杭州'],
    sourceLabel: '广州市市场监督管理局官网通报',
    sourceUrl: 'https://scjgj.gz.gov.cn/zwdt/tzgg/content/post_10896198.html',
  },
  {
    id: 'prec-hz-jianggan-sublease-collapse',
    kind: 'court_case',
    category: '二房东与长收短付',
    title: '杭州长租公寓“长收短付”爆雷致房东收房案（押二付三/年付资金风险）',
    caseNumber: '（2019）浙0104民初7421号',
    authority: '浙江省杭州市江干区人民法院',
    cityScope: '杭州 / 全国参考',
    dateLabel: '杭州典型案例 · 关联刑案（2019）浙0105刑初397号',
    factsSummary:
      '长租公寓（二房东）采取“高收低租、长收短付”模式诱导租客押二付三或年付，资金链断裂欠付大房东租金后失联，大房东解除主合同收回房屋；同期拱墅区同类卷款潜逃案被以合同诈骗罪判刑。',
    rulingSummary:
      '法院认定二房东违约导致主租赁合同解除后，次承租人难以直接对抗房东物权返还请求权，需另行向爆雷公司追偿；恶意高进低出骗取年付租金的构成合同诈骗罪。',
    keyTakeaway:
      '签前看到“公寓管理/托管公司 + 押二付三/年付优惠”，必须查验住建资金监管账户、大房东《转租同意书》，并坚决改为押一付一或芝麻信用免押。',
    shortRule: '二房东长收短付爆雷风险极高，签约前须查资金监管并拒绝大额预付',
    relatedStatutes: ['《住房租赁条例》第二十条（资金监管）', '《民法典》第七百一十六条'],
    keywords: ['二房东', '长收短付', '押二付三', '爆雷', '跑路', '杭州', '公寓管理', '托管', '资金监管', '合同', '提前退租'],
    sourceLabel: '《住房租赁条例》资金监管官方详情 + 案号',
    sourceUrl:
      'https://flk.npc.gov.cn/detail?title=%E4%BD%8F%E6%88%BF%E7%A7%9F%E8%B5%81%E6%9D%A1%E4%BE%8B&id=ff808181983198da01983f9ff1be5b2c',
  },
  {
    id: 'prec-cd-chenghua-sublease',
    kind: 'court_case',
    category: '二房东与长收短付',
    title: '成都乐伽托管公寓爆雷房屋租赁合同纠纷案（穿透审查委托与转租）',
    caseNumber: '（2019）川0108民初8215号',
    authority: '四川省成都市成华区人民法院',
    cityScope: '成都 / 全国参考',
    dateLabel: '成都典型案例',
    factsSummary:
      '托管公寓资金链断裂跑路，房东未收到租金要求租客腾退，租客已预付长期房租拒绝搬离，核心争议在于公寓与房东之间属于“委托代理”还是“转租”。',
    rulingSummary:
      '法院穿透合同名称核查资金流向与权责实质，区分委托与转租法律后果，提醒承租人签约时务必核实出租人身份及产权人书面授权。',
    keyTakeaway:
      '签二房东/托管合同时，务必拍照留存产权证复印件、大房东同意转租书面凭证，拒绝向陌生个人账户一次性预付超过 3 个月租金。',
    shortRule: '签托管公寓须穿透核验产权人转租授权，避免资金断裂受损',
    relatedStatutes: ['《民法典》第七百一十六条', '《住房租赁条例》第八条、第二十条'],
    keywords: ['二房东', '转租', '委托', '跑路', '成都', '大房东', '收房', '押二付三', '合同'],
    sourceLabel: '《成都市住房租赁条例》官方详情 + 案号',
    sourceUrl:
      'https://flk.npc.gov.cn/detail?title=%E6%88%90%E9%83%BD%E5%B8%82%E4%BD%8F%E6%88%BF%E7%A7%9F%E8%B5%81%E6%9D%A1%E4%BE%8B&id=ff8081819e48b493019ed9d137ae2a0e',
  },
  {
    id: 'prec-spc-guide-170-unsafe',
    kind: 'court_case',
    category: '甲醛与安全解约',
    title: '最高法指导案例第170号：饶国礼诉某物资供应站等房屋租赁纠纷案（危房/严重隐患合同无效）',
    caseNumber: '（2019）最高法民再97号',
    authority: '最高人民法院',
    cityScope: '全国指导案例',
    dateLabel: '最高法指导案例170号 · 入库编号 2021-18-2-111-001',
    factsSummary:
      '出租方将存在严重结构安全隐患的房屋对外出租，双方就合同效力及损失分担产生争议。',
    rulingSummary:
      '最高法明确：违反安全管理规定将危房或存在严重消防结构隐患的房屋出租，损害公共安全与承租人生命健康，依法认定合同无效。',
    keyTakeaway:
      '遇到违规隔断房、地下室/厨房改建房或存在严重消防结构安全隐患，可依据《住房租赁条例》第七条及本指导案例主张合同无效并退还押金。',
    shortRule: '出租存在严重安全隐患房屋损害公共安全，依法认定合同无效',
    relatedStatutes: ['《住房租赁条例》第七条', '《民法典》第一百五十三条、第七百三十一条'],
    keywords: ['隔断房', '危房', '消防', '安全隐患', '厨房', '阳台', '地下室', '群租', '合同无效', '维修'],
    sourceLabel: '最高人民法院指导案例详情页',
    sourceUrl: 'https://www.court.gov.cn/shenpan/xiangqing/331211.html',
  },
];

export const PRECEDENT_CATEGORIES = [
  '押金与自然损耗',
  '水电加价罚单',
  '买卖不破租赁',
  '擅自进门与逼迁',
  '二房东与长收短付',
  '甲醛与安全解约',
] as const;

/**
 * 按案情关键词与所在城市精准召回最相关的真实判例 / 官方执法罚单
 */
export function retrieveRealPrecedents(
  query: string,
  options?: { city?: string; topK?: number }
): RealPrecedentCase[] {
  const q = (query || '').trim();
  const city = (options?.city || '').trim();
  const topK = options?.topK ?? 2;

  const scored = REAL_PRECEDENT_CASES.map((item) => {
    let score = 0;
    for (const kw of item.keywords) {
      if (q.includes(kw)) score += kw.length >= 3 ? 5 : 3;
    }
    if (city && item.cityScope.includes(city)) {
      score += 4;
    }
    if (item.category === '水电加价罚单' && /(电费|水费|元\/度|元\/吨|公摊|水电)/.test(q)) {
      score += 5;
    }
    if (item.category === '买卖不破租赁' && /(卖房|新买家|新房东|过户|买卖不破租赁)/.test(q)) {
      score += 6;
    }
    if (item.category === '擅自进门与逼迁' && /(换锁|擅自|断水|断电|看房|赶人|逼迁|搬走)/.test(q)) {
      score += 5;
    }
    if (item.category === '押金与自然损耗' && /(押金|提灯定损|发黄|划痕|滤网|扣款|扣我|自然损耗|保洁)/.test(q)) {
      score += 5;
    }
    if (item.category === '二房东与长收短付' && /(押二付三|公寓管理|托管|二房东|跑路|长收短付|合同)/.test(q)) {
      score += 5;
    }
    if (item.category === '甲醛与安全解约' && /(甲醛|串串房|异味|隔断|危房|安全)/.test(q)) {
      score += 6;
    }
    return { item, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, topK).map((x) => x.item);
}
