import { counselProfileSeeds } from "./courtroomConstants";

export type UiLocale = "zh" | "en";

export type TranscriptItem = {
  name?: string;
  content?: string;
  [key: string]: unknown;
};

export type StructuredReviewRaw = {
  winner?: unknown;
  judgeReasonSummary?: string;
  keyIssues?: unknown;
  keyEvidence?: unknown;
  plaintiffAdvantage?: string;
  plaintiffWeakness?: string;
  defendantAdvantage?: string;
  defendantWeakness?: string;
  plaintiffTactics?: unknown;
  defendantTactics?: unknown;
};

export type ReviewSnapshot = {
  id: string;
  caseId: string | null;
  runId: string;
  winner: "plaintiff" | "defendant" | "unclear";
  createdAt: string;
  title: string;
  caseType: string;
  model: string;
  transcriptCount: number;
  caseText: string;
  excerpt: string;
  caseSummary: string[];
  judgeReason: string;
  issueDigest: string[];
  evidenceDigest: string[];
  plaintiffAdvantage: string;
  plaintiffWeakness: string;
  defendantAdvantage: string;
  defendantWeakness: string;
  plaintiffTactics: string[];
  defendantTactics: string[];
  reviewSource: "heuristic" | "structured";
};

function uniqueItems(items: string[], limit = 3): string[] {
  return [...new Set(items.filter(Boolean))].slice(0, limit);
}

function extractCaseSentences(content: string): string[] {
  return String(content || "")
    .split(/[\n。！？!?]/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 6);
}

function extractSummary(content: string, limit = 2): string[] {
  return extractCaseSentences(content).slice(0, limit);
}

function extractSentences(content: string): string[] {
  return String(content || "")
    .split(/[\n。！？!?]/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 8);
}

function pickSentenceByPattern(content: string, patterns: RegExp[]): string {
  const sentences = extractSentences(content);
  for (const sentence of sentences) {
    if (patterns.some((pattern) => pattern.test(sentence))) {
      return sentence;
    }
  }
  return sentences[0] || "";
}

function extractEvidenceDigest(caseText: string, locale: UiLocale): string[] {
  const dictionary = [
    { zh: "合同文本", en: "Contract text", pattern: /合同|agreement|contract/i },
    { zh: "交付邮件", en: "Delivery emails", pattern: /邮件|email/i },
    { zh: "聊天记录", en: "Chat records", pattern: /微信|聊天|chat/i },
    { zh: "质量评估报告", en: "Quality assessment report", pattern: /评估|报告|assessment|report/i },
    { zh: "付款流程截图", en: "Payment workflow records", pattern: /付款|支付|payment/i },
    { zh: "验收记录", en: "Acceptance records", pattern: /验收|acceptance/i },
  ];
  const lang = locale;
  return uniqueItems(
    dictionary
      .filter((item) => item.pattern.test(caseText))
      .map((item) => (lang === "zh" ? item.zh : item.en)),
    4
  );
}

export function transcriptLastByNameIncludes(transcript: TranscriptItem[], sub: string): TranscriptItem | null {
  for (let i = transcript.length - 1; i >= 0; i--) {
    if (String(transcript[i].name || "").includes(sub)) return transcript[i];
  }
  return null;
}

function extractIssueDigest(caseText: string, transcript: TranscriptItem[], _locale: UiLocale): string[] {
  const plaintiff = transcript.find((item) => String(item.name || "").includes("Plaintiff"))?.content || "";
  const defendant = transcript.find((item) => String(item.name || "").includes("Defendant"))?.content || "";
  const judge = transcript.find((item) => item.name === "Judge AI")?.content || "";
  const patterns = [/违约|交付|付款|质量|损失|证据|证明|责任|scope|proof|damage|delivery|payment|liability|defect/i];
  return uniqueItems(
    [
      pickSentenceByPattern(judge, patterns),
      pickSentenceByPattern(plaintiff, patterns),
      pickSentenceByPattern(defendant, patterns),
      ...extractSummary(caseText, 2),
    ],
    3
  );
}

function inferCaseType(caseText: string, locale: UiLocale): string {
  if (/设计|设计费|图纸/i.test(caseText)) return locale === "zh" ? "设计服务纠纷" : "Design Service Dispute";
  if (/软件|系统|开发|上线|并发/i.test(caseText)) return locale === "zh" ? "软件交付纠纷" : "Software Delivery Dispute";
  if (/采购|供应|框架|最低采购/i.test(caseText))
    return locale === "zh" ? "采购履约纠纷" : "Procurement Performance Dispute";
  return locale === "zh" ? "民事争议归档" : "Civil Dispute Archive";
}

function inferReviewTitle(caseText: string, caseType: string): string {
  const firstLine = extractSummary(caseText, 1)[0] || String(caseText || "").trim();
  if (!firstLine) return caseType;
  return firstLine.length > 34 ? `${firstLine.slice(0, 34)}…` : firstLine;
}

export function extractReason(content: string): string {
  const sentences = extractSentences(content);
  return sentences[0] || "";
}

export function extractTactics(content: string, fallback: string[]): string[] {
  const tactics = extractSentences(content).slice(0, 3);
  return tactics.length ? tactics : fallback;
}

export function inferWinner(judgeContent: string): "plaintiff" | "defendant" | "unclear" {
  const normalized = String(judgeContent || "");
  const defendantPatterns = [
    /\u9a73\u56de\u539f\u544a/,
    /\u4e0d\u4e88\u652f\u6301\u539f\u544a/,
    /\u539f\u544a\u672a\u80fd\u8bc1\u660e/,
    /\u88ab\u544a\u4e0d\u627f\u62c5/,
    /\u65e0\u9700\u627f\u62c5/,
  ];
  const plaintiffPatterns = [
    /\u652f\u6301\u539f\u544a/,
    /\u652f\u6301\u5176\u8bc9\u8bf7/,
    /\u88ab\u544a\u5e94\u5f53/,
    /\u88ab\u544a\u9700/,
    /\u652f\u4ed8.*(\u8d39\u7528|\u6b3e\u9879|\u4ef7\u6b3e|\u8bbe\u8ba1\u8d39)/,
    /\u627f\u62c5.*(\u8fdd\u7ea6\u8d23\u4efb|\u8d54\u507f\u8d23\u4efb)/,
  ];

  if (defendantPatterns.some((pattern) => pattern.test(normalized))) {
    return "defendant";
  }
  if (plaintiffPatterns.some((pattern) => pattern.test(normalized))) {
    return "plaintiff";
  }
  return "unclear";
}

export function normalizeStructuredReview(raw: unknown): {
  winner: "plaintiff" | "defendant" | "unclear" | null;
  judgeReasonSummary: string;
  keyIssues: string[];
  keyEvidence: string[];
  plaintiffAdvantage: string;
  plaintiffWeakness: string;
  defendantAdvantage: string;
  defendantWeakness: string;
  plaintiffTactics: string[];
  defendantTactics: string[];
} | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as StructuredReviewRaw;
  const w = r.winner;
  const winner =
    w === "plaintiff" || w === "defendant" || w === "unclear" ? w : null;
  const toArr = (v: unknown, max: number) =>
    Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean).slice(0, max) : [];
  const judgeReasonSummary = String(r.judgeReasonSummary || "").trim();
  const keyIssues = toArr(r.keyIssues, 8);
  const keyEvidence = toArr(r.keyEvidence, 8);
  const plaintiffAdvantage = String(r.plaintiffAdvantage || "").trim();
  const plaintiffWeakness = String(r.plaintiffWeakness || "").trim();
  const defendantAdvantage = String(r.defendantAdvantage || "").trim();
  const defendantWeakness = String(r.defendantWeakness || "").trim();
  const plaintiffTactics = toArr(r.plaintiffTactics, 6);
  const defendantTactics = toArr(r.defendantTactics, 6);
  const hasAny =
    winner !== null ||
    judgeReasonSummary.length > 0 ||
    keyIssues.length > 0 ||
    keyEvidence.length > 0 ||
    plaintiffAdvantage ||
    plaintiffWeakness ||
    defendantAdvantage ||
    defendantWeakness ||
    plaintiffTactics.length > 0 ||
    defendantTactics.length > 0;
  if (!hasAny) return null;
  return {
    winner,
    judgeReasonSummary,
    keyIssues,
    keyEvidence,
    plaintiffAdvantage,
    plaintiffWeakness,
    defendantAdvantage,
    defendantWeakness,
    plaintiffTactics,
    defendantTactics,
  };
}

export function buildReviewSnapshot(
  caseText: string,
  transcript: TranscriptItem[],
  model: string,
  structuredRaw: unknown,
  courtCurrentCaseId: string | null,
  locale: UiLocale,
  modelDefault: string
): ReviewSnapshot {
  const plaintiffAgent = transcriptLastByNameIncludes(transcript, "Plaintiff");
  const defendantAgent = transcriptLastByNameIncludes(transcript, "Defendant");
  const judgeAgent =
    transcript.find((item) => String(item.name || "").includes("裁判结果")) ||
    transcriptLastByNameIncludes(transcript, "Judge");
  const winnerHeuristic = inferWinner(String(judgeAgent?.content || ""));
  const issueDigest = extractIssueDigest(caseText, transcript, locale);
  const evidenceDigest = extractEvidenceDigest(caseText, locale);
  const caseType = inferCaseType(caseText, locale);
  const createdAt = new Date().toISOString();
  const runId = `run_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;

  const heuristic: ReviewSnapshot = {
    id: `review_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`,
    caseId: courtCurrentCaseId,
    runId,
    winner: winnerHeuristic,
    createdAt,
    title: inferReviewTitle(caseText, caseType),
    caseType,
    model: model || modelDefault,
    transcriptCount: transcript.length,
    caseText,
    excerpt: String(caseText || "").trim().slice(0, 240),
    caseSummary: extractSummary(caseText, 2),
    judgeReason: extractReason(String(judgeAgent?.content || "")) || counselProfileSeeds.judge.fallbackReason,
    issueDigest,
    evidenceDigest,
    plaintiffAdvantage: pickSentenceByPattern(String(plaintiffAgent?.content || ""), [
      /履行|交付|完成|证据|付款|损失|delivery|proof|payment|damage/i,
    ]),
    plaintiffWeakness: pickSentenceByPattern(String(defendantAgent?.content || judgeAgent?.content || ""), [
      /不足|缺乏|瑕疵|不符合|未能|uncertain|defect|weak|insufficient/i,
    ]),
    defendantAdvantage: pickSentenceByPattern(String(defendantAgent?.content || ""), [
      /瑕疵|标准|缺陷|责任|范围|proof|defect|scope|liability|uncertain/i,
    ]),
    defendantWeakness: pickSentenceByPattern(String(plaintiffAgent?.content || judgeAgent?.content || ""), [
      /交付|完成|应当|支付|支持|performance|delivery|payment|support/i,
    ]),
    plaintiffTactics: extractTactics(
      String(plaintiffAgent?.content || ""),
      [...counselProfileSeeds.plaintiff.baselineTactics]
    ),
    defendantTactics: extractTactics(
      String(defendantAgent?.content || ""),
      [...counselProfileSeeds.defendant.baselineTactics]
    ),
    reviewSource: "heuristic",
  };

  const sr = normalizeStructuredReview(structuredRaw);
  if (!sr) {
    return heuristic;
  }

  return {
    ...heuristic,
    winner: sr.winner != null ? sr.winner : heuristic.winner,
    judgeReason: sr.judgeReasonSummary || heuristic.judgeReason,
    issueDigest: sr.keyIssues.length ? sr.keyIssues : heuristic.issueDigest,
    evidenceDigest: sr.keyEvidence.length ? sr.keyEvidence : heuristic.evidenceDigest,
    plaintiffAdvantage: sr.plaintiffAdvantage || heuristic.plaintiffAdvantage,
    plaintiffWeakness: sr.plaintiffWeakness || heuristic.plaintiffWeakness,
    defendantAdvantage: sr.defendantAdvantage || heuristic.defendantAdvantage,
    defendantWeakness: sr.defendantWeakness || heuristic.defendantWeakness,
    plaintiffTactics: sr.plaintiffTactics.length ? sr.plaintiffTactics : heuristic.plaintiffTactics,
    defendantTactics: sr.defendantTactics.length ? sr.defendantTactics : heuristic.defendantTactics,
    reviewSource: "structured",
  };
}
