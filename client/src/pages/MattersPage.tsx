import { Link, useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";

type CaseRow = {
  id: string;
  title: string;
  caseType?: string;
  summary?: string;
  createdAt?: string;
};

type BriefRow = {
  id: string;
  title?: string;
  summary?: string;
  updatedAt?: string;
};

/** 双 Tab：整理稿 GET /api/brief-drafts；案件 GET /api/cases */
export default function MattersPage() {
  const [search, setSearch] = useSearchParams();
  const tab = search.get("tab") === "cases" ? "cases" : "drafts";
  const caseId = search.get("caseId") || "";

  const [cases, setCases] = useState<CaseRow[]>([]);
  const [briefs, setBriefs] = useState<BriefRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (tab !== "cases") return;
    setLoading(true);
    fetch("/api/cases")
      .then((r) => r.json())
      .then((d) => setCases(Array.isArray(d?.items) ? d.items : []))
      .catch(() => setCases([]))
      .finally(() => setLoading(false));
  }, [tab]);

  useEffect(() => {
    if (tab !== "drafts") return;
    setLoading(true);
    fetch("/api/brief-drafts")
      .then((r) => r.json())
      .then((d) => setBriefs(Array.isArray(d?.items) ? d.items : []))
      .catch(() => setBriefs([]))
      .finally(() => setLoading(false));
  }, [tab]);

  const selected = cases.find((c) => c.id === caseId);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-4xl font-bold text-ink tracking-tight">我的纠纷</h1>
          <p className="text-muted text-sm mt-2 font-medium opacity-90">
            管理整理稿与正式案件；与稿库、庭审共用数据模型。
          </p>
        </div>
        <div className="surface-switch shrink-0">
          <Link to="/matters?tab=drafts" className={tab === "drafts" ? "is-active" : ""}>
            整理稿
          </Link>
          <Link to="/matters?tab=cases" className={tab === "cases" ? "is-active" : ""}>
            案件
          </Link>
        </div>
      </div>

      {tab === "drafts" && (
        <div className="parchment-card rounded-[2rem] overflow-hidden border border-[rgba(56,31,16,0.1)] shadow-[var(--shadow)]">
          <div className="px-6 md:px-8 py-6 border-b border-[rgba(56,31,16,0.08)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-[rgba(255,255,255,0.4)]">
            <h2 className="font-display text-2xl font-bold text-ink">整理稿列表</h2>
            <Link
              to="/drafts"
              className="text-[12px] text-accent font-bold hover:underline inline-flex items-center gap-1"
            >
              <iconify-icon icon="lucide:external-link" className="text-sm" />
              打开整理稿库
            </Link>
          </div>
          <div className="p-6 md:p-8 space-y-4">
            {loading ? (
              <p className="text-muted text-[13px]">加载中…</p>
            ) : briefs.length === 0 ? (
              <p className="text-muted text-[13px]">暂无整理稿。可从法律咨询生成，或前往稿库新建。</p>
            ) : (
              <ul className="space-y-2">
                {briefs.map((b) => (
                  <li
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[rgba(56,31,16,0.08)] bg-white/35 px-4 py-3 hover:bg-[rgba(167,131,66,0.05)] transition-colors"
                  >
                    <div>
                      <Link
                        to={`/drafts/${encodeURIComponent(b.id)}`}
                        className="text-[14px] font-bold text-ink hover:text-accent"
                      >
                        {b.title || b.id}
                      </Link>
                      {b.summary ? (
                        <p className="text-[12px] text-muted mt-1 line-clamp-2">{b.summary}</p>
                      ) : null}
                    </div>
                    <span className="text-[11px] text-muted font-mono">
                      {(b.updatedAt || "").slice(0, 10)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === "cases" && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(220px,300px)_1fr] gap-6 min-h-[320px]">
          <div className="parchment-card rounded-[1.5rem] p-5 border border-[rgba(56,31,16,0.1)] shadow-[var(--shadow)]">
            <div className="flex justify-between items-center mb-4">
              <span className="text-[11px] uppercase tracking-widest text-gold font-bold">案件</span>
              <Link to="/cases/new" className="text-[12px] text-accent font-bold hover:underline inline-flex items-center gap-1">
                <iconify-icon icon="lucide:plus" className="text-sm" />
                新建
              </Link>
            </div>
            {loading ? (
              <p className="text-muted text-[13px]">加载中…</p>
            ) : cases.length === 0 ? (
              <p className="text-muted text-[13px]">
                暂无案件。可
                <Link to="/cases/new" className="text-accent font-bold mx-0.5">
                  新建案件
                </Link>
                或从整理稿进庭。
              </p>
            ) : (
              <ul className="space-y-2">
                {cases.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className={`w-full text-left px-3 py-2 rounded-[12px] text-[13px] ${caseId === c.id ? "bg-accent/15 text-ink font-bold" : "hover:bg-white/50 text-ink/90"}`}
                      onClick={() => {
                        const next = new URLSearchParams(search);
                        next.set("tab", "cases");
                        next.set("caseId", c.id);
                        setSearch(next);
                      }}
                    >
                      {c.title || c.id}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="parchment-card rounded-[1.5rem] p-6 md:p-8 border border-[rgba(56,31,16,0.1)] shadow-[var(--shadow)] min-h-[240px]">
            {!caseId ? (
              <p className="text-muted text-[13px] leading-relaxed">
                请从左侧选择案件，或使用带 <span className="font-mono text-[11px]">?caseId=</span> 的链接进入。
              </p>
            ) : !selected ? (
              <p className="text-muted text-[13px]">未找到该案（可能已删除）。</p>
            ) : (
              <div className="space-y-4 text-[14px] text-ink/90">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-gold font-bold mb-1">案件详情</p>
                  <h2 className="font-display text-3xl font-bold">{selected.title}</h2>
                  <p className="text-muted text-[12px] font-mono mt-1">caseId: {selected.id}</p>
                </div>
                {selected.summary ? <p className="leading-relaxed text-[15px]">{selected.summary}</p> : null}
                <div className="flex flex-wrap gap-3 pt-2">
                  <a
                    href={`/courtroom?caseId=${encodeURIComponent(selected.id)}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-accent text-white text-xs font-bold shadow-md hover:opacity-95"
                  >
                    <iconify-icon icon="lucide:landmark" />
                    进入庭审
                  </a>
                  <Link
                    to={`/review?caseId=${encodeURIComponent(selected.id)}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[rgba(56,31,16,0.12)] text-ink text-xs font-bold hover:bg-white/40"
                  >
                    <iconify-icon icon="lucide:archive" />
                    庭审归档
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
