export interface OcrLineBox {
  lineId: string;
  text: string;
  /** 归一化坐标 0..1000，确保在不同手机分辨率与支付宝 WebView 下红框零偏移 */
  bbox: {
    x: number;
    y: number;
    w: number;
    h: number;
  };
}

export interface RedBoxAnnotation {
  id: string;
  lineId?: string;
  severity: 'high' | 'medium';
  clauseTitle: string;
  originalSnippet: string;
  plainVernacular: string;
  standardDiff: {
    modelContractClause: string;
    deviationSummary: string;
  };
  negotiationScript: string;
  statuteRef: {
    title: string;
    article: string;
    url: string;
  };
  bbox?: {
    x: number;
    y: number;
    w: number;
    h: number;
  };
}

export interface MissingClauseItem {
  id: string;
  title: string;
  whyImportant: string;
  addendumText: string;
}

export interface EnterpriseRiskResult {
  checked: boolean;
  isIndividualLandlord: boolean;
  companyName: string;
  registrationStatus: '存续' | '经营异常' | '注销/吊销' | '未查得/个人房东';
  riskLevel: 'high' | 'medium' | 'low' | 'none';
  abnormalRecords: string[];
  lawsuitSummary: {
    totalCases: number;
    rentalDisputeCases: number;
    highlight: string;
  };
  paymentTrapWarning?: string;
  complianceChecklist: string[];
  verifiedAt: string;
  dataSource: string;
  recommendZhimaDepositFree: boolean;
}

export interface UtilityTariffResult {
  city: string;
  propertyType: 'residential' | 'commercial_residential';
  reportedElectricityRate?: number;
  reportedWaterRate?: number;
  officialTier1Rate: number;
  officialSharedMeterRate: number;
  officialWaterRate: number;
  officialRangeLabel: string;
  isElectricityOvercharged: boolean;
  isWaterOvercharged: boolean;
  isOvercharged: boolean;
  overchargePerKwh: number;
  overchargePerTon: number;
  estimatedYearlyOvercharge: number;
  policyNote: string;
  sourceTitle: string;
  sourceUrl: string;
  suggestAlipayUtilityBill: boolean;
  precedents?: RealPrecedentCase[];
}

export type StatuteCategory =
  | '押金与损耗'
  | '合同与霸王条款'
  | '维修与居住安全'
  | '二房东与资金监管'
  | '水电加价罚则'
  | '举证与小额诉讼'
  | '地方住房租赁条例';

export interface StatuteItem {
  id: string;
  lawId?: string;
  lawName: string;
  shortName?: string;
  article: string;
  articleNum?: number;
  chapter?: string;
  category?: StatuteCategory;
  cityScope?: string;
  level?: string;
  effectiveDate?: string;
  sourceLabel?: string;
  summary: string;
  fullText: string;
  sourceUrl: string;
  detailUrl?: string;
  tags: string[];
  bm25Score?: number;
  matchedTerms?: string[];
}

export interface MarketRepairAnchor {
  category: string;
  item: string;
  landlordClaim: string;
  reasonableRange: string;
  legalRule: string;
  isNormalWear: boolean;
}

export interface CounterTier {
  level: 'gentle' | 'legal' | 'ultimatum';
  label: string;
  goal: string;
  message: string;
}

export interface DisputeTicketResult {
  channel: '12345_住建房产管理' | '12315_市场监管价格违法' | '12345_12315双通道';
  channelReason: string;
  title: string;
  ticketDraft: string;
  evidenceChecklist: string[];
  alipayReceiptGuide: string[];
  fullPackageText: string;
  litigationReferenceTable: {
    claimType: string;
    defendantInfoHint: string;
    coreClaims: string[];
    statutoryBasis: string[];
    feeEstimate: string;
  };
  recommendAntChainEvidence: boolean;
  antChainReason?: string;
}

export interface TimelineEntry {
  date: string;
  action: string;
  note?: string;
}

export interface ResumeSnapshot {
  v: '4.5' | '5.0' | '5.1';
  case_id: string;
  city: string;
  deposit: number;
  claimed_deduction: number;
  key_facts: string[];
  last_strategy: string;
  next_action: string;
  complaint_receipt_no?: string;
  complaint_status?: 'draft' | 'submitted' | 'mediating' | 'resolved';
  timeline?: TimelineEntry[];
  updated_at: string;
}

export interface ToolTraceStep {
  tool: string;
  label: string;
  status: 'running' | 'done';
  summary?: string;
  durationMs?: number;
}

export interface AuditExtractedMeta {
  city: string;
  companyName: string;
  reportedElectricityRate?: number;
  reportedWaterRate?: number;
}

export interface CounterExtractedMeta {
  city: string;
  depositAmount: number;
  claimedDeduction: number;
  reportedElectricityRate?: number;
  reportedWaterRate?: number;
}

export interface AuditBundle {
  mode: 'contract_audit';
  summary: string;
  voiceSummary: string;
  imageUrl?: string;
  annotations: RedBoxAnnotation[];
  missingClauses: MissingClauseItem[];
  supplementAgreement: string;
  handoverScriptPack: string;
  enterpriseRisk?: EnterpriseRiskResult;
  utilityTariff?: UtilityTariffResult;
  precedents?: RealPrecedentCase[];
  traces: ToolTraceStep[];
  runtimeMode?: 'live_ai' | 'offline_rules';
  aiModelUsed?: string;
  visionUsed?: boolean;
  visionNotice?: string;
  extractedMeta?: AuditExtractedMeta;
}

export interface CounterBundle {
  mode: 'deposit_counter';
  summary: string;
  voiceSummary: string;
  extractedItems: string[];
  landlordTricks: string[];
  marketRepairAnchors: MarketRepairAnchor[];
  tiers: CounterTier[];
  statutes: StatuteItem[];
  utilityTariff?: UtilityTariffResult;
  precedents?: RealPrecedentCase[];
  ticket: DisputeTicketResult;
  suggestedSnapshot: ResumeSnapshot;
  traces: ToolTraceStep[];
  runtimeMode?: 'live_ai' | 'offline_rules';
  aiModelUsed?: string;
  visionUsed?: boolean;
  visionNotice?: string;
  extractedMeta?: CounterExtractedMeta;
}

export interface RoleplayContext {
  city?: string;
  depositAmount?: number;
  claimedDeduction?: number;
  extractedItems?: string[];
  history?: Array<{ role: 'user' | 'landlord'; text: string }>;
}

export interface RoleplayResult {
  landlordReply: string;
  landlordMood: 'aggressive' | 'defensive' | 'softening' | 'conceding';
  score: number;
  dimensions: {
    burdenShift: boolean;
    legalCitation: boolean;
    marketAnchor: boolean;
    ticketLeverage: boolean;
  };
  coachTip: string;
  suggestedNextReply: string;
  aiPowered?: boolean;
}

export interface ClarificationOption {
  label: string;
  replyText: string;
}

export interface ClarificationPrompt {
  question: string;
  missingSlots: string[];
  quickOptions: ClarificationOption[];
}

export interface AlipayActionLink {
  label: string;
  scheme: string;
  searchKeyword: string;
  note: string;
}

export interface AlipayTrustCardData {
  kind: 'alipay_receipt_guide' | 'legal_template_confirm';
  title: string;
  badge: string;
  summary: string;
  requiresUserConfirmation: true;
  freeService: true;
  city?: string;
  targetAmountHint?: string;
  steps?: string[];
  alipayActions?: AlipayActionLink[];
  templateTitle?: string;
  templateContent?: string;
  confirmLabel: string;
  cancelLabel: string;
}

export interface RealPrecedentCase {
  id: string;
  kind: 'court_case' | 'enforcement_fine';
  category:
    | '押金与自然损耗'
    | '水电加价罚单'
    | '买卖不破租赁'
    | '擅自进门与逼迁'
    | '二房东与长收短付'
    | '甲醛与安全解约';
  title: string;
  caseNumber: string;
  authority: string;
  cityScope: string;
  dateLabel: string;
  factsSummary: string;
  rulingSummary: string;
  keyTakeaway: string;
  shortRule?: string;
  relatedStatutes: string[];
  keywords: string[];
  sourceLabel: string;
  sourceUrl: string;
}

export interface LegalRagResult {
  query: string;
  city?: string;
  totalCorpusArticles: number;
  totalCorpusLaws: number;
  answer: string;
  actionChecklist: string[];
  statutes: StatuteItem[];
  precedents?: RealPrecedentCase[];
  aiGrounded: boolean;
}

export interface ThoughtNote {
  phase: 'parse' | 'retrieve' | 'verify' | 'reason';
  title: string;
  detail: string;
  durationMs?: number;
}

export interface AutonomousAgentResult {
  mode: 'autonomous';
  reply: string;
  voiceSummary30s: string;
  runtimeMode: 'live_tool_calling' | 'offline_deterministic_agent';
  aiModelUsed?: string;
  auditBundle?: AuditBundle;
  counterBundle?: CounterBundle;
  roleplayResult?: RoleplayResult;
  utilityTariff?: UtilityTariffResult;
  statutes?: StatuteItem[];
  precedents?: RealPrecedentCase[];
  legalRag?: LegalRagResult;
  alipayTrustCards: AlipayTrustCardData[];
  clarification?: ClarificationPrompt;
  traces: ToolTraceStep[];
  thoughtNotes?: ThoughtNote[];
  reasoningText?: string;
  thinkingDurationMs?: number;
  extractedMeta?: {
    city?: string;
    depositAmount?: number;
    claimedDeduction?: number;
    extractedItems?: string[];
  };
}

export type StreamEvent =
  | { type: 'step_start'; step: ToolTraceStep }
  | { type: 'step_done'; step: ToolTraceStep }
  | { type: 'thought_note'; note: ThoughtNote }
  | { type: 'thought_delta'; delta: string }
  | { type: 'clarification'; clarification: ClarificationPrompt }
  | { type: 'result'; degraded: boolean; data: AuditBundle | CounterBundle | AutonomousAgentResult }
  | { type: 'error'; message: string };
