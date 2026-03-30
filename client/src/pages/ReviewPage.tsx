import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { LOCALE_STORAGE_KEY } from "../lib/courtroomConstants";
import { useTopBarActions } from "../context/TopBarActionsContext";

type ArchiveRecord = {
  id: string;
  caseId: string | null;
  runId: string | null;
  title: string;
  caseType: string;
  model: string;
  transcriptCount: number;
  createdAt: string;
  winner: string;
  caseSummary: string[];
  excerpt: string;
  judgeReason: string;
  issueDigest: string[];
  evidenceDigest: string[];
  plaintiffAdvantage: string;
  plaintiffWeakness: string;
  defendantAdvantage: string;
  defendantWeakness: string;
  plaintiffTactics: string[];
  defendantTactics: string[];
  reviewSource: "structured" | "heuristic";
};

function normalizeRecord(record: unknown, index: number, locale: "zh" | "en"): ArchiveRecord | null {
  if (!record || typeof record !== "object") return null;
  const r = record as Record<string, unknown>;
  return {
    id: String(r.id || `archive_${index}`),
    caseId: (r.caseId as string) || null,
    runId: (r.runId as string) || null,
    title: String(r.title || (locale === "zh" ? "未命名案件" : "Untitled Hearing")),
    caseType: String(r.caseType || (locale === "zh" ? "民事争议归档" : "Civil Dispute Archive")),
    model: String(r.model || "doubao-seed-2-0-pro-260215"),
    transcriptCount: Number(r.transcriptCount || 0),
    createdAt: String(r.createdAt || new Date(0).toISOString()),
    winner: String(r.winner || "unclear"),
    caseSummary: Array.isArray(r.caseSummary) ? (r.caseSummary as string[]) : [],
    excerpt: String(r.excerpt || (typeof r.caseText === "string" ? r.caseText.slice(0, 240) : "")),
    judgeReason: String(r.judgeReason || ""),
    issueDigest: Array.isArray(r.issueDigest) ? (r.issueDigest as string[]) : [],
    evidenceDigest: Array.isArray(r.evidenceDigest) ? (r.evidenceDigest as string[]) : [],
    plaintiffAdvantage: String(r.plaintiffAdvantage || ""),
    plaintiffWeakness: String(r.plaintiffWeakness || ""),
    defendantAdvantage: String(r.defendantAdvantage || ""),
    defendantWeakness: String(r.defendantWeakness || ""),
    plaintiffTactics: Array.isArray(r.plaintiffTactics) ? (r.plaintiffTactics as string[]) : [],
    defendantTactics: Array.isArray(r.defendantTactics) ? (r.defendantTactics as string[]) : [],
    reviewSource: r.reviewSource === "structured" ? "structured" : "heuristic",
  };
}

async function loadArchiveRecords(locale: "zh" | "en"): Promise<ArchiveRecord[]> {
  try {
    const res = await fetch("/api/reviews");
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.items) && data.items.length > 0) {
        return data.items
          .map((x: unknown, i: number) => normalizeRecord(x, i, locale))
          .filter((x: ArchiveRecord | null): x is ArchiveRecord => x != null)
          .sort((a: ArchiveRecord, b: ArchiveRecord) =>
            new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
          );
      }
    }
  } catch {
    /* offline */
  }
  try {
    const raw = localStorage.getItem("court_review_archive_v1");
    const latest = localStorage.getItem("court_review_snapshot_v1");
    const archive = raw ? JSON.parse(raw) : [];
    const combined = Array.isArray(archive) ? [...archive] : [];
    if (latest) {
      const parsed = JSON.parse(latest);
      if (parsed?.id && !combined.some((item: { id?: string }) => item?.id === parsed.id)) {
        combined.unshift(parsed);
      }
    }
    return combined
      .map((x: unknown, i: number) => normalizeRecord(x, i, locale))
      .filter((x): x is ArchiveRecord => Boolean(x))
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  } catch {
    return [];
  }
}

function badgeTone(winner: string): string {
  if (winner === "plaintiff") return "border-[#8f2323]/18 bg-[#8f2323]/8 text-[#8f2323]";
  if (winner === "defendant") return "border-[#285943]/18 bg-[#285943]/8 text-[#285943]";
  return "border-[#a78342]/18 bg-[#a78342]/8 text-[#a78342]";
}

function winnerLabel(winner: string, zh: boolean): string {
  if (winner === "plaintiff") return zh ? "原告占优" : "Plaintiff favored";
  if (winner === "defendant") return zh ? "被告占优" : "Defendant favored";
  return zh ? "裁判未明" : "Unclear";
}

function pressureLabel(winner: string, side: "plaintiff" | "defendant", zh: boolean): string {
  if (winner === side) return winnerLabel(winner, zh);
  if (winner === "unclear") return winnerLabel("unclear", zh);
  return zh ? "承压" : "Under pressure";
}

function formatDate(value: string, zh: boolean): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(zh ? "zh-CN" : "en-US");
}

export default function ReviewPage() {
  const { setActions } = useTopBarActions();
  const [searchParams, setSearchParams] = useSearchParams();
  const [locale] = useState<"zh" | "en">(() =>
    typeof localStorage !== "undefined" && localStorage.getItem(LOCALE_STORAGE_KEY) === "en" ? "en" : "zh"
  );
  const zh = locale !== "en";

  const [archive, setArchive] = useState<ArchiveRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get("id"));

  const caseIdFilter = searchParams.get("caseId") || "";

  const fullArchive = useMemo(() => archive, [archive]);

  const filtered = useMemo(() => {
    if (!caseIdFilter) return archive;
    return archive.filter((a) => a.caseId === caseIdFilter);
  }, [archive, caseIdFilter]);

  const selected = useMemo(() => {
    if (!filtered.length) return null;
    const id = selectedId && filtered.some((x) => x.id === selectedId) ? selectedId : filtered[0].id;
    return filtered.find((x) => x.id === id) || filtered[0];
  }, [filtered, selectedId]);

  useEffect(() => {
    setLoading(true);
    loadArchiveRecords(zh ? "zh" : "en")
      .then(setArchive)
      .finally(() => setLoading(false));
  }, [zh]);

  useEffect(() => {
    const idParam = searchParams.get("id");
    if (!archive.length) return;
    if (idParam && archive.some((x) => x.id === idParam)) {
      setSelectedId(idParam);
    } else if (archive[0]) {
      setSelectedId(archive[0].id);
    }
  }, [archive, searchParams]);

  const onSelect = useCallback(
    (id: string) => {
      setSelectedId(id);
      const next = new URLSearchParams(searchParams);
      next.set("id", id);
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const caseIds = useMemo(
    () => [...new Set(fullArchive.map((i) => i.caseId).filter(Boolean))] as string[],
    [fullArchive]
  );

  useEffect(() => {
    const target = selected?.caseId ? `/courtroom?caseId=${encodeURIComponent(selected.caseId)}` : "/courtroom";
    setActions(
      <div className="flex items-center gap-2">
        {caseIdFilter ? (
          <button
            type="button"
            onClick={() => {
              const next = new URLSearchParams(searchParams);
              next.delete("caseId");
              next.delete("id");
              setSearchParams(next, { replace: true });
            }}
            className="inline-flex items-center gap-2 rounded-full border border-[rgba(56,31,16,0.12)] bg-white/55 px-4 py-2 text-[12px] font-bold text-ink hover:bg-white"
          >
            <iconify-icon icon="lucide:filter-x" />
            {zh ? "清除筛选" : "Clear filter"}
          </button>
        ) : null}
        <Link
          to={target}
          className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-[12px] font-bold text-white shadow-md hover:opacity-95"
        >
          <iconify-icon icon="lucide:landmark" />
          {zh ? "回到庭审大厅" : "Open courtroom"}
        </Link>
      </div>
    );
    return () => setActions(null);
  }, [caseIdFilter, searchParams, selected?.caseId, setActions, setSearchParams, zh]);

  if (loading) {
    return (
      <div className="text-[14px] text-muted py-12 text-center">{zh ? "加载归档…" : "Loading archive…"}</div>
    );
  }

  if (!fullArchive.length) {
    return (
      <section className="parchment-card rounded-[34px] p-10 max-w-[720px] mx-auto text-center">
        <h2 className="font-display text-4xl font-bold text-ink mb-4">{zh ? "尚无庭审归档" : "No archive yet"}</h2>
        <p className="text-[15px] leading-8 text-muted mb-8">{zh ? "请先在庭审大厅完成一场完整庭审。" : "Complete a hearing in the courtroom first."}</p>
        <Link
          to="/courtroom"
          className="inline-flex items-center justify-center px-6 py-3 rounded-full bg-accent text-white text-[11px] font-bold tracking-wide uppercase hover:opacity-95"
        >
          {zh ? "回到庭审大厅" : "Open courtroom"}
        </Link>
      </section>
    );
  }

  if (caseIdFilter && !filtered.length) {
    return (
      <section className="parchment-card rounded-[34px] p-10 max-w-[720px] mx-auto text-center">
        <p className="text-[15px] text-muted mb-6">
          {zh ? "该案件下暂无归档：" : "No archived runs for case:"}{" "}
          <span className="font-mono text-ink">{caseIdFilter}</span>
        </p>
        <button
          type="button"
          onClick={() => {
            const next = new URLSearchParams(searchParams);
            next.delete("caseId");
            next.delete("id");
            setSearchParams(next);
          }}
          className="inline-flex px-6 py-3 rounded-full bg-accent text-white text-[11px] font-bold"
        >
          {zh ? "查看全部" : "Show all"}
        </button>
      </section>
    );
  }

  const stats = {
    total: filtered.length,
    p: filtered.filter((x) => x.winner === "plaintiff").length,
    d: filtered.filter((x) => x.winner === "defendant").length,
    u: filtered.filter((x) => x.winner === "unclear").length,
  };

  return (
    <div className="flex flex-col lg:flex-row min-h-[min(85vh,900px)] gap-0 -mx-4 sm:-mx-6 lg:mx-0 rounded-[30px] overflow-hidden border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.35)]">
      <aside className="w-full lg:w-[min(100%,340px)] shrink-0 flex flex-col min-h-0 max-h-[min(50vh,420px)] lg:max-h-[calc(100vh-140px)] lg:sticky lg:top-4 border-b lg:border-b-0 lg:border-r border-[rgba(167,131,66,0.22)] bg-[rgba(242,236,223,0.35)] p-6">
        <div className="mb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold mb-1">{zh ? "Hearing Archive" : "Hearing Archive"}</p>
          <h2 className="font-display text-2xl font-bold text-ink border-b border-[#a78342]/35 pb-2 mb-2">{zh ? "近期归档" : "Recent archive"}</h2>
          <p className="text-[12px] text-muted leading-relaxed">
            {zh ? "与战例库同源；可按 caseId 筛选。" : "Shared with war cases; filter by caseId."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 mb-4 text-[11px]">
          <span className="rounded-full px-3 py-1.5 bg-[rgba(255,248,235,0.65)] border border-[rgba(56,31,16,0.1)] text-muted">
            {zh ? "累计" : "Total"} <strong className="text-ink">{stats.total}</strong>
          </span>
          <span className="rounded-full px-3 py-1.5 bg-[#8f2323]/6 border border-[#8f2323]/15 text-[#8f2323]">
            P <strong>{stats.p}</strong>
          </span>
          <span className="rounded-full px-3 py-1.5 bg-[#285943]/6 border border-[#285943]/15 text-[#285943]">
            D <strong>{stats.d}</strong>
          </span>
          <span className="rounded-full px-3 py-1.5 bg-[rgba(167,131,66,0.12)] border border-[#a78342]/25 text-[#a78342]">
            ? <strong>{stats.u}</strong>
          </span>
        </div>
        {caseIds.length > 0 ? (
          <label className="block mb-3 text-[11px] font-bold text-muted uppercase">
            {zh ? "按案件筛选" : "Filter by case"}
            <select
              value={caseIdFilter}
              onChange={(e) => {
                const v = e.target.value;
                const next = new URLSearchParams(searchParams);
                if (v) next.set("caseId", v);
                else next.delete("caseId");
                next.delete("id");
                setSearchParams(next);
              }}
              className="mt-2 w-full rounded-2xl border border-[rgba(56,31,16,0.12)] bg-[rgba(255,250,240,0.65)] px-3 py-2 text-[12px] text-ink font-mono"
            >
              <option value="">{zh ? "全部案件" : "All cases"}</option>
              {caseIds.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <div className="text-[10px] font-bold uppercase text-muted mb-2">{zh ? "归档条目" : "Entries"}</div>
        <div className="space-y-2 overflow-y-auto custom-scroll flex-1 min-h-0 pr-1">
          {filtered.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`w-full text-left rounded-[18px] border p-4 pl-5 transition shadow-sm ${
                selected?.id === item.id
                  ? "border-l-4 border-l-[#a78342] border-[rgba(56,31,16,0.1)] bg-[rgba(255,248,235,0.72)]"
                  : "border-l-4 border-l-transparent border-[rgba(56,31,16,0.06)] bg-[rgba(255,248,235,0.4)] hover:border-l-[#a78342]/45 hover:bg-[rgba(255,244,228,0.55)]"
              }`}
            >
              <div className="flex justify-between gap-2 mb-2">
                <span className="text-[10px] font-bold uppercase text-gold">{index === 0 ? (zh ? "最近" : "Latest") : item.caseType}</span>
                <span className={`px-2 py-0.5 rounded-full border text-[9px] font-bold uppercase ${badgeTone(item.winner)}`}>
                  {winnerLabel(item.winner, zh)}
                </span>
              </div>
              <div className="font-display text-base font-bold text-ink leading-tight mb-1">{item.title}</div>
              <div className="text-[11px] text-muted line-clamp-2">{item.excerpt || item.caseSummary[0] || ""}</div>
              <div className="mt-2 text-[9px] uppercase text-muted/80">{formatDate(item.createdAt, zh)}</div>
            </button>
          ))}
        </div>
      </aside>

      <section className="flex-1 min-h-0 overflow-y-auto custom-scroll px-5 sm:px-8 py-8 lg:py-10 bg-[linear-gradient(180deg,rgba(255,251,245,0.88),rgba(247,238,226,0.68))]">
        {selected ? (
          <div className="max-w-4xl mx-auto pb-12">
            <header className="mb-10 pb-8 border-b border-[rgba(167,131,66,0.28)]">
              <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-8">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-gold mb-2">
                    {zh ? "复盘详情" : "Review detail"}
                  </p>
                  <p className="text-xs font-bold uppercase tracking-[0.15em] text-gold mb-3">{selected.caseType}</p>
                  <h1 className="font-display text-4xl lg:text-[2.75rem] font-bold text-ink leading-tight mb-4">{selected.title}</h1>
                  <p className="text-[15px] leading-8 text-muted mb-5">{selected.excerpt || selected.caseSummary[0] || ""}</p>
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted">
                    <span>{formatDate(selected.createdAt, zh)}</span>
                    <span className="font-mono text-[11px] text-ink/80 break-all">{selected.model}</span>
                    <span>
                      {zh ? "轮次" : "Rounds"}: <strong className="text-ink">{selected.transcriptCount}</strong>
                    </span>
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${badgeTone(selected.winner)}`}
                    >
                      {winnerLabel(selected.winner, zh)}
                    </span>
                  </div>
                </div>
                {selected.winner !== "unclear" ? (
                  <div className="review-verdict-stamp self-center lg:self-start lg:mt-4" aria-hidden>
                    {winnerLabel(selected.winner, zh)}
                  </div>
                ) : null}
              </div>
            </header>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px] mb-12">
              <article className="rounded-[26px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.78)] p-6 shadow-[0_18px_48px_rgba(56,31,16,0.08)]">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold">
                    {zh ? "法官理由摘录" : "Judge reasoning"}
                  </div>
                  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${badgeTone(selected.winner)}`}>
                    {winnerLabel(selected.winner, zh)}
                  </span>
                </div>
                <p className="text-[16px] leading-8 text-ink">
                  {selected.judgeReason || (zh ? "（暂无结构化理由摘要）" : "(No reasoning summary yet)")}
                </p>
              </article>
              <article className="rounded-[26px] border border-[rgba(56,31,16,0.08)] bg-[rgba(255,250,240,0.78)] p-6 shadow-[0_18px_48px_rgba(56,31,16,0.08)]">
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold mb-3">
                  {zh ? "胜负倾向" : "Outcome tendency"}
                </div>
                <div className={`inline-flex px-3 py-1 rounded-full border text-[11px] font-bold uppercase ${badgeTone(selected.winner)}`}>
                  {winnerLabel(selected.winner, zh)}
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3 text-[12px]">
                  <div className="rounded-[16px] bg-[rgba(255,246,232,0.8)] px-4 py-3">
                    <div className="text-muted uppercase text-[10px] tracking-[0.14em] mb-1">{zh ? "轮次" : "Rounds"}</div>
                    <div className="font-display text-2xl font-bold text-ink">{selected.transcriptCount}</div>
                  </div>
                  <div className="rounded-[16px] bg-[rgba(255,246,232,0.8)] px-4 py-3">
                    <div className="text-muted uppercase text-[10px] tracking-[0.14em] mb-1">{zh ? "来源" : "Source"}</div>
                    <div className="font-bold text-ink">{selected.reviewSource === "structured" ? (zh ? "结构化" : "Structured") : zh ? "启发式" : "Heuristic"}</div>
                  </div>
                </div>
              </article>
            </div>

            <div className="flex flex-wrap gap-3 mb-12 text-[12px] text-ink">
              <span className="rounded-full border border-[rgba(56,31,16,0.1)] bg-[rgba(255,248,235,0.55)] px-3 py-1.5">
                {zh ? "来源" : "Source"}:{" "}
                {selected.reviewSource === "structured" ? (zh ? "结构化复盘" : "Structured") : zh ? "启发式" : "Heuristic"}
              </span>
              {selected.caseId ? (
                <span className="rounded-full border border-[rgba(56,31,16,0.1)] bg-[rgba(255,248,235,0.55)] px-3 py-1.5 font-mono break-all">
                  caseId: {selected.caseId}
                </span>
              ) : null}
              {selected.runId ? (
                <span className="rounded-full border border-[rgba(56,31,16,0.1)] bg-[rgba(255,248,235,0.55)] px-3 py-1.5 font-mono break-all">
                  runId: {selected.runId}
                </span>
              ) : null}
              {selected.caseId ? (
                <Link
                  to={`/courtroom?caseId=${encodeURIComponent(selected.caseId)}`}
                  className="inline-flex items-center rounded-full border border-accent/25 bg-accent/10 px-4 py-1.5 text-[11px] font-bold uppercase text-accent hover:bg-accent/15"
                >
                  {zh ? "同案工作台" : "Workspace"}
                </Link>
              ) : null}
            </div>

            <article className="mb-14">
              <div className="review-section-head">
                <span className="review-section-num">01</span>
                <h3 className="review-section-title">{zh ? "案件摘要" : "Case summary"}</h3>
              </div>
              <div className="space-y-3 text-[15px] leading-8 text-ink pl-1">
                {(selected.caseSummary.length ? selected.caseSummary : [selected.excerpt]).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </article>

            <article className="mb-14">
              <div className="review-section-head">
                <span className="review-section-num">02</span>
                <h3 className="review-section-title">{zh ? "争点与证据" : "Issues & evidence"}</h3>
              </div>
              <div className="grid md:grid-cols-2 gap-8 pl-1">
                <div>
                  <div className="text-[10px] font-bold uppercase text-gold mb-2">{zh ? "关键争点" : "Issues"}</div>
                  <ul className="space-y-2 text-[14px] text-ink">
                    {(selected.issueDigest.length ? selected.issueDigest : [zh ? "（暂无更细争点）" : "(No finer issues)"]).map((x, i) => (
                      <li key={i}>• {x}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-gold mb-2">{zh ? "关键证据" : "Evidence"}</div>
                  <ul className="space-y-2 text-[14px] text-ink">
                    {(selected.evidenceDigest.length ? selected.evidenceDigest : [zh ? "（暂无明确证据摘要）" : "(No evidence digest)"]).map((x, i) => (
                      <li key={i}>• {x}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>

            <article>
              <div className="review-section-head">
                <span className="review-section-num">03</span>
                <h3 className="review-section-title">{zh ? "原被告态势" : "Sides"}</h3>
              </div>
              <div className="grid xl:grid-cols-2 gap-6">
                <div className="parchment-card rounded-[26px] p-6 border-l-4 border-l-[#8f2323]/35">
                  <div className="flex justify-between items-start mb-4">
                    <div className="font-display text-2xl font-bold text-ink">{zh ? "原告" : "Plaintiff"}</div>
                    <span className="px-3 py-1 rounded-full border border-[#8f2323]/16 bg-[#8f2323]/6 text-[10px] font-bold uppercase text-[#8f2323]">
                      {pressureLabel(selected.winner, "plaintiff", zh)}
                    </span>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <div className="text-[10px] uppercase text-muted mb-1">{zh ? "优势" : "Advantage"}</div>
                      <p className="text-[14px]">{selected.plaintiffAdvantage || selected.judgeReason}</p>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-muted mb-1">{zh ? "薄弱" : "Weakness"}</div>
                      <p className="text-[14px]">{selected.plaintiffWeakness || "—"}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selected.plaintiffTactics.map((t, i) => (
                      <span key={i} className="px-2 py-1 rounded-full bg-[#8f2323]/8 text-[10px] text-[#8f2323] border border-[#8f2323]/16">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="parchment-card rounded-[26px] p-6 border-l-4 border-l-[#285943]/35">
                  <div className="flex justify-between items-start mb-4">
                    <div className="font-display text-2xl font-bold text-ink">{zh ? "被告" : "Defendant"}</div>
                    <span className="px-3 py-1 rounded-full border border-[#285943]/16 bg-[#285943]/6 text-[10px] font-bold uppercase text-[#285943]">
                      {pressureLabel(selected.winner, "defendant", zh)}
                    </span>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <div className="text-[10px] uppercase text-muted mb-1">{zh ? "优势" : "Advantage"}</div>
                      <p className="text-[14px]">{selected.defendantAdvantage || selected.judgeReason}</p>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-muted mb-1">{zh ? "薄弱" : "Weakness"}</div>
                      <p className="text-[14px]">{selected.defendantWeakness || "—"}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selected.defendantTactics.map((t, i) => (
                      <span key={i} className="px-2 py-1 rounded-full bg-[#285943]/8 text-[10px] text-[#285943] border border-[#285943]/16">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          </div>
        ) : null}
      </section>
    </div>
  );
}
