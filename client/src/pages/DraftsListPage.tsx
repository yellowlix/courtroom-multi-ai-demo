import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTopBarActions } from "../context/TopBarActionsContext";

type BriefRow = {
  id: string;
  title?: string;
  summary?: string;
  consultSessionId?: string;
  updatedAt?: string;
  createdAt?: string;
};

export default function DraftsListPage() {
  const navigate = useNavigate();
  const { setActions } = useTopBarActions();
  const [items, setItems] = useState<BriefRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    fetch("/api/brief-drafts")
      .then((r) => r.json())
      .then((d) => setItems(Array.isArray(d?.items) ? d.items : []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const createBlank = useCallback(async () => {
    setError("");
    try {
      const r = await fetch("/api/brief-drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "未命名整理稿" }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "创建失败");
      const id = j.item?.id;
      if (id) navigate(`/drafts/${encodeURIComponent(id)}`);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
  }, [navigate]);

  useEffect(() => {
    setActions(
      <button
        type="button"
        onClick={createBlank}
        className="px-4 py-2 rounded-full bg-accent text-white text-xs font-bold shadow-md hover:opacity-95"
      >
        + 新建空白稿
      </button>
    );
    return () => setActions(null);
  }, [setActions, createBlank]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return items;
    return items.filter(
      (row) =>
        (row.title || "").toLowerCase().includes(s) ||
        (row.summary || "").toLowerCase().includes(s) ||
        (row.id || "").toLowerCase().includes(s)
    );
  }, [items, q]);

  return (
    <div className="space-y-6">
      <nav className="text-[11px] font-mono tracking-wider text-muted border-b border-border-subtle pb-3">
        <span className="opacity-60">* 当前: </span>
        <span className="text-ink font-bold">整理稿库</span>
        <span className="opacity-40 ml-1">/drafts</span>
      </nav>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-ink tracking-tight">整理稿库</h1>
          <p className="text-muted text-sm mt-3 max-w-xl leading-relaxed">
            咨询阶段生成的案件要点；可编辑或作为卷宗基础开启庭审。
          </p>
        </div>
        {loading ? <span className="text-[12px] text-muted shrink-0">加载中…</span> : null}
      </div>

      <div className="parchment-card rounded-[1.25rem] overflow-hidden border border-[rgba(56,31,16,0.1)] shadow-[var(--shadow)]">
        <div className="px-4 md:px-6 py-4 border-b border-[rgba(56,31,16,0.08)] bg-[rgba(255,255,255,0.35)] flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <iconify-icon
              icon="lucide:search"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted opacity-60 pointer-events-none text-lg"
            />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="按标题、摘要、ID 筛选…"
              className="w-full rounded-full border border-[rgba(56,31,16,0.1)] bg-white/50 py-2.5 pl-10 pr-4 text-[13px] text-ink placeholder:text-muted/70"
            />
          </div>
        </div>
        {error ? (
          <div className="rounded-[12px] border border-red-300/50 bg-red-50/80 px-4 py-2 text-[13px] text-red-900 m-4">
            {error}
          </div>
        ) : null}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead className="bg-[rgba(167,131,66,0.08)] text-muted text-[10px] uppercase tracking-[0.14em]">
              <tr>
                <th className="px-4 md:px-6 py-4 font-bold border-b border-[rgba(56,31,16,0.08)]">标题</th>
                <th className="px-4 py-4 font-bold border-b border-[rgba(56,31,16,0.08)] hidden md:table-cell">
                  摘要
                </th>
                <th className="px-4 py-4 font-bold border-b border-[rgba(56,31,16,0.08)]">更新</th>
                <th className="px-4 py-4 font-bold border-b border-[rgba(56,31,16,0.08)] hidden sm:table-cell">
                  来源会话
                </th>
                <th className="px-4 md:px-6 py-4 font-bold border-b border-[rgba(56,31,16,0.08)] text-right">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(56,31,16,0.07)] bg-white/10">
              {items.length === 0 && !loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-muted">
                    暂无整理稿。可从法律咨询生成，或点击「新建空白稿」。
                  </td>
                </tr>
              ) : filtered.length === 0 && !loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-muted">
                    无匹配结果，请调整筛选关键词。
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-[rgba(167,131,66,0.04)] transition-colors">
                    <td className="px-4 md:px-6 py-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-[rgba(167,131,66,0.12)] flex items-center justify-center text-gold border border-[rgba(167,131,66,0.22)] shrink-0">
                          <iconify-icon icon="lucide:file-text" className="text-xl" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-ink truncate">{row.title || row.id}</div>
                          <div className="text-[10px] text-muted/70 font-mono truncate">ID: {row.id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-5 text-muted max-w-[260px] truncate hidden md:table-cell">
                      {row.summary || "—"}
                    </td>
                    <td className="px-4 py-5 text-muted whitespace-nowrap font-mono text-[12px] opacity-90">
                      {(row.updatedAt || row.createdAt || "").slice(0, 10)}
                    </td>
                    <td className="px-4 py-5 font-mono text-[10px] text-muted hidden sm:table-cell">
                      {row.consultSessionId ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black/[0.04] border border-black/[0.06]">
                          <iconify-icon icon="lucide:hash" className="text-[9px]" />
                          {row.consultSessionId}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 md:px-6 py-5 text-right whitespace-nowrap">
                      <Link
                        to={`/drafts/${encodeURIComponent(row.id)}`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[rgba(56,31,16,0.1)] text-[12px] font-bold text-muted hover:bg-white hover:text-ink mr-2"
                      >
                        <iconify-icon icon="lucide:pencil-line" />
                        编辑
                      </Link>
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-accent text-white text-[12px] font-bold shadow-sm hover:opacity-95"
                        onClick={async () => {
                          const r = await fetch("/api/cases", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ briefId: row.id }),
                          });
                          const j = await r.json();
                          if (r.ok && j.item?.id) {
                            window.location.href = `/courtroom?caseId=${encodeURIComponent(j.item.id)}`;
                          }
                        }}
                      >
                        <iconify-icon icon="lucide:gavel" />
                        进庭
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
