export const phaseDefinitions = [
  {
    order: 1,
    phase: "原告主张",
    phaseEn: "Plaintiff Opening",
    hint: "原告诉请、事实与责任框架。",
    hintEn: "Plaintiff frames claims, facts, and liability theory.",
  },
  {
    order: 2,
    phase: "被告答辩",
    phaseEn: "Defense Answer",
    hint: "被告针对原告主张的抗辩与举证质疑。",
    hintEn: "Defendant answers and challenges the plaintiff's case.",
  },
  {
    order: 3,
    phase: "争点确认",
    phaseEn: "Issue Framing",
    hint: "法官归纳关键争点与待证事实。",
    hintEn: "Judge frames issues and burden of proof.",
  },
  {
    order: 4,
    phase: "举证质证",
    phaseEn: "Evidence",
    hint: "原告举证、质证与证明标准。",
    hintEn: "Plaintiff presents and examines evidence.",
  },
  {
    order: 5,
    phase: "法律适用辩论",
    phaseEn: "Legal Argument",
    hint: "被告就法律适用与责任范围辩论。",
    hintEn: "Defendant argues legal standards and liability scope.",
  },
  {
    order: 6,
    phase: "裁判结果",
    phaseEn: "Ruling",
    hint: "法官归纳裁判倾向与理由（模拟）。",
    hintEn: "Judge summarizes likely ruling tendency (simulation).",
  },
] as const;

export const plannedRounds = [
  {
    name: "Plaintiff Counsel AI — 原告主张",
    phase: "原告主张",
    order: 1,
    column: "plaintiff" as const,
    role: "原告律师：提出诉请、事实与责任框架。",
  },
  {
    name: "Defendant Counsel AI — 被告答辩",
    phase: "被告答辩",
    order: 2,
    column: "defendant" as const,
    role: "被告律师：针对原告主张进行抗辩。",
  },
  {
    name: "Judge AI — 争点确认",
    phase: "争点确认",
    order: 3,
    column: "bench" as const,
    role: "法官：归纳与确认本案关键争点。",
  },
  {
    name: "Plaintiff Counsel AI — 举证质证",
    phase: "举证质证",
    order: 4,
    column: "plaintiff" as const,
    role: "原告律师：举证、质证与证明标准。",
  },
  {
    name: "Defendant Counsel AI — 法律适用辩论",
    phase: "法律适用辩论",
    order: 5,
    column: "defendant" as const,
    role: "被告律师：法律适用与责任范围辩论。",
  },
  {
    name: "Judge AI — 裁判结果",
    phase: "裁判结果",
    order: 6,
    column: "bench" as const,
    role: "法官：裁判倾向与理由（非真实判决文书）。",
  },
];

export const samplesEn = [
  "A design studio sues a property developer for unpaid design fees totaling RMB 2,000,000. The plaintiff says all contracted deliverables were completed and sent across five submission rounds. The defendant argues the work lacked required depth, key drawings failed the contract standard, and project delays followed. Evidence includes the contract, five delivery emails, chat records, an external quality assessment report, and payment workflow screenshots.",
  "A software outsourcing company seeks final payment and delay losses from an e-commerce platform. The plaintiff says the project passed acceptance. The defendant says the system had high-concurrency defects and never met production-readiness standards. Evidence includes the development contract, release records, acceptance meeting notes, online incident tickets, and email exchanges.",
  "A supplier sues a manufacturer for early termination of an annual procurement framework and refusal to honor a minimum purchase commitment. The defendant argues market demand collapsed and the supplier's delivery stability was weak. Evidence includes the framework agreement, monthly order records, delivery delay sheets, executive meeting notes, and a damage model.",
];

export const samplesZh = [
  "某设计工作室起诉某地产开发商拖欠设计费共计人民币 200 万元。原告称合同约定的成果已全部完成并分五轮交付。被告辩称成果深度不足、关键图纸未达到合同标准并导致工期延误。证据包括合同、五封交付邮件、聊天记录、第三方质量评估报告及付款流程截图。",
  "某软件外包公司向某电商平台主张尾款及延期损失。原告称项目已通过验收。被告称系统存在高并发缺陷，未达到上线就绪标准。证据包括开发合同、发版记录、验收会议纪要、线上故障工单与往来邮件。",
  "某供应商起诉某制造商提前终止年度采购框架协议并拒绝履行最低采购承诺。被告辩称市场需求萎缩且供应商交付稳定性不足。证据包括框架协议、月度订单、延期交付表、高管会议纪要及损失测算模型。",
];

export const counselProfileSeeds = {
  plaintiff: {
    version: "BASELINE",
    specialty: "Contract fee claims and delivery-chain proof",
    fallbackReason: "No completed hearing has been archived yet.",
    baselineTactics: ["Delivery email ladder", "Payment process inversion", "Structured loss breakdown"],
  },
  defendant: {
    version: "BASELINE",
    specialty: "Quality defects and scope-limit defenses",
    fallbackReason: "No completed hearing has been archived yet.",
    baselineTactics: ["Depth standard dismantling", "Proof value compression", "Loss perimeter cutting"],
  },
  judge: {
    version: "BASELINE",
    specialty: "Issue framing and evidence weighting",
    fallbackReason: "No completed hearing has been archived yet.",
    baselineTactics: ["Issue consolidation", "Burden ordering", "Reasoning compression"],
  },
} as const;

export const GROWTH_STORAGE_KEY = "court_growth_store_v1";
export const REVIEW_STORAGE_KEY = "court_review_snapshot_v1";
export const REVIEW_ARCHIVE_STORAGE_KEY = "court_review_archive_v1";
export const LOCALE_STORAGE_KEY = "court_ui_locale_v1";
export const MODEL_STORAGE_KEY = "court_model_pref_v1";

export const MODEL_DEFAULT = "doubao-seed-2-0-pro-260215";

/** 与庭审流式请求 `locale` 一致：zh | en */
export function readLocaleFromStorage(): "zh" | "en" {
  if (typeof localStorage === "undefined") return "zh";
  return localStorage.getItem(LOCALE_STORAGE_KEY) === "en" ? "en" : "zh";
}

/** 与庭审流式请求 `model` 一致；空则回退默认（服务端亦有兜底） */
export function readModelFromStorage(): string {
  const m = typeof localStorage !== "undefined" ? localStorage.getItem(MODEL_STORAGE_KEY) : null;
  return m?.trim() || MODEL_DEFAULT;
}
