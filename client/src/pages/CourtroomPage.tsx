import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useTopBarActions } from "../context/topBarActions";
import {
  MODEL_DEFAULT,
  phaseDefinitions,
  plannedRounds,
  readLocaleFromStorage,
  readModelFromStorage,
  REVIEW_ARCHIVE_STORAGE_KEY,
  REVIEW_STORAGE_KEY,
  samplesEn,
  samplesZh,
} from "../lib/courtroomConstants";
import { getProfileSnapshot, loadGrowthStore, recordGrowthSnapshot, type GrowthStore } from "../lib/courtroomGrowth";
import { buildReviewSnapshot, type ReviewSnapshot, type TranscriptItem, type UiLocale } from "../lib/reviewSnapshot";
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

/** 与 `docs/data-model.md` Case、`GET /api/cases?id=` 对齐 */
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

function formatCaseDate(iso: string, zh: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(zh ? "zh-CN" : "en-US");
}

function sideBadge(column: "plaintiff" | "bench" | "defendant", zh: boolean): string {
  if (column === "plaintiff") return zh ? "原告方" : "Plaintiff";
  if (column === "defendant") return zh ? "被告方" : "Defendant";
  return zh ? "法官" : "Judge";
}

function CaseFieldBlock({ label, value }: { label: string; value: string }) {
  const v = String(value || "").trim();
  if (!v) return null;
  return (
    <div className="rounded-[16px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,248,235,0.45)] p-3">
      <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#a78342] mb-1.5">{label}</div>
      <div className="text-[13px] leading-6 text-[#26170f] whitespace-pre-wrap">{v}</div>
    </div>
  );
}

function getPreviewText(content: string): string {
  const normalized = String(content || "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!normalized) return "";
  const preview = normalized.slice(0, 220);
  return normalized.length > 220 ? `${preview.trimEnd()}...` : preview;
}

function getToneClass(agentName: string, verdict?: boolean): string {
  if (verdict) return "tone-bench tone-verdict";
  if (agentName.includes("Plaintiff")) return "tone-plaintiff";
  if (agentName.includes("Defendant")) return "tone-defendant";
  return "tone-bench";
}

function RoundBlocks({ blocks }: { blocks: Record<string, string | undefined> | undefined }) {
  if (!blocks) return null;
  const core: [string, string | undefined][] = [
    ["主张", blocks.claim],
    ["证据", blocks.evidence],
    ["攻击点", blocks.attack],
    ["回应点", blocks.response],
  ];
  const extra: [string, string | undefined][] = [
    ["追问", blocks.followUp],
    ["阶段性判断", blocks.stageNote],
    ["争点收束", blocks.issueClose],
  ];
  return (
    <div className="round-blocks-grid">
      {core.map(([label, val]) =>
        val ? (
          <section key={label} className="round-block">
            <div className="round-block-label">{label}</div>
            <div className="round-block-body whitespace-pre-wrap">{val}</div>
          </section>
        ) : null
      )}
      {extra.map(([label, val]) =>
        val ? (
          <section key={label} className="round-block round-block--judge">
            <div className="round-block-label">{label}</div>
            <div className="round-block-body whitespace-pre-wrap">{val}</div>
          </section>
        ) : null
      )}
    </div>
  );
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
  const next = [entry, ...prev.filter((x) => x?.id !== entry.id)]
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    .slice(0, 36);
  localStorage.setItem(REVIEW_ARCHIVE_STORAGE_KEY, JSON.stringify(next));
  fetch("/api/reviews", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: next }),
  }).catch(() => {});
}

export default function CourtroomPage() {
  const { setActions } = useTopBarActions();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const caseIdParam = searchParams.get("caseId");

  const [locale, setLocale] = useState<UiLocale>(() => readLocaleFromStorage());
  const [model, setModel] = useState(() => readModelFromStorage());
  const [caseText, setCaseText] = useState("");
  const [courtCaseId, setCourtCaseId] = useState<string | null>(caseIdParam);
  const [loadedCase, setLoadedCase] = useState<CaseRecord | null>(null);
  const [caseLoadState, setCaseLoadState] = useState<"idle" | "loading" | "ok" | "notfound" | "error">("idle");
  const [growthStore, setGrowthStore] = useState<GrowthStore>(() => loadGrowthStore());
  const [running, setRunning] = useState(false);
  const [statusMessage, setStatusMessage] = useState("法庭待命中。点击「开始庭审」后，原告与被告会围绕同一争点依次攻防，法官最后归纳裁判方向。");
  const [statusTone, setStatusTone] = useState<"neutral" | "success" | "error">("neutral");
  const [currentPhaseOrder, setCurrentPhaseOrder] = useState(0);
  const [agents, setAgents] = useState<Record<string, AgentPayload>>({});
  const [cardPhase, setCardPhase] = useState<Record<string, CardPhase>>({});
  const [boardStarted, setBoardStarted] = useState(false);
  const [selectedAgentName, setSelectedAgentName] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<"dossier" | "growth" | "prompt-chain">("dossier");
  const [hasArchive, setHasArchive] = useState(loadReviewArchiveIds);

  const en = locale === "en";

  const samples = useMemo(() => (en ? samplesEn : samplesZh), [en]);

  useEffect(() => {
    const id = searchParams.get("caseId");
    if (id) setCourtCaseId(id);
  }, [searchParams]);

  useEffect(() => {
    const caseId = searchParams.get("caseId");
    if (!caseId) {
      setLoadedCase(null);
      setCaseLoadState("idle");
      return;
    }
    setCaseLoadState("loading");
    fetch(`/api/cases?id=${encodeURIComponent(caseId)}`)
      .then(async (r) => {
        if (r.status === 404) {
          setLoadedCase(null);
          setCaseLoadState("notfound");
          setStatusMessage(en ? "Case not found for this id." : "未找到该 caseId 对应的案件。");
          setStatusTone("error");
          return;
        }
        if (!r.ok) throw new Error(String(r.status));
        const data = (await r.json()) as { item?: CaseRecord };
        const item = data?.item;
        if (!item?.id) {
          setLoadedCase(null);
          setCaseLoadState("error");
          return;
        }
        setLoadedCase(item);
        setCaseLoadState("ok");
        setCaseText(String(item.caseText || ""));
        setStatusMessage(en ? `Loaded case: ${item.title || item.id}` : `已载入案件：${item.title || item.id}`);
        setStatusTone("success");
      })
      .catch(() => {
        setLoadedCase(null);
        setCaseLoadState("error");
        setStatusMessage(en ? "Failed to load case." : "案件加载失败，请稍后重试。");
        setStatusTone("error");
      });
  }, [searchParams, en]);

  useEffect(() => {
    document.documentElement.lang = locale === "en" ? "en" : "zh-CN";
  }, [locale]);

  useEffect(() => {
    if (location.pathname !== "/courtroom") return;
    setLocale(readLocaleFromStorage());
    setModel(readModelFromStorage());
  }, [location.pathname]);

  const getPhaseTitle = useCallback(
    (order: number) => {
      const d = phaseDefinitions.find((p) => p.order === order);
      if (!d) return "";
      return en ? d.phaseEn : d.phase;
    },
    [en]
  );

  const getPhaseHint = useCallback(
    (order: number) => {
      const d = phaseDefinitions.find((p) => p.order === order);
      if (!d) return "";
      return en ? d.hintEn : d.hint;
    },
    [en]
  );

  const phaseMeta = useMemo(() => {
    if (!currentPhaseOrder) {
      return {
        title: en ? "Awaiting Hearing" : "等待开庭",
        hint: en
          ? "Labor-style sequence: opening → defense → issues → evidence → legal debate → bench ruling (simulated). One column, in order."
          : "劳动仲裁式流程：原告主张 → 被告答辩 → 争点确认 → 举证质证 → 法律辩论 → 法官裁判（模拟）。下方单列按序推进，不再分三列占位。",
      };
    }
    const phase = phaseDefinitions.find((p) => p.order === currentPhaseOrder);
    if (!phase) {
      return {
        title: en ? "Hearing Complete" : "庭审完成",
        hint: en
          ? "All adversarial rounds have finished. Use the right dossier tabs to inspect output, growth, and prompt lineage."
          : "本场攻防、法官归纳和成长快照已经归档，可在右侧卷宗中回看。",
      };
    }
    return { title: getPhaseTitle(phase.order), hint: getPhaseHint(phase.order) };
  }, [currentPhaseOrder, en, getPhaseHint, getPhaseTitle]);

  const phaseBarPct = (Math.max(currentPhaseOrder, 0) / phaseDefinitions.length) * 100;

  const cycleSample = useCallback(() => {
    const cur = caseText.trim();
    let idx = samples.indexOf(cur);
    if (idx < 0) idx = -1;
    const next = idx === -1 ? 0 : (idx + 1) % samples.length;
    setCaseText(samples[next]);
  }, [caseText, samples]);

  const runTrial = useCallback(async () => {
    const text = caseText.trim();
    const m = model.trim() || MODEL_DEFAULT;
    if (!text) {
      setStatusTone("error");
      setStatusMessage(en ? "Please add case materials before starting the hearing." : "请先填写案件材料。");
      return;
    }

    setRunning(true);
    setBoardStarted(true);
    setAgents({});
    setCardPhase(
      Object.fromEntries(plannedRounds.map((r) => [r.name, "placeholder" as CardPhase]))
    );
    setSelectedAgentName(null);
    setInspectorTab("dossier");
    setCurrentPhaseOrder(0);
    setStatusTone("success");
    setStatusMessage(
      en
        ? "The courtroom is arranging issue lanes. Plaintiff and defendant desks are now on standby."
        : "法庭正在编排争点车道，原被告席已待命。"
    );

    try {
      const response = await fetch("/api/trial/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseText: text, model: m, locale }),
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
            const data = item.data as { totalAgents?: number };
            setStatusMessage(
              en
                ? `Connected ${data.totalAgents || 6} hearing phases (MVP). Stream ready.`
                : `已连接 ${data.totalAgents || 6} 个庭审阶段（MVP 六阶段）。流式输出已就绪。`
            );
            setStatusTone("success");
          }

          if (item.event === "agent-start") {
            const data = item.data as AgentPayload;
            const meta = plannedRounds.find((r) => r.name === data.name);
            if (meta) {
              setCurrentPhaseOrder(meta.order);
            }
            setAgents((prev) => ({
              ...prev,
              [data.name]: {
                ...data,
                content: "",
              },
            }));
            setCardPhase((prev) => ({ ...prev, [data.name]: "streaming" }));
            setSelectedAgentName(data.name);
            setStatusMessage(
              en
                ? `${data.name} is drafting this round.`
                : `${data.name} 正在撰写本轮输出。`
            );
          }

          if (item.event === "agent-delta") {
            const data = item.data as { name: string; chunk: string };
            setAgents((prev) => {
              const cur = prev[data.name];
              if (!cur) return prev;
              return {
                ...prev,
                [data.name]: {
                  ...cur,
                  content: (cur.content || "") + (data.chunk || ""),
                },
              };
            });
          }

          if (item.event === "agent-complete") {
            const data = item.data as AgentPayload;
            setAgents((prev) => ({ ...prev, [data.name]: data }));
            setCardPhase((prev) => ({ ...prev, [data.name]: "done" }));
            if (selectedAgentName === data.name) {
              /* inspector updates via agents state */
            }
          }

          if (item.event === "complete") {
            const data = item.data as {
              agents?: TranscriptItem[];
              structuredReview?: unknown;
            };
            if (Array.isArray(data.agents)) {
              setGrowthStore((prev) => recordGrowthSnapshot(data.agents!, prev));
              const snap = buildReviewSnapshot(
                text,
                data.agents,
                m,
                data.structuredReview,
                courtCaseId,
                locale,
                MODEL_DEFAULT
              );
              persistReview(snap);
              setHasArchive(true);
            }
            setCurrentPhaseOrder(phaseDefinitions.length);
            setStatusMessage(
              en
                ? "The hearing is complete. Review archive updated."
                : "庭审已结束，归档已更新。"
            );
            setStatusTone("success");
          }

          if (item.event === "error") {
            const data = item.data as { error?: string };
            throw new Error(data.error || "Streaming request failed.");
          }
        }
      }
    } catch (e) {
      setStatusTone("error");
      setStatusMessage(String(e instanceof Error ? e.message : e));
    } finally {
      setRunning(false);
    }
  }, [caseText, courtCaseId, en, locale, model]);

  useEffect(() => {
    setActions(null);
    return () => setActions(null);
  }, [setActions]);

  const selectedAgent = selectedAgentName ? agents[selectedAgentName] : null;

  const profileForInspector = useCallback(
    (agentName: string) => {
      if (agentName.includes("Plaintiff")) return getProfileSnapshot("plaintiff", growthStore);
      if (agentName.includes("Defendant")) return getProfileSnapshot("defendant", growthStore);
      return getProfileSnapshot("judge", growthStore);
    },
    [growthStore]
  );

  const statusStyles =
    statusTone === "success"
      ? { fg: "#285943", bg: "rgba(40,89,67,0.06)", border: "rgba(40,89,67,0.12)" }
      : statusTone === "error"
        ? { fg: "#8f2323", bg: "rgba(143,35,35,0.06)", border: "rgba(143,35,35,0.12)" }
        : { fg: "#6c5446", bg: "rgba(255,244,228,0.55)", border: "rgba(56,31,16,0.08)" };

  const hasCompletedHearing = growthStore.plaintiff.totalHearings > 0;

  return (
    <div className="flex flex-col gap-0 min-h-0 -mx-6 md:-mx-8 w-[calc(100%+3rem)] md:w-[calc(100%+4rem)] max-w-none">
      <div className="flex flex-col lg:flex-row min-h-[min(88vh,960px)] border border-[rgba(56,31,16,0.1)] rounded-[24px] overflow-hidden bg-[rgba(255,240,220,0.42)] shadow-[var(--shadow)]">
        <aside className="w-full lg:w-[min(100%,320px)] xl:w-[340px] shrink-0 border-b lg:border-b-0 lg:border-r border-[rgba(56,31,16,0.08)] bg-[rgba(242,236,223,0.38)] flex flex-col min-h-0 lg:max-h-[min(92vh,960px)] lg:sticky lg:top-3">
          <div className="p-4 sm:p-5 space-y-4 flex-1 overflow-y-auto custom-scroll min-h-0">
            <div className="px-0.5">
              <h2 className="font-display text-2xl font-bold text-[#26170f] border-b border-[#a78342]/35 pb-2 mb-1">{en ? "Case docket" : "案件卷宗"}</h2>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a78342] mt-2">
                {en ? "Case fields (data) + stream payload" : "案件字段（数据）与送入流式庭审的案情全文"}
              </p>
            </div>

            {courtCaseId && caseLoadState === "loading" ? (
              <p className="text-[12px] text-[#6c5446]">{en ? "Loading case…" : "正在加载案件…"}</p>
            ) : null}
            {courtCaseId && caseLoadState === "notfound" ? (
              <p className="text-[12px] text-[#8f2323]">{en ? "Invalid case link. Paste materials below or pick a case in Matters." : "案件不存在。请直接在下方粘贴案情，或从「我的纠纷」选择案件。"}</p>
            ) : null}

            {loadedCase && caseLoadState === "ok" ? (
              <details className="parchment-card rounded-[20px] p-4 group">
                <summary className="cursor-pointer list-none font-display text-base font-bold text-[#26170f] flex items-center justify-between gap-2">
                  <span>{en ? "Linked case (fields)" : "关联案件与结构化字段"}</span>
                  <span className="text-[10px] text-[#a78342] font-bold uppercase group-open:hidden">{en ? "Expand" : "展开"}</span>
                  <span className="text-[10px] text-[#a78342] font-bold uppercase hidden group-open:inline">{en ? "Collapse" : "收起"}</span>
                </summary>
                <div className="mt-3 space-y-3 pt-2 border-t border-[rgba(167,131,66,0.2)]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-display text-[15px] font-bold text-[#26170f] leading-tight">{loadedCase.title || loadedCase.id}</div>
                      <div className="text-[11px] text-[#6c5446] mt-1">
                        {loadedCase.caseType}
                        {loadedCase.createdAt ? (
                          <span className="ml-2 opacity-80">{formatCaseDate(loadedCase.createdAt, !en)}</span>
                        ) : null}
                      </div>
                      <div className="text-[10px] font-mono text-[#6c5446] mt-1 break-all">caseId: {loadedCase.id}</div>
                    </div>
                    <Link
                      to={`/matters?tab=cases&caseId=${encodeURIComponent(loadedCase.id)}`}
                      className="shrink-0 text-[10px] font-bold uppercase px-2.5 py-1 rounded-full border border-[rgba(56,31,16,0.12)] bg-[rgba(255,248,235,0.6)] hover:bg-[rgba(255,240,220,0.85)]"
                    >
                      {en ? "Edit" : "编辑"}
                    </Link>
                  </div>
                  <div className="space-y-2">
                    <CaseFieldBlock label={en ? "Summary" : "案情摘要"} value={loadedCase.summary} />
                    <CaseFieldBlock label={en ? "Plaintiff claim" : "原告诉求"} value={loadedCase.plaintiffClaim} />
                    <CaseFieldBlock label={en ? "Defendant direction" : "被告答辩方向"} value={loadedCase.defendantDirection} />
                    <CaseFieldBlock label={en ? "Evidence notes" : "证据材料摘要"} value={loadedCase.evidenceNotes} />
                  </div>
                  {!loadedCase.summary?.trim() &&
                  !loadedCase.plaintiffClaim?.trim() &&
                  !loadedCase.defendantDirection?.trim() &&
                  !loadedCase.evidenceNotes?.trim() ? (
                    <p className="text-[11px] text-[#6c5446]">
                      {en
                        ? "No structured fields; use caseText below."
                        : "未填结构化字段；正文见下方 caseText。"}
                    </p>
                  ) : null}
                </div>
              </details>
            ) : !courtCaseId ? (
              <p className="text-[12px] leading-6 text-[#6c5446] rounded-[18px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,248,235,0.35)] px-4 py-3">
                {en
                  ? "No caseId in URL. Paste materials below, or open this page from Matters / Consult with a case link so structured fields load from the server."
                  : "当前未带案件深链。可直接在下方粘贴案情；从「我的纠纷」或咨询页带 caseId 进入可加载服务端已保存的标题与结构化字段。"}
              </p>
            ) : null}

            <section className="parchment-card rounded-[22px] p-4">
              <h4 className="text-[11px] tracking-[0.2em] uppercase text-[#a78342] font-bold mb-1">
                {en ? "Hearing payload (caseText)" : "送入庭审的案情全文（caseText）"}
              </h4>
              <p className="text-[10px] leading-4 text-[#6c5446] mb-2">
                {en
                  ? "Sent to POST /api/trial/stream. This run only."
                  : "提交至流式庭审；仅本场有效，案情持久化在「我的纠纷」。"}
              </p>
              <p className="text-[10px] text-[#6c5446] mb-2">
                {en ? (
                  <>
                    Model and language:{" "}
                    <Link to="/settings" className="font-bold text-accent underline-offset-2 hover:underline">
                      Settings
                    </Link>
                    .
                  </>
                ) : (
                  <>
                    推理模型与语言（locale）请在{" "}
                    <Link to="/settings" className="font-bold text-accent underline-offset-2 hover:underline">
                      设置
                    </Link>
                    中配置。
                  </>
                )}
              </p>
              <textarea
                value={caseText}
                onChange={(e) => setCaseText(e.target.value)}
                className="w-full custom-scroll bg-[rgba(255,250,240,0.55)] rounded-[18px] border border-[rgba(56,31,16,0.1)] p-3 text-[13px] leading-relaxed text-[#26170f] focus:ring-2 focus:ring-[#8f2323]/20 min-h-[120px] max-h-[220px] shadow-sm"
                placeholder={en ? "Case narrative for this hearing…" : "粘贴或编辑送入庭审的全文…"}
              />
            </section>

            <section
              className="p-3 rounded-[14px] text-[12px] leading-snug border"
              style={{ color: statusStyles.fg, background: statusStyles.bg, borderColor: statusStyles.border }}
            >
              {statusMessage}
            </section>

            {hasCompletedHearing ? (
              <details className="parchment-card rounded-[18px] p-3">
                <summary className="cursor-pointer text-[10px] font-bold uppercase text-[#a78342]">
                  {en ? "Counsel snapshots" : "律师进化快照"}
                </summary>
                <div className="space-y-2 mt-2 pt-2 border-t border-[rgba(56,31,16,0.06)]">
                  {(["plaintiff", "defendant"] as const).map((side) => {
                    const p = getProfileSnapshot(side, growthStore);
                    return (
                      <article key={side} className="profile-mini rounded-[14px] border border-[rgba(56,31,16,0.08)] p-3 bg-[rgba(255,248,235,0.4)]">
                        <div className="text-[9px] uppercase tracking-[0.12em] text-[#6c5446] mb-0.5">
                          {side === "plaintiff" ? (en ? "Plaintiff" : "原告") : en ? "Defendant" : "被告"}
                        </div>
                        <div className="font-display text-base font-bold text-[#26170f]">{p.version}</div>
                        <div className="text-[10px] text-[#6c5446] mt-1 line-clamp-2">{p.latestReason}</div>
                      </article>
                    );
                  })}
                </div>
              </details>
            ) : null}
          </div>
          <div className="shrink-0 z-10 border-t border-[rgba(167,131,66,0.3)] bg-[rgba(255,248,235,0.95)] backdrop-blur-sm p-3 flex flex-col gap-2 shadow-[0_-4px_16px_rgba(56,31,16,0.06)]">
            <button
              type="button"
              disabled={running}
              onClick={cycleSample}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border border-[rgba(63,42,29,0.18)] text-xs font-bold tracking-wide text-ink/90 hover:bg-[rgba(255,248,235,0.95)] disabled:opacity-50"
            >
              <iconify-icon icon="lucide:files" className="text-sm" />
              {en ? "Load sample text" : "载入示例案情"}
            </button>
            <button
              type="button"
              disabled={running}
              onClick={runTrial}
              className="w-full px-5 py-2.5 rounded-full bg-accent text-white text-xs font-bold tracking-wide shadow-md hover:opacity-95 disabled:opacity-50"
            >
              {en ? "Start hearing" : "开始庭审"}
            </button>
            {hasArchive ? (
              <Link
                to="/review"
                className="w-full text-center px-4 py-2.5 rounded-full border border-accent/35 bg-accent/8 text-xs font-bold tracking-wide text-accent hover:bg-accent/12"
              >
                {en ? "Archive" : "查看庭审归档"}
              </Link>
            ) : null}
          </div>
        </aside>

        <div className="flex-1 flex min-h-0 min-w-0 flex-col lg:flex-row">
          <main className="flex-1 flex flex-col overflow-hidden min-h-0 bg-[rgba(255,248,235,0.28)]">
            <section className="px-4 py-4 border-b border-[rgba(167,131,66,0.22)] bg-[rgba(255,248,235,0.72)] shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] shrink-0">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a78342]">
                    {en ? "Phase" : "当前阶段"}
                  </div>
                  <div className="mt-1 font-display text-2xl sm:text-[28px] font-bold text-[#26170f] leading-none">{phaseMeta.title}</div>
                </div>
                <p className="max-w-[520px] text-[11px] sm:text-[12px] leading-5 text-[#6c5446]">{phaseMeta.hint}</p>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex-1 h-2.5 rounded-full bg-[rgba(167,131,66,0.14)] overflow-hidden ring-1 ring-[rgba(167,131,66,0.12)]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#a78342] to-[#8f2323] transition-all duration-300"
                    style={{ width: `${phaseBarPct}%` }}
                  />
                </div>
              </div>
            </section>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scroll">
              <div className="max-w-3xl mx-auto px-3 sm:px-5 py-4 space-y-4 pb-8">
                <p className="text-center text-[10px] uppercase tracking-[0.15em] text-[#a78342]/90 font-bold">
                  {en ? "Hearing timeline (6 steps)" : "庭审时间线（六步 · 劳动仲裁式）"}
                </p>
                {plannedRounds.map((round) => {
                  const agent = agents[round.name];
                  const phase = boardStarted ? cardPhase[round.name] || "placeholder" : null;
                  const isSel = selectedAgentName === round.name;
                  const isRuling = round.order === 6;
                  const activeHere = currentPhaseOrder === round.order && currentPhaseOrder > 0;
                  return (
                    <div
                      key={round.name}
                      className={`relative pl-3 sm:pl-4 border-l-2 ${activeHere ? "border-[#a78342]" : "border-[rgba(167,131,66,0.25)]"} ${
                        isRuling ? "pt-1" : ""
                      }`}
                    >
                      <div className="absolute -left-[5px] top-5 h-2 w-2 rounded-full bg-[#a78342]/80 ring-2 ring-[rgba(255,248,235,0.95)]" aria-hidden />
                      <div
                        className={`rounded-[22px] border transition ${
                          isRuling ? "border-[#a78342]/45 bg-[rgba(167,131,66,0.07)] shadow-[0_2px_12px_rgba(167,131,66,0.12)]" : "border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.35)]"
                        } ${activeHere ? "ring-2 ring-[#a78342]/25" : ""}`}
                      >
                        <button
                          type="button"
                          tabIndex={0}
                          onClick={() => {
                            if (agent) {
                              setSelectedAgentName(round.name);
                              setInspectorTab("dossier");
                            }
                          }}
                          className={`timeline-card w-full text-left parchment-card rounded-[22px] p-4 sm:p-5 transition ${
                            agent ? `cursor-pointer ${getToneClass(round.name, agent.verdict)}` : "opacity-95"
                          } ${phase === "streaming" ? "streaming border-[#8f2323]/25" : ""} ${
                            isSel ? "is-selected ring-2 ring-[#a78342]/35" : ""
                          } border-0 bg-transparent shadow-none`}
                        >
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <span className="text-[10px] font-mono font-bold text-[#a78342]/80">/{String(round.order).padStart(2, "0")}</span>
                            <span
                              className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                round.column === "plaintiff"
                                  ? "bg-[#8f2323]/10 text-[#8f2323]"
                                  : round.column === "defendant"
                                    ? "bg-[#285943]/10 text-[#285943]"
                                    : "bg-[#a78342]/12 text-[#a78342]"
                              }`}
                            >
                              {sideBadge(round.column, !en)}
                            </span>
                            {isRuling ? (
                              <span className="text-[9px] font-bold uppercase text-[#a78342] border border-[#a78342]/35 px-2 py-0.5 rounded-full">
                                {en ? "Bench ruling" : "法官决断"}
                              </span>
                            ) : null}
                            <span className="ml-auto">
                              {!boardStarted || phase === null ? (
                                <span className="status-badge status-pending">—</span>
                              ) : phase === "placeholder" ? (
                                <span className="status-badge status-pending">{en ? "Wait" : "待开始"}</span>
                              ) : phase === "streaming" ? (
                                <span className="status-badge status-live">Live</span>
                              ) : (
                                <span className="status-badge status-done">{agent?.verdict ? (en ? "Ruling" : "裁判") : en ? "Done" : "完成"}</span>
                              )}
                            </span>
                          </div>
                          <div className="text-[10px] font-bold uppercase text-[#6c5446]/70 mb-1">{round.phase}</div>
                          <h3 className="font-display text-lg sm:text-xl font-bold mb-1.5 text-[#26170f]">{round.name}</h3>
                          <p className="text-[12px] leading-6 text-[#6c5446] mb-2">{round.role}</p>
                          {phase === "placeholder" && boardStarted && (
                            <div className="stream-skeleton space-y-2">
                              <div className="stream-line h-2 bg-[rgba(56,31,16,0.08)] rounded" />
                              <div className="stream-line h-2 bg-[rgba(56,31,16,0.08)] rounded w-4/5" />
                            </div>
                          )}
                          {agent && phase !== "placeholder" && (
                            <div className="agent-content text-[13px] sm:text-[14px] text-[#26170f] pt-1 border-t border-[rgba(56,31,16,0.06)] mt-2">
                              {agent.blocks &&
                              (agent.blocks.claim ||
                                agent.blocks.evidence ||
                                agent.blocks.attack ||
                                agent.blocks.response ||
                                agent.blocks.followUp) ? (
                                <RoundBlocks blocks={agent.blocks} />
                              ) : (
                                <p className="preview-content whitespace-pre-wrap">{getPreviewText(agent.content)}</p>
                              )}
                            </div>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </main>

          <aside className="w-full lg:w-[420px] xl:w-[458px] shrink-0 border-t lg:border-t-0 lg:border-l border-[rgba(167,131,66,0.18)] bg-[rgba(242,236,223,0.42)] backdrop-blur-xl flex flex-col max-h-[50vh] lg:max-h-none min-h-0">
            <header className="p-6 border-b border-[rgba(56,31,16,0.08)] shrink-0 bg-[rgba(255,248,235,0.55)]">
              <h2 className="font-display text-2xl font-bold text-[#26170f] mb-4 border-b border-[#a78342]/25 pb-2">{en ? "Counsel dossier" : "律师卷宗"}</h2>
              <div className="inline-flex w-full rounded-md bg-[rgba(56,31,16,0.06)] p-1 gap-0 shadow-[inset_0_1px_2px_rgba(56,31,16,0.06)]">
                {(["dossier", "growth", "prompt-chain"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    disabled={!selectedAgent}
                    onClick={() => setInspectorTab(tab)}
                    className={`inspector-tab flex-1 min-w-0 rounded-[6px] px-2 py-2 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide transition ${
                      inspectorTab === tab
                        ? "is-active bg-[rgba(255,250,240,0.95)] text-accent shadow-sm border border-[rgba(143,35,35,0.12)]"
                        : "text-[#6c5446] border border-transparent hover:bg-[rgba(255,250,240,0.45)]"
                    } disabled:opacity-40`}
                  >
                    {tab === "dossier" ? (en ? "Dossier" : "卷宗") : tab === "growth" ? (en ? "Growth" : "成长") : en ? "Prompts" : "提示链"}
                  </button>
                ))}
              </div>
            </header>
            <div className="flex-1 overflow-y-auto p-6 custom-scroll min-h-0 text-[13px] text-[#26170f]">
              {!selectedAgent ? (
                <div className="h-full flex flex-col items-center justify-center text-center opacity-50 gap-3 py-12">
                  <iconify-icon icon="lucide:scroll-text" className="text-4xl" />
                  <p>{en ? "Select a card to inspect prompts and growth." : "点击左侧卡片查看提示词与成长卷宗。"}</p>
                </div>
              ) : inspectorTab === "dossier" ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 rounded-full border border-[#8f2323]/20 bg-[#8f2323]/5 text-[10px] font-bold text-[#8f2323]">
                      {selectedAgent.phase}
                    </span>
                    <span className="px-2 py-1 rounded-full border text-[10px]">{selectedAgent.model}</span>
                  </div>
                  <p className="text-[14px] leading-7 font-medium">{selectedAgent.role}</p>
                  {selectedAgent.blocks && <RoundBlocks blocks={selectedAgent.blocks} />}
                  <pre className="code-block text-[12px] p-4 rounded-[16px] bg-[#26170f]/[0.03] whitespace-pre-wrap border border-[rgba(38,23,15,0.05)]">
                    {selectedAgent.content || (en ? "No content." : "尚无内容。")}
                  </pre>
                </div>
              ) : inspectorTab === "growth" ? (
                (() => {
                  const prof = profileForInspector(selectedAgent.name);
                  return (
                    <div className="space-y-4">
                      <p className="text-[11px] uppercase text-[#a78342] font-bold">{en ? "Growth" : "成长档案"}</p>
                      <p className="text-[#6c5446]">{prof.specialty}</p>
                      <p className="text-[12px] text-[#6c5446]">{prof.latestReason}</p>
                      <div className="flex flex-wrap gap-2">
                        {prof.tactics.map((t, i) => (
                          <span key={i} className="px-2 py-1 rounded-full bg-[#a78342]/10 text-[10px] text-[#a78342] border border-[#a78342]/20">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="space-y-4">
                  <p className="text-[11px] uppercase text-[#a78342] font-bold">{en ? "Prompt chain" : "提示链"}</p>
                  <div className="flex flex-wrap gap-2">
                    {(selectedAgent.prompts?.contextSources || []).length ? (
                      selectedAgent.prompts!.contextSources!.map((s, i) => (
                        <span key={i} className="px-2 py-1 rounded-md bg-[#26170f]/5 text-[10px] border border-[rgba(38,23,15,0.05)]">
                          {s}
                        </span>
                      ))
                    ) : (
                      <span className="text-[#6c5446] text-[12px] italic">{en ? "No inherited context." : "本轮无继承上下文。"}</span>
                    )}
                  </div>
                  <div>
                    <h3 className="text-[11px] font-bold text-[#a78342] mb-2">System</h3>
                    <pre className="code-block text-[11px] p-3 rounded-[12px] bg-[#26170f]/[0.03] whitespace-pre-wrap max-h-[200px] overflow-auto">
                      {selectedAgent.prompts?.systemPrompt || ""}
                    </pre>
                  </div>
                  <div>
                    <h3 className="text-[11px] font-bold text-[#a78342] mb-2">User</h3>
                    <pre className="code-block text-[11px] p-3 rounded-[12px] bg-[#26170f]/[0.03] whitespace-pre-wrap max-h-[200px] overflow-auto">
                      {selectedAgent.prompts?.userPrompt || ""}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
