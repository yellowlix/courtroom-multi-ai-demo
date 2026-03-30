import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTopBarActions } from "../context/topBarActions";
import {
  LOCALE_STORAGE_KEY,
  MODEL_DEFAULT,
  MODEL_STORAGE_KEY,
  REVIEW_ARCHIVE_STORAGE_KEY,
  REVIEW_STORAGE_KEY,
  phaseDefinitions,
  plannedRounds,
  samplesEn,
  samplesZh,
} from "../lib/courtroomConstants";
import {
  getProfileSnapshot,
  loadGrowthStore,
  recordGrowthSnapshot,
  type GrowthStore,
} from "../lib/courtroomGrowth";
import {
  buildReviewSnapshot,
  type ReviewSnapshot,
  type TranscriptItem,
  type UiLocale,
} from "../lib/reviewSnapshot";
import { parseSseEvents } from "../lib/trialSse";

type AgentPayload = {
  name: string;
  phase: string;
  role: string;
  content: string;
  prompts?: {
    systemPrompt?: string;
    userPrompt?: string;
    contextSources?: string[];
    contextCount?: number;
  };
  model?: string;
  verdict?: boolean;
  blocks?: Record<string, string | undefined>;
};

type CardPhase = "placeholder" | "streaming" | "done";

type CaseRecord = {
  id: string;
  title: string;
  caseType: string;
  summary: string;
  plaintiffClaim: string;
  defendantDirection: string;
  evidenceNotes: string;
  caseText: string;
  createdAt: string;
  briefId?: string;
};

type SeatKey = "plaintiff" | "bench" | "defendant";

type EvidenceItem = {
  id: string;
  label: string;
};

const seatCopy: Record<
  SeatKey,
  {
    zh: { title: string; role: string; note: string; icon: string };
    en: { title: string; role: string; note: string; icon: string };
  }
> = {
  plaintiff: {
    zh: { title: "原告席", role: "申请人 / 原告律师", note: "先提出主张、证据与责任框架。", icon: "lucide:badge-alert" },
    en: { title: "Plaintiff seat", role: "Claimant / plaintiff counsel", note: "Frames the claim, facts, and theory first.", icon: "lucide:badge-alert" },
  },
  bench: {
    zh: { title: "法官席", role: "法官 Agent", note: "负责争点确认、追问与裁判归纳。", icon: "lucide:landmark" },
    en: { title: "Bench", role: "Judge agent", note: "Frames issues, asks follow-up questions, and summarizes the ruling.", icon: "lucide:landmark" },
  },
  defendant: {
    zh: { title: "被告席", role: "被申请人 / 被告律师", note: "围绕漏洞、抗辩和责任边界反击。", icon: "lucide:shield" },
    en: { title: "Defendant seat", role: "Respondent / defense counsel", note: "Pushes on weaknesses, defenses, and liability scope.", icon: "lucide:shield" },
  },
};

const roundLabels: Record<string, string> = {
  claim: "主张",
  evidence: "证据",
  attack: "攻击点",
  response: "回应点",
  followUp: "法官追问",
  stageNote: "阶段性判断",
  issueClose: "争点收束",
};

function formatCaseDate(iso: string, locale: UiLocale): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(locale === "en" ? "en-US" : "zh-CN");
}

function previewText(content: string, limit = 220): string {
  const normalized = String(content || "").replace(/\n{3,}/g, "\n\n").trim();
  if (!normalized) return "";
  if (normalized.length <= limit) return normalized;
  return `${normalized.slice(0, limit).trimEnd()}…`;
}

function splitFragments(text: string, limit = 6): string[] {
  return Array.from(
    new Set(
      String(text || "")
        .split(/[\n；;。！？!?、]/)
        .map((item) => item.trim())
        .filter((item) => item.length >= 4)
    )
  ).slice(0, limit);
}

function buildEvidenceItems(loadedCase: CaseRecord | null, caseText: string, locale: UiLocale): EvidenceItem[] {
  const source = [loadedCase?.evidenceNotes, loadedCase?.summary, caseText].filter(Boolean).join("\n");
  const fragments = splitFragments(source, 8);
  if (fragments.length) {
    return fragments.map((label, index) => ({ id: `e-${index}`, label }));
  }
  const fallback =
    locale === "en"
      ? ["Contract file", "Delivery records", "Chat logs", "Payment proof"]
      : ["合同文本", "交付记录", "聊天记录", "付款凭证"];
  return fallback.map((label, index) => ({ id: `e-fallback-${index}`, label }));
}

function buildIssueItems(loadedCase: CaseRecord | null, caseText: string, locale: UiLocale): string[] {
  const candidates = [
    ...splitFragments(loadedCase?.summary || "", 3),
    ...splitFragments(loadedCase?.plaintiffClaim || "", 3),
    ...splitFragments(loadedCase?.defendantDirection || "", 3),
    ...splitFragments(caseText, 3),
  ];
  const unique = Array.from(new Set(candidates)).slice(0, 4);
  if (unique.length) return unique;
  return locale === "en"
    ? ["Issue framing will appear here after materials are loaded."]
    : ["加载案情后，这里会展示本案争点摘要。"];
}

function readLocaleFromStorage(): UiLocale {
  if (typeof localStorage === "undefined") return "zh";
  return localStorage.getItem(LOCALE_STORAGE_KEY) === "en" ? "en" : "zh";
}

function readModelFromStorage(): string {
  if (typeof localStorage === "undefined") return MODEL_DEFAULT;
  return localStorage.getItem(MODEL_STORAGE_KEY)?.trim() || MODEL_DEFAULT;
}

function loadReviewArchiveIds(): boolean {
  try {
    const raw = localStorage.getItem(REVIEW_ARCHIVE_STORAGE_KEY);
    const latest = localStorage.getItem(REVIEW_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const arr = Array.isArray(parsed) ? parsed : [];
    return arr.length > 0 || Boolean(latest);
  } catch {
    return false;
  }
}

function persistReview(entry: ReviewSnapshot) {
  localStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify(entry));
  let prev: ReviewSnapshot[] = [];
  try {
    const raw = localStorage.getItem(REVIEW_ARCHIVE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    prev = Array.isArray(parsed) ? parsed : [];
  } catch {
    prev = [];
  }
  const next = [entry, ...prev.filter((item) => item?.id !== entry.id)]
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    .slice(0, 36);
  localStorage.setItem(REVIEW_ARCHIVE_STORAGE_KEY, JSON.stringify(next));
  fetch("/api/reviews", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: next }),
  }).catch(() => {});
}

function sideBadge(column: SeatKey, locale: UiLocale): string {
  if (locale === "en") {
    if (column === "plaintiff") return "Plaintiff";
    if (column === "defendant") return "Defendant";
    return "Judge";
  }
  if (column === "plaintiff") return "原告";
  if (column === "defendant") return "被告";
  return "法官";
}

function toneClasses(column: SeatKey, active: boolean): string {
  if (column === "plaintiff") {
    return active
      ? "border-[#8f2323]/45 bg-[linear-gradient(180deg,rgba(143,35,35,0.14),rgba(255,250,240,0.9))] shadow-[0_18px_40px_rgba(143,35,35,0.14)]"
      : "border-[#8f2323]/16 bg-[rgba(255,248,245,0.72)]";
  }
  if (column === "defendant") {
    return active
      ? "border-[#285943]/45 bg-[linear-gradient(180deg,rgba(40,89,67,0.14),rgba(255,250,240,0.9))] shadow-[0_18px_40px_rgba(40,89,67,0.14)]"
      : "border-[#285943]/16 bg-[rgba(245,251,248,0.72)]";
  }
  return active
    ? "border-[#a78342]/45 bg-[linear-gradient(180deg,rgba(167,131,66,0.18),rgba(255,250,240,0.9))] shadow-[0_18px_40px_rgba(167,131,66,0.14)]"
    : "border-[#a78342]/18 bg-[rgba(255,249,240,0.82)]";
}

function buildRoundScore(agent: AgentPayload | null, locale: UiLocale) {
  if (!agent) return [];
  const blocks = agent.blocks || {};
  const blockCount = Object.values(blocks).filter((value) => String(value || "").trim()).length;
  const ctxCount = Number(agent.prompts?.contextCount || 0);
  const promptTrace = agent.prompts?.systemPrompt || agent.prompts?.userPrompt ? 66 : 18;
  const evidencePresence = blocks.evidence ? 90 : 32;
  const attackPresence = blocks.attack ? 84 : 28;
  const responsePresence = blocks.response ? 84 : 28;
  const followUpPresence = blocks.followUp || blocks.stageNote || blocks.issueClose ? 88 : 36;
  const structureScore = Math.min(100, 24 + blockCount * 12);
  const contextScore = Math.min(100, promptTrace + ctxCount * 10);
  const pressureScore = Math.min(
    100,
    Math.round((evidencePresence + attackPresence + responsePresence + followUpPresence) / 4)
  );
  return locale === "en"
    ? [
        { label: "Structure", note: "How much of the five-block courtroom shape is present.", value: structureScore },
        { label: "Pressure", note: "How strongly this round pushes attack, rebuttal, and judicial follow-up.", value: pressureScore },
        { label: "Traceability", note: "How visible the prompt chain and inherited context remain.", value: contextScore },
      ]
    : [
        { label: "结构完整度", note: "是否形成主张、证据、攻击、回应、追问的法庭轮次形状。", value: structureScore },
        { label: "攻防强度", note: "是否体现证据支撑、攻击、回应与法官追问。", value: pressureScore },
        { label: "可追溯性", note: "本轮提示链与继承上下文是否足够可见。", value: contextScore },
      ];
}

function MetricBar({ label, note, value }: { label: string; note: string; value: number }) {
  return (
    <div className="rounded-[18px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.62)] px-4 py-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-[12px] font-bold text-ink">{label}</span>
        <span className="text-[11px] font-mono text-[#8f2323]">{value}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[rgba(167,131,66,0.12)]">
        <div
          className="h-full rounded-full bg-[linear-gradient(90deg,#a78342,#8f2323)]"
          style={{ width: `${value}%` }}
        />
      </div>
      <p className="mt-2 text-[11px] leading-5 text-muted">{note}</p>
    </div>
  );
}

function RoundBlock({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <section className="rounded-[18px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.72)] p-4">
      <div className="mb-2 flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${accent}`} aria-hidden />
        <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">{label}</h4>
      </div>
      <p className="whitespace-pre-wrap text-[13px] leading-6 text-ink">{value}</p>
    </section>
  );
}

function buildCaseTextFromFields(item: CaseRecord): string {
  const parts = [
    item.summary ? `【案情摘要】\n${item.summary}` : "",
    item.plaintiffClaim ? `【申请人请求】\n${item.plaintiffClaim}` : "",
    item.defendantDirection ? `【被申请人答辩方向】\n${item.defendantDirection}` : "",
    item.evidenceNotes ? `【证据材料】\n${item.evidenceNotes}` : "",
  ].filter(Boolean);
  return parts.join("\n\n").trim();
}

export default function CourtroomPage() {
  const { setActions } = useTopBarActions();
  const [searchParams] = useSearchParams();
  const caseIdParam = searchParams.get("caseId");

  const [locale, setLocale] = useState<UiLocale>(() => readLocaleFromStorage());
  const [model, setModel] = useState(() => readModelFromStorage());
  const [caseText, setCaseText] = useState("");
  const [loadedCase, setLoadedCase] = useState<CaseRecord | null>(null);
  const [caseLoadState, setCaseLoadState] = useState<"idle" | "loading" | "ok" | "notfound" | "error">("idle");
  const [growthStore, setGrowthStore] = useState<GrowthStore>(() => loadGrowthStore());
  const [running, setRunning] = useState(false);
  const [statusMessage, setStatusMessage] = useState("法庭待命中。请先确认卷宗与证据，再开始本轮模拟庭审。");
  const [statusTone, setStatusTone] = useState<"neutral" | "success" | "error">("neutral");
  const [currentPhaseOrder, setCurrentPhaseOrder] = useState(0);
  const [agents, setAgents] = useState<Record<string, AgentPayload>>({});
  const [cardPhase, setCardPhase] = useState<Record<string, CardPhase>>({});
  const [selectedAgentName, setSelectedAgentName] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<"dossier" | "growth" | "prompts" | "score">("dossier");
  const [hasArchive, setHasArchive] = useState(loadReviewArchiveIds);
  const [selectedEvidenceIds, setSelectedEvidenceIds] = useState<string[]>([]);

  const en = locale === "en";
  const samples = useMemo(() => (en ? samplesEn : samplesZh), [en]);

  useEffect(() => {
    setLocale(readLocaleFromStorage());
    setModel(readModelFromStorage());
  }, [searchParams]);

  useEffect(() => {
    if (!caseIdParam) {
      setLoadedCase(null);
      setCaseLoadState("idle");
      return;
    }

    setCaseLoadState("loading");
    fetch(`/api/cases?id=${encodeURIComponent(caseIdParam)}`)
      .then(async (response) => {
        if (response.status === 404) {
          setLoadedCase(null);
          setCaseLoadState("notfound");
          setStatusTone("error");
          setStatusMessage(en ? "Case not found for this link." : "未找到该案件，请重新从“我的纠纷”进入。");
          return;
        }
        if (!response.ok) throw new Error(String(response.status));
        const data = (await response.json()) as { item?: CaseRecord };
        if (!data.item?.id) throw new Error("invalid-case");
        setLoadedCase(data.item);
        setCaseText(String(data.item.caseText || buildCaseTextFromFields(data.item) || ""));
        setCaseLoadState("ok");
        setStatusTone("success");
        setStatusMessage(
          en ? `Case loaded: ${data.item.title || data.item.id}` : `已载入案件：${data.item.title || data.item.id}`
        );
      })
      .catch(() => {
        setLoadedCase(null);
        setCaseLoadState("error");
        setStatusTone("error");
        setStatusMessage(en ? "Failed to load case information." : "案件加载失败，请稍后重试。");
      });
  }, [caseIdParam, en]);

  const evidenceItems = useMemo(() => buildEvidenceItems(loadedCase, caseText, locale), [loadedCase, caseText, locale]);
  const issueItems = useMemo(() => buildIssueItems(loadedCase, caseText, locale), [loadedCase, caseText, locale]);

  useEffect(() => {
    setSelectedEvidenceIds(evidenceItems.slice(0, 2).map((item) => item.id));
  }, [evidenceItems]);

  const toggleEvidence = useCallback((id: string) => {
    setSelectedEvidenceIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }, []);

  useEffect(() => {
    const archiveTarget = caseIdParam ? `/review?caseId=${encodeURIComponent(caseIdParam)}` : "/review";
    setActions(
      <div className="flex items-center gap-2">
        <Link
          to="/settings"
          className="inline-flex items-center gap-2 rounded-full border border-[rgba(56,31,16,0.12)] bg-white/55 px-4 py-2 text-[12px] font-bold text-ink hover:bg-white"
        >
          <iconify-icon icon="lucide:settings-2" />
          {en ? "Settings" : "设置"}
        </Link>
        <Link
          to={archiveTarget}
          className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-[12px] font-bold text-white shadow-md hover:opacity-95"
        >
          <iconify-icon icon="lucide:archive" />
          {en ? "Archive" : "查看归档"}
        </Link>
      </div>
    );
    return () => setActions(null);
  }, [caseIdParam, en, setActions]);

  const cycleSample = useCallback(() => {
    const current = caseText.trim();
    let index = samples.indexOf(current);
    if (index < 0) index = -1;
    const next = index === -1 ? 0 : (index + 1) % samples.length;
    setCaseText(samples[next]);
    setLoadedCase(null);
    setCaseLoadState("idle");
    setStatusTone("neutral");
    setStatusMessage(en ? "Loaded a sample docket for a quick rehearsal." : "已载入一份示例卷宗，可直接开始模拟庭审。");
  }, [caseText, en, samples]);

  const runTrial = useCallback(async () => {
    const text = caseText.trim();
    const chosenModel = model.trim() || MODEL_DEFAULT;
    if (!text) {
      setStatusTone("error");
      setStatusMessage(en ? "Add case materials before starting the hearing." : "请先填写案件材料，再开始庭审。");
      return;
    }

    setRunning(true);
    setAgents({});
    setCardPhase(Object.fromEntries(plannedRounds.map((round) => [round.name, "placeholder" as CardPhase])));
    setSelectedAgentName(null);
    setInspectorTab("dossier");
    setCurrentPhaseOrder(0);
    setStatusTone("success");
    setStatusMessage(
      en
        ? "The courtroom is arranging the three-seat stage and issue lanes."
        : "法庭正在排布三席舞台、争点车道与本轮卷宗。"
    );

    try {
      const response = await fetch("/api/trial/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseText: text, model: chosenModel, locale }),
      });

      if (!response.ok || !response.body) {
        const raw = await response.text().catch(() => "");
        let message = "Request failed.";
        try {
          const data = raw ? JSON.parse(raw) : {};
          message = String((data as { error?: string }).error || message);
        } catch {
          message = raw || message;
        }
        throw new Error(message);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parsed = parseSseEvents(buffer);
        buffer = parsed.remaining;

        for (const item of parsed.events) {
          if (item.event === "summary") {
            setStatusTone("success");
            setStatusMessage(
              en
                ? "Six MVP phases are ready. The hearing will now advance seat by seat."
                : "六阶段庭审已就绪，接下来会按席位依次推进。"
            );
            continue;
          }

          if (item.event === "agent-start") {
            const data = item.data as AgentPayload;
            const meta = plannedRounds.find((round) => round.name === data.name);
            if (meta) setCurrentPhaseOrder(meta.order);
            setAgents((current) => ({
              ...current,
              [data.name]: {
                ...data,
                content: "",
              },
            }));
            setCardPhase((current) => ({ ...current, [data.name]: "streaming" }));
            setSelectedAgentName(data.name);
            setStatusTone("success");
            setStatusMessage(
              en
                ? `${data.name} is preparing this courtroom round.`
                : `${data.name} 正在生成本轮发言。`
            );
            continue;
          }

          if (item.event === "agent-delta") {
            const data = item.data as { name: string; chunk: string };
            setAgents((current) => {
              const existing = current[data.name];
              if (!existing) return current;
              return {
                ...current,
                [data.name]: {
                  ...existing,
                  content: `${existing.content || ""}${data.chunk || ""}`,
                },
              };
            });
            continue;
          }

          if (item.event === "agent-complete") {
            const data = item.data as AgentPayload;
            setAgents((current) => ({ ...current, [data.name]: data }));
            setCardPhase((current) => ({ ...current, [data.name]: "done" }));
            setSelectedAgentName(data.name);
            continue;
          }

          if (item.event === "complete") {
            const data = item.data as { agents?: TranscriptItem[]; structuredReview?: unknown };
            if (Array.isArray(data.agents)) {
              setGrowthStore((current) => recordGrowthSnapshot(data.agents!, current));
              const snapshot = buildReviewSnapshot(
                text,
                data.agents,
                chosenModel,
                data.structuredReview,
                caseIdParam || null,
                locale,
                MODEL_DEFAULT
              );
              persistReview(snapshot);
              setHasArchive(true);
            }
            setCurrentPhaseOrder(phaseDefinitions.length);
            setStatusTone("success");
            setStatusMessage(
              en ? "The hearing is complete and has been archived." : "本场庭审已结束，并已写入归档。"
            );
            continue;
          }

          if (item.event === "error") {
            const data = item.data as { error?: string };
            throw new Error(data.error || "Streaming request failed.");
          }
        }
      }
    } catch (error) {
      setStatusTone("error");
      setStatusMessage(String(error instanceof Error ? error.message : error));
    } finally {
      setRunning(false);
    }
  }, [caseIdParam, caseText, en, locale, model]);

  const phaseMeta = useMemo(() => {
    if (!currentPhaseOrder) {
      return {
        title: en ? "Awaiting hearing" : "等待开庭",
        hint: en
          ? "Load a docket, verify evidence, then start the six-phase adversarial hearing."
          : "先确认卷宗、争点与证据，再开始六阶段对抗式庭审。",
      };
    }
    const phase = phaseDefinitions.find((item) => item.order === currentPhaseOrder);
    if (!phase) {
      return {
        title: en ? "Hearing completed" : "庭审完成",
        hint: en
          ? "Use the right dossier to inspect the final round, growth snapshot, and prompt lineage."
          : "可在右侧卷宗查看最终轮次、成长快照与提示链。",
      };
    }
    return {
      title: en ? phase.phaseEn : phase.phase,
      hint: en ? phase.hintEn : phase.hint,
    };
  }, [currentPhaseOrder, en]);

  const phaseProgress = (Math.max(currentPhaseOrder, 0) / phaseDefinitions.length) * 100;
  const activeSeat: SeatKey | null =
    plannedRounds.find((round) => round.order === currentPhaseOrder)?.column || null;

  const rounds = useMemo(
    () =>
      plannedRounds.map((round) => ({
        ...round,
        agent: agents[round.name] || null,
        status: cardPhase[round.name] || "placeholder",
        active: currentPhaseOrder === round.order,
      })),
    [agents, cardPhase, currentPhaseOrder]
  );

  const selectedAgent =
    (selectedAgentName ? agents[selectedAgentName] : null) ||
    rounds.find((round) => round.status === "streaming")?.agent ||
    [...rounds].reverse().find((round) => round.agent)?.agent ||
    null;

  const selectedRound = selectedAgent
    ? rounds.find((round) => round.name === selectedAgent.name) || null
    : null;

  const selectedProfile = useMemo(() => {
    if (!selectedAgent) return null;
    if (selectedAgent.name.includes("Plaintiff")) return getProfileSnapshot("plaintiff", growthStore);
    if (selectedAgent.name.includes("Defendant")) return getProfileSnapshot("defendant", growthStore);
    return getProfileSnapshot("judge", growthStore);
  }, [growthStore, selectedAgent]);

  const scoreCards = useMemo(() => buildRoundScore(selectedAgent, locale), [selectedAgent, locale]);

  const statusStyles =
    statusTone === "success"
      ? { fg: "#285943", bg: "rgba(40,89,67,0.08)", border: "rgba(40,89,67,0.15)" }
      : statusTone === "error"
        ? { fg: "#8f2323", bg: "rgba(143,35,35,0.08)", border: "rgba(143,35,35,0.15)" }
        : { fg: "#6c5446", bg: "rgba(255,248,235,0.68)", border: "rgba(56,31,16,0.1)" };

  return (
    <div className="w-[calc(100%+2rem)] md:w-[calc(100%+3rem)] max-w-none -mx-4 md:-mx-6">
      <div className="grid gap-0 overflow-hidden rounded-[30px] border border-[rgba(56,31,16,0.1)] bg-[linear-gradient(180deg,rgba(255,250,242,0.95),rgba(246,236,222,0.86))] shadow-[var(--shadow)] lg:grid-cols-[312px_minmax(0,1fr)_380px]">
        <aside className="border-b border-[rgba(56,31,16,0.08)] bg-[rgba(248,241,230,0.82)] lg:border-r lg:border-b-0">
          <div className="flex h-full max-h-[min(90vh,980px)] flex-col">
            <div className="border-b border-[rgba(56,31,16,0.08)] px-5 py-5">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.22em] text-gold">
                {en ? "Docket & evidence" : "卷宗与证据"}
              </p>
              <h2 className="font-display text-[30px] font-bold leading-none text-ink">
                {en ? "Courtroom hall" : "庭审大厅"}
              </h2>
              <p className="mt-3 text-[13px] leading-6 text-muted">
                {en
                  ? "Left for docket control, center for the live three-seat stage, right for counsel dossier."
                  : "左侧处理卷宗与证据，中间是三席庭审舞台，右侧展开卷宗、成长与提示链。"}
              </p>
            </div>

            <div className="custom-scroll flex-1 space-y-5 overflow-y-auto px-5 py-5">
              <section className="rounded-[24px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.8)] p-4">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold">
                      {en ? "Case docket" : "案件 / 卷宗"}
                    </p>
                    <h3 className="mt-1 font-display text-[22px] font-bold text-ink">
                      {loadedCase?.title || (en ? "Unlinked hearing" : "未绑定案件")}
                    </h3>
                  </div>
                  {caseIdParam ? (
                    <span className="rounded-full border border-[rgba(56,31,16,0.1)] bg-white/60 px-3 py-1 text-[10px] font-mono text-muted">
                      {caseIdParam}
                    </span>
                  ) : null}
                </div>
                {caseLoadState === "loading" ? (
                  <p className="text-[12px] text-muted">{en ? "Loading case record…" : "正在加载案件记录…"}</p>
                ) : null}
                {loadedCase ? (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                      <div className="rounded-[18px] bg-[rgba(255,246,232,0.72)] p-3">
                        <div className="text-[10px] uppercase tracking-[0.16em] text-muted">
                          {en ? "Case type" : "案型"}
                        </div>
                        <div className="mt-1 text-[14px] font-bold text-ink">{loadedCase.caseType || "—"}</div>
                      </div>
                      <div className="rounded-[18px] bg-[rgba(255,246,232,0.72)] p-3">
                        <div className="text-[10px] uppercase tracking-[0.16em] text-muted">
                          {en ? "Created" : "创建时间"}
                        </div>
                        <div className="mt-1 text-[14px] font-bold text-ink">
                          {formatCaseDate(loadedCase.createdAt, locale)}
                        </div>
                      </div>
                    </div>
                    {loadedCase.summary ? (
                      <div className="rounded-[18px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,252,246,0.78)] p-3">
                        <div className="mb-1 text-[10px] uppercase tracking-[0.16em] text-muted">
                          {en ? "Summary" : "案情摘要"}
                        </div>
                        <p className="text-[13px] leading-6 text-ink">{loadedCase.summary}</p>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-[13px] leading-6 text-muted">
                    {en
                      ? "No case is linked yet. Paste materials below or enter from Matters to load structured fields."
                      : "当前没有绑定案件。你可以直接在下方粘贴案情，或从“我的纠纷”带着 caseId 进入。"}
                  </p>
                )}
              </section>

              <section className="rounded-[24px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.8)] p-4">
                <div className="mb-3 flex items-center gap-2">
                  <iconify-icon icon="lucide:scan-search" className="text-[18px] text-gold" />
                  <h3 className="font-display text-[22px] font-bold text-ink">
                    {en ? "Issue digest" : "争点速览"}
                  </h3>
                </div>
                <div className="space-y-2">
                  {issueItems.map((item, index) => (
                    <div
                      key={`${item}-${index}`}
                      className="rounded-[16px] border border-[rgba(167,131,66,0.18)] bg-[rgba(255,247,232,0.86)] px-3 py-3 text-[13px] leading-6 text-ink"
                    >
                      <span className="mr-2 font-mono text-[11px] text-gold">0{index + 1}</span>
                      {item}
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-[24px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.8)] p-4">
                <div className="mb-3 flex items-center gap-2">
                  <iconify-icon icon="lucide:paperclip" className="text-[18px] text-gold" />
                  <h3 className="font-display text-[22px] font-bold text-ink">
                    {en ? "Evidence selection" : "证据勾选"}
                  </h3>
                </div>
                <div className="space-y-2">
                  {evidenceItems.map((item) => {
                    const active = selectedEvidenceIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleEvidence(item.id)}
                        className={`flex w-full items-start gap-3 rounded-[16px] border px-3 py-3 text-left transition ${
                          active
                            ? "border-[#a78342]/35 bg-[rgba(167,131,66,0.1)]"
                            : "border-[rgba(56,31,16,0.08)] bg-[rgba(255,252,246,0.82)] hover:bg-[rgba(255,246,232,0.88)]"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                            active
                              ? "border-[#a78342] bg-[#a78342] text-white"
                              : "border-[rgba(56,31,16,0.18)] bg-white/80 text-transparent"
                          }`}
                          aria-hidden
                        >
                          •
                        </span>
                        <span className="text-[13px] leading-6 text-ink">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-[24px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.8)] p-4">
                <div className="mb-3 flex items-center gap-2">
                  <iconify-icon icon="lucide:file-pen-line" className="text-[18px] text-gold" />
                  <h3 className="font-display text-[22px] font-bold text-ink">
                    {en ? "Hearing payload" : "庭审输入"}
                  </h3>
                </div>
                <p className="mb-3 text-[12px] leading-6 text-muted">
                  {en
                    ? "This full text is sent to POST /api/trial/stream for the current run."
                    : "这里的全文会作为当前这场庭审发送给 POST /api/trial/stream。"}
                </p>
                <textarea
                  value={caseText}
                  onChange={(event) => setCaseText(event.target.value)}
                  placeholder={en ? "Paste or edit hearing materials…" : "粘贴或编辑本场庭审案情…"}
                  className="custom-scroll min-h-[180px] w-full resize-y rounded-[18px] border border-[rgba(56,31,16,0.1)] bg-[rgba(255,252,246,0.84)] px-4 py-3 text-[13px] leading-6 text-ink shadow-[inset_0_1px_2px_rgba(56,31,16,0.04)]"
                />
              </section>

              <section
                className="rounded-[22px] border px-4 py-4 text-[13px] leading-6"
                style={{
                  color: statusStyles.fg,
                  background: statusStyles.bg,
                  borderColor: statusStyles.border,
                }}
              >
                {statusMessage}
              </section>
            </div>

            <div className="space-y-2 border-t border-[rgba(56,31,16,0.08)] bg-[rgba(255,248,235,0.92)] px-5 py-4">
              <button
                type="button"
                disabled={running}
                onClick={cycleSample}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[rgba(56,31,16,0.12)] bg-white/60 px-4 py-3 text-[12px] font-bold text-ink hover:bg-white disabled:opacity-50"
              >
                <iconify-icon icon="lucide:files" />
                {en ? "Load sample docket" : "载入示例卷宗"}
              </button>
              <button
                type="button"
                disabled={running}
                onClick={() => void runTrial()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-4 py-3 text-[12px] font-bold text-white shadow-md hover:opacity-95 disabled:opacity-50"
              >
                <iconify-icon icon="lucide:play-circle" />
                {running ? (en ? "Hearing in progress…" : "庭审进行中…") : en ? "Start hearing" : "开始庭审"}
              </button>
              {hasArchive ? (
                <Link
                  to={caseIdParam ? `/review?caseId=${encodeURIComponent(caseIdParam)}` : "/review"}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#a78342]/28 bg-[#a78342]/10 px-4 py-3 text-[12px] font-bold text-[#8f2323] hover:bg-[#a78342]/14"
                >
                  <iconify-icon icon="lucide:archive" />
                  {en ? "Open archive" : "查看庭审归档"}
                </Link>
              ) : null}
            </div>
          </div>
        </aside>

        <main className="min-w-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.58),rgba(255,248,235,0.1)_38%),linear-gradient(180deg,rgba(255,250,245,0.82),rgba(244,234,220,0.72))]">
          <div className="custom-scroll flex max-h-[min(90vh,980px)] flex-col overflow-y-auto">
            <section className="border-b border-[rgba(56,31,16,0.08)] px-5 py-5 md:px-7">
              <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-gold">
                    {en ? "Live adversarial stage" : "实时对抗舞台"}
                  </p>
                  <h2 className="mt-2 font-display text-[34px] font-bold leading-none text-ink">{phaseMeta.title}</h2>
                </div>
                <p className="max-w-[540px] text-[14px] leading-7 text-muted">{phaseMeta.hint}</p>
              </div>

              <div className="rounded-[22px] border border-[rgba(167,131,66,0.18)] bg-[rgba(255,249,240,0.84)] p-4">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">
                    {en ? "Phase progress" : "阶段进度"}
                  </div>
                  <div className="text-[11px] font-mono text-[#8f2323]">
                    {Math.max(currentPhaseOrder, 0)} / {phaseDefinitions.length}
                  </div>
                </div>
                <div className="mb-4 h-2 overflow-hidden rounded-full bg-[rgba(167,131,66,0.12)]">
                  <div
                    className="h-full rounded-full bg-[linear-gradient(90deg,#a78342,#8f2323)] transition-all duration-300"
                    style={{ width: `${phaseProgress}%` }}
                  />
                </div>
                <div className="grid gap-2 md:grid-cols-3 xl:grid-cols-6">
                  {phaseDefinitions.map((phase) => {
                    const active = currentPhaseOrder === phase.order;
                    const done = currentPhaseOrder > phase.order;
                    return (
                      <div
                        key={phase.order}
                        className={`rounded-[16px] border px-3 py-3 transition ${
                          active
                            ? "border-[#a78342]/45 bg-[rgba(167,131,66,0.12)] shadow-[0_8px_20px_rgba(167,131,66,0.12)]"
                            : done
                              ? "border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.88)]"
                              : "border-[rgba(56,31,16,0.06)] bg-[rgba(255,255,255,0.55)] opacity-75"
                        }`}
                      >
                        <div className="mb-1 text-[10px] font-mono text-gold">0{phase.order}</div>
                        <div className="text-[12px] font-bold text-ink">{en ? phase.phaseEn : phase.phase}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="border-b border-[rgba(56,31,16,0.08)] px-5 py-5 md:px-7">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold">
                    {en ? "Three-seat courtroom" : "三席法庭"}
                  </p>
                  <h3 className="mt-1 font-display text-[28px] font-bold text-ink">
                    {en ? "Courtroom stage" : "庭审舞台"}
                  </h3>
                </div>
                <div className="rounded-full border border-[rgba(56,31,16,0.08)] bg-white/65 px-4 py-2 text-[11px] text-muted">
                  {activeSeat
                    ? `${en ? "Active seat" : "当前席位"} · ${seatCopy[activeSeat][locale].title}`
                    : en
                      ? "Ready for hearing"
                      : "待开庭"}
                </div>
              </div>

              <div className="grid gap-4 xl:grid-cols-3">
                {(["plaintiff", "bench", "defendant"] as SeatKey[]).map((seat) => {
                  const active = activeSeat === seat;
                  const copy = seatCopy[seat][locale];
                  return (
                    <article
                      key={seat}
                      className={`rounded-[28px] border px-5 py-5 transition ${toneClasses(seat, active)}`}
                    >
                      <div className="mb-4 flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted">{copy.role}</p>
                          <h4 className="mt-2 font-display text-[26px] font-bold text-ink">{copy.title}</h4>
                        </div>
                        <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(56,31,16,0.08)] bg-white/70 text-[18px] text-ink">
                          <iconify-icon icon={copy.icon} />
                        </span>
                      </div>
                      <p className="text-[13px] leading-6 text-muted">{copy.note}</p>
                      <div className="mt-5 flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            active ? "bg-[#8f2323] shadow-[0_0_0_6px_rgba(143,35,35,0.14)]" : "bg-[rgba(56,31,16,0.16)]"
                          }`}
                        />
                        <span className="text-[12px] font-bold text-ink">
                          {active ? (en ? "Current speaker side" : "当前重点席位") : en ? "Standby" : "待命"}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            <section className="px-5 py-5 md:px-7">
              <div className="mb-5 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold">
                    {en ? "Round stream" : "轮次卡片流"}
                  </p>
                  <h3 className="mt-1 font-display text-[28px] font-bold text-ink">
                    {en ? "Structured hearing rounds" : "结构化庭审轮次"}
                  </h3>
                </div>
                <div className="text-[11px] text-muted">
                  {en ? "Five-block courtroom cards" : "按“主张 / 证据 / 攻击 / 回应 / 追问”展开"}
                </div>
              </div>

              <div className="space-y-4 pb-6">
                {rounds.map((round) => {
                  const accent =
                    round.column === "plaintiff"
                      ? "bg-[#8f2323]"
                      : round.column === "defendant"
                        ? "bg-[#285943]"
                        : "bg-[#a78342]";
                  const selected = selectedAgent?.name === round.name;
                  const cardTone = toneClasses(round.column, round.active || selected);
                  const hasBlocks = Boolean(
                    round.agent?.blocks &&
                      Object.values(round.agent.blocks).some((value) => String(value || "").trim())
                  );
                  return (
                    <article
                      key={round.name}
                      className={`rounded-[28px] border p-5 transition ${cardTone} ${
                        round.status === "streaming" ? "animate-pulse" : ""
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => round.agent && setSelectedAgentName(round.name)}
                        className="block w-full text-left"
                      >
                        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="mb-2 flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11px] text-gold">/{String(round.order).padStart(2, "0")}</span>
                              <span className="rounded-full border border-[rgba(56,31,16,0.1)] bg-white/70 px-3 py-1 text-[10px] font-bold uppercase text-muted">
                                {sideBadge(round.column, locale)}
                              </span>
                              <span className="rounded-full border border-[rgba(56,31,16,0.08)] bg-white/70 px-3 py-1 text-[10px] text-muted">
                                {round.phase}
                              </span>
                            </div>
                            <h4 className="font-display text-[26px] font-bold text-ink">{round.name}</h4>
                            <p className="mt-2 max-w-[680px] text-[13px] leading-6 text-muted">{round.role}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {round.status === "streaming" ? (
                              <span className="rounded-full border border-[#8f2323]/20 bg-[#8f2323]/10 px-3 py-1 text-[10px] font-bold uppercase text-[#8f2323]">
                                {en ? "Live" : "直播中"}
                              </span>
                            ) : round.agent ? (
                              <span className="rounded-full border border-[#285943]/20 bg-[#285943]/10 px-3 py-1 text-[10px] font-bold uppercase text-[#285943]">
                                {en ? "Done" : "已完成"}
                              </span>
                            ) : (
                              <span className="rounded-full border border-[rgba(56,31,16,0.08)] bg-white/65 px-3 py-1 text-[10px] font-bold uppercase text-muted">
                                {en ? "Pending" : "待执行"}
                              </span>
                            )}
                          </div>
                        </div>

                        {round.status === "placeholder" && !round.agent ? (
                          <div className="grid gap-3 md:grid-cols-2">
                            {[1, 2, 3, 4].map((index) => (
                              <div
                                key={index}
                                className="h-[92px] rounded-[18px] border border-dashed border-[rgba(56,31,16,0.08)] bg-white/35"
                              />
                            ))}
                          </div>
                        ) : hasBlocks && round.agent ? (
                          <div className="grid gap-3 xl:grid-cols-2">
                            {Object.entries(roundLabels).map(([key, label]) => {
                              const value = String(round.agent?.blocks?.[key] || "").trim();
                              if (!value) return null;
                              return (
                                <RoundBlock
                                  key={`${round.name}-${key}`}
                                  label={label}
                                  value={value}
                                  accent={accent}
                                />
                              );
                            })}
                          </div>
                        ) : round.agent ? (
                          <div className="rounded-[18px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,252,246,0.84)] p-4 text-[14px] leading-7 text-ink whitespace-pre-wrap">
                            {previewText(round.agent.content, 520)}
                          </div>
                        ) : null}
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        </main>

        <aside className="border-t border-[rgba(56,31,16,0.08)] bg-[rgba(246,239,228,0.86)] lg:border-l lg:border-t-0">
          <div className="flex h-full max-h-[min(90vh,980px)] flex-col">
            <div className="border-b border-[rgba(56,31,16,0.08)] px-5 py-5">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.22em] text-gold">
                {en ? "Counsel dossier" : "右侧卷宗"}
              </p>
              <h2 className="font-display text-[30px] font-bold leading-none text-ink">
                {selectedRound?.name || (en ? "Select a round" : "选择轮次")}
              </h2>
              <p className="mt-3 text-[13px] leading-6 text-muted">
                {en
                  ? "Inspect dossier, growth snapshot, prompt lineage, and reading scores for the selected round."
                  : "查看所选轮次的卷宗、成长快照、提示链和阅读辅助评分。"}
              </p>
            </div>
            <div className="border-b border-[rgba(56,31,16,0.08)] px-5 py-4">
              <div className="grid grid-cols-2 gap-2">
                {[
                  ["dossier", en ? "Dossier" : "卷宗"],
                  ["growth", en ? "Growth" : "成长"],
                  ["prompts", en ? "Prompt chain" : "提示链"],
                  ["score", en ? "Scoring" : "评分"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    disabled={!selectedAgent}
                    onClick={() => setInspectorTab(key as "dossier" | "growth" | "prompts" | "score")}
                    className={`rounded-[16px] border px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.12em] transition ${
                      inspectorTab === key
                        ? "border-[#8f2323]/18 bg-[#8f2323]/10 text-[#8f2323]"
                        : "border-[rgba(56,31,16,0.08)] bg-white/55 text-muted hover:bg-white"
                    } disabled:opacity-40`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="custom-scroll flex-1 overflow-y-auto px-5 py-5">
              {!selectedAgent ? (
                <div className="flex h-full flex-col items-center justify-center rounded-[26px] border border-dashed border-[rgba(56,31,16,0.12)] bg-[rgba(255,250,240,0.55)] px-6 py-12 text-center">
                  <iconify-icon icon="lucide:scroll-text" className="mb-4 text-[44px] text-gold" />
                  <p className="text-[14px] leading-7 text-muted">
                    {en
                      ? "Start the hearing or click any round card to inspect the selected counsel dossier."
                      : "开始庭审，或点击任一轮次卡片查看对应席位的卷宗。"}
                  </p>
                </div>
              ) : inspectorTab === "dossier" ? (
                <div className="space-y-4">
                  <div className="rounded-[24px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.8)] p-4">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-[rgba(56,31,16,0.08)] bg-white/70 px-3 py-1 text-[10px] font-bold uppercase text-muted">
                        {selectedAgent.phase}
                      </span>
                      <span className="rounded-full border border-[rgba(56,31,16,0.08)] bg-white/70 px-3 py-1 text-[10px] font-mono text-muted">
                        {selectedAgent.model || model}
                      </span>
                    </div>
                    <p className="text-[14px] leading-7 text-ink">{selectedAgent.role}</p>
                  </div>

                  {selectedAgent.blocks &&
                  Object.values(selectedAgent.blocks).some((value) => String(value || "").trim()) ? (
                    <div className="grid gap-3">
                      {Object.entries(roundLabels).map(([key, label]) => {
                        const value = String(selectedAgent.blocks?.[key] || "").trim();
                        if (!value) return null;
                        return (
                          <RoundBlock
                            key={`inspector-${key}`}
                            label={label}
                            value={value}
                            accent={
                              selectedRound?.column === "defendant"
                                ? "bg-[#285943]"
                                : selectedRound?.column === "plaintiff"
                                  ? "bg-[#8f2323]"
                                  : "bg-[#a78342]"
                            }
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-[24px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.8)] p-4">
                      <pre className="whitespace-pre-wrap text-[13px] leading-7 text-ink">
                        {selectedAgent.content || (en ? "No content yet." : "暂时还没有内容。")}
                      </pre>
                    </div>
                  )}

                  {loadedCase ? (
                    <div className="rounded-[24px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.8)] p-4">
                      <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-gold">
                        {en ? "Linked case fields" : "关联案件字段"}
                      </div>
                      <div className="space-y-3 text-[13px] leading-6 text-ink">
                        {loadedCase.plaintiffClaim ? (
                          <div>
                            <div className="text-[11px] font-bold text-muted">
                              {en ? "Plaintiff claim" : "申请人请求"}
                            </div>
                            <p>{loadedCase.plaintiffClaim}</p>
                          </div>
                        ) : null}
                        {loadedCase.defendantDirection ? (
                          <div>
                            <div className="text-[11px] font-bold text-muted">
                              {en ? "Defendant direction" : "被申请人答辩方向"}
                            </div>
                            <p>{loadedCase.defendantDirection}</p>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : inspectorTab === "growth" ? (
                selectedProfile ? (
                  <div className="space-y-4">
                    <div className="rounded-[24px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.8)] p-4">
                      <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-gold">
                        {en ? "Version" : "当前版本"}
                      </div>
                      <h3 className="font-display text-[28px] font-bold text-ink">{selectedProfile.version}</h3>
                      <p className="mt-3 text-[13px] leading-6 text-muted">{selectedProfile.specialty}</p>
                    </div>
                    <div className="rounded-[24px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.8)] p-4">
                      <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-gold">
                        {en ? "Latest reason" : "最近胜因 / 败因"}
                      </div>
                      <p className="text-[13px] leading-6 text-ink">{selectedProfile.latestReason}</p>
                    </div>
                    <div className="rounded-[24px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.8)] p-4">
                      <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-gold">
                        {en ? "Tactics" : "策略沉淀"}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {selectedProfile.tactics.map((item, index) => (
                          <span
                            key={`${item}-${index}`}
                            className="rounded-full border border-[rgba(167,131,66,0.24)] bg-[rgba(167,131,66,0.1)] px-3 py-1.5 text-[11px] font-bold text-[#8f2323]"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : null
              ) : inspectorTab === "prompts" ? (
                <div className="space-y-4">
                  <div className="rounded-[24px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.8)] p-4">
                    <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-gold">
                      {en ? "Context lineage" : "上下文继承"}
                    </div>
                    {(selectedAgent.prompts?.contextSources || []).length ? (
                      <div className="flex flex-wrap gap-2">
                        {selectedAgent.prompts?.contextSources?.map((source, index) => (
                          <span
                            key={`${source}-${index}`}
                            className="rounded-full border border-[rgba(56,31,16,0.08)] bg-white/75 px-3 py-1 text-[11px] font-mono text-muted"
                          >
                            {source}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[13px] leading-6 text-muted">
                        {en ? "This round started without inherited context." : "本轮没有继承上轮上下文。"}
                      </p>
                    )}
                  </div>
                  <div className="rounded-[24px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.8)] p-4">
                    <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-gold">System prompt</div>
                    <pre className="custom-scroll max-h-[260px] overflow-auto whitespace-pre-wrap rounded-[18px] bg-[rgba(38,23,15,0.04)] p-4 text-[12px] leading-6 text-ink">
                      {selectedAgent.prompts?.systemPrompt || (en ? "No system prompt." : "暂无系统提示词。")}
                    </pre>
                  </div>
                  <div className="rounded-[24px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.8)] p-4">
                    <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-gold">User prompt</div>
                    <pre className="custom-scroll max-h-[260px] overflow-auto whitespace-pre-wrap rounded-[18px] bg-[rgba(38,23,15,0.04)] p-4 text-[12px] leading-6 text-ink">
                      {selectedAgent.prompts?.userPrompt || (en ? "No user prompt." : "暂无用户提示词。")}
                    </pre>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-[24px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.8)] p-4">
                    <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-gold">
                      {en ? "Reading aid only" : "仅作阅读辅助"}
                    </div>
                    <p className="text-[13px] leading-6 text-muted">
                      {en
                        ? "These scores are inferred from the visible blocks and prompt lineage, not from any formal model evaluation."
                        : "这些分数只是根据当前卡片结构和提示链做的阅读辅助，不代表正式模型评测。"}
                    </p>
                  </div>
                  {scoreCards.map((item) => (
                    <MetricBar key={item.label} label={item.label} note={item.note} value={item.value} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
