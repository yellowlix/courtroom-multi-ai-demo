import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTopBarActions } from "../context/TopBarActionsContext";

type Brief = {
  id: string;
  title: string;
  summary: string;
  plaintiffClaim: string;
  defendantDirection: string;
  evidenceNotes: string;
  caseText: string;
};

const empty = (): Brief => ({
  id: "",
  title: "",
  summary: "",
  plaintiffClaim: "",
  defendantDirection: "",
  evidenceNotes: "",
  caseText: "",
});

export default function DraftEditPage() {
  const { briefId } = useParams();
  const { setActions } = useTopBarActions();
  const [form, setForm] = useState<Brief>(empty());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedOk, setSavedOk] = useState(false);

  const load = useCallback(() => {
    if (!briefId) return;
    setLoading(true);
    fetch(`/api/brief-drafts?id=${encodeURIComponent(briefId)}`)
      .then((r) => {
        if (!r.ok) throw new Error("未找到整理稿");
        return r.json();
      })
      .then((d) => {
        const it = d.item;
        setForm({
          id: it.id,
          title: String(it.title || ""),
          summary: String(it.summary || ""),
          plaintiffClaim: String(it.plaintiffClaim || ""),
          defendantDirection: String(it.defendantDirection || ""),
          evidenceNotes: String(it.evidenceNotes || ""),
          caseText: String(it.caseText || ""),
        });
      })
      .catch((e) => setError(String(e.message || e)))
      .finally(() => setLoading(false));
  }, [briefId]);

  useEffect(() => {
    load();
  }, [load]);

  const save = useCallback(async () => {
    if (!briefId) return;
    setSaving(true);
    setError("");
    setSavedOk(false);
    try {
      const r = await fetch("/api/brief-drafts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: briefId,
          title: form.title,
          summary: form.summary,
          plaintiffClaim: form.plaintiffClaim,
          defendantDirection: form.defendantDirection,
          evidenceNotes: form.evidenceNotes,
          caseText: form.caseText,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "保存失败");
      setSavedOk(true);
      setTimeout(() => setSavedOk(false), 2000);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setSaving(false);
    }
  }, [briefId, form]);

  const goTrial = useCallback(async () => {
    if (!briefId) return;
    setError("");
    try {
      const r = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "创建案件失败");
      const caseId = j.item?.id;
      if (caseId) {
        window.location.href = `/courtroom?caseId=${encodeURIComponent(caseId)}`;
      }
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
  }, [briefId]);

  useEffect(() => {
    setActions(
      <div className="flex flex-wrap gap-2 justify-end">
        <button
          type="button"
          disabled={saving || loading}
          onClick={save}
          className="px-4 py-2 rounded-full border border-[rgba(63,42,29,0.15)] text-xs font-bold text-ink/90 hover:bg-white/50 disabled:opacity-50"
        >
          {saving ? "保存中…" : "保存"}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={goTrial}
          className="px-4 py-2 rounded-full bg-accent text-white text-xs font-bold shadow-md hover:opacity-95 disabled:opacity-50"
        >
          用此稿进庭
        </button>
      </div>
    );
    return () => setActions(null);
  }, [setActions, saving, loading, save, goTrial]);

  if (loading) {
    return (
      <div className="parchment-card rounded-[20px] p-6 text-muted text-[14px]">加载中…</div>
    );
  }

  return (
    <div className="space-y-6 max-w-[880px]">
      <nav className="text-[11px] font-mono tracking-wider text-muted border-b border-border-subtle pb-3">
        <span className="opacity-60">* 当前: </span>
        <Link to="/drafts" className="text-ink font-bold hover:text-accent">
          整理稿库
        </Link>
        <span className="mx-2 opacity-40">/</span>
        <span className="text-ink font-bold">编辑</span>
        <span className="opacity-40 ml-1 font-mono text-[10px]">/drafts/:id</span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold text-ink tracking-tight">整理稿编辑</h1>
          <p className="text-[12px] text-muted font-mono mt-2">briefId: {briefId}</p>
        </div>
      </div>

      <div className="parchment-card rounded-[1.5rem] p-6 md:p-8 space-y-6 border border-[rgba(56,31,16,0.1)] shadow-[var(--shadow)]">
      {savedOk ? (
        <p className="text-[13px] text-green-800 bg-green-50/80 rounded-[10px] px-3 py-2">已保存</p>
      ) : null}
      {error ? (
        <div className="rounded-[12px] border border-red-300/50 bg-red-50/80 px-4 py-2 text-[13px] text-red-900">
          {error}
        </div>
      ) : null}
      <div className="space-y-3">
        <label className="block text-[11px] uppercase tracking-widest text-gold font-bold">标题</label>
        <input
          className="w-full rounded-[16px] border border-[rgba(56,31,16,0.12)] bg-white/40 px-4 py-3 text-[14px] text-ink"
          value={form.title}
          onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
        />
      </div>
      <div className="space-y-3 pt-2 border-t border-[rgba(56,31,16,0.06)]">
        <label className="block text-[11px] uppercase tracking-widest text-gold font-bold">案情摘要</label>
        <textarea
          rows={4}
          className="w-full rounded-[16px] border border-[rgba(56,31,16,0.12)] bg-white/40 px-4 py-3 text-[14px] text-ink resize-y"
          value={form.summary}
          onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
        />
      </div>
      <div className="space-y-3">
        <label className="block text-[11px] uppercase tracking-widest text-gold font-bold">
          仲裁请求 / 申请人主张
        </label>
        <textarea
          rows={4}
          className="w-full rounded-[16px] border border-[rgba(56,31,16,0.12)] bg-white/40 px-4 py-3 text-[14px] text-ink resize-y"
          value={form.plaintiffClaim}
          onChange={(e) => setForm((f) => ({ ...f, plaintiffClaim: e.target.value }))}
        />
      </div>
      <div className="space-y-3">
        <label className="block text-[11px] uppercase tracking-widest text-gold font-bold">被申请人答辩方向</label>
        <textarea
          rows={3}
          className="w-full rounded-[16px] border border-[rgba(56,31,16,0.12)] bg-white/40 px-4 py-3 text-[14px] text-ink resize-y"
          value={form.defendantDirection}
          onChange={(e) => setForm((f) => ({ ...f, defendantDirection: e.target.value }))}
        />
      </div>
      <div className="space-y-3">
        <label className="block text-[11px] uppercase tracking-widest text-gold font-bold">证据与线索</label>
        <textarea
          rows={3}
          className="w-full rounded-[16px] border border-[rgba(56,31,16,0.12)] bg-white/40 px-4 py-3 text-[14px] text-ink resize-y"
          value={form.evidenceNotes}
          onChange={(e) => setForm((f) => ({ ...f, evidenceNotes: e.target.value }))}
        />
      </div>
      <div className="space-y-3">
        <label className="block text-[11px] uppercase tracking-widest text-gold font-bold">
          案情全文（可选，优先于分项拼接）
        </label>
        <textarea
          rows={4}
          className="w-full rounded-[16px] border border-[rgba(56,31,16,0.12)] bg-white/40 px-4 py-3 text-[14px] text-ink resize-y"
          value={form.caseText}
          onChange={(e) => setForm((f) => ({ ...f, caseText: e.target.value }))}
        />
      </div>
      </div>
    </div>
  );
}
