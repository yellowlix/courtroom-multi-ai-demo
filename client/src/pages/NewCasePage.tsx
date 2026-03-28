import { useCallback, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

export default function NewCasePage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [caseType, setCaseType] = useState("劳动仲裁");
  const [summary, setSummary] = useState("");
  const [plaintiffClaim, setPlaintiffClaim] = useState("");
  const [defendantDirection, setDefendantDirection] = useState("");
  const [evidenceNotes, setEvidenceNotes] = useState("");
  const [caseText, setCaseText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = useCallback(async () => {
    setSaving(true);
    setError("");
    try {
      const r = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          caseType,
          summary,
          plaintiffClaim,
          defendantDirection,
          evidenceNotes,
          caseText,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "保存失败");
      const id = j.item?.id;
      if (id) navigate(`/matters?tab=cases&caseId=${encodeURIComponent(id)}`);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setSaving(false);
    }
  }, [title, caseType, summary, plaintiffClaim, defendantDirection, evidenceNotes, caseText, navigate]);

  return (
    <div className="space-y-6">
      <nav className="text-[11px] font-mono tracking-wider text-muted border-b border-border-subtle pb-3">
        <span className="opacity-60">* 当前: </span>
        <Link to="/matters?tab=cases" className="text-ink font-bold hover:text-accent">
          我的纠纷
        </Link>
        <span className="mx-2 opacity-40">/</span>
        <span className="text-ink font-bold">新建案件</span>
        <span className="opacity-40 ml-1">/cases/new</span>
      </nav>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-ink tracking-tight">新建案件</h1>
          <p className="text-muted text-sm mt-3 max-w-xl leading-relaxed">
            次要兼容入口：可直接录入卷宗字段；整理稿进庭仍为主路径。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/matters?tab=cases"
            className="px-5 py-2.5 rounded-full border border-[rgba(56,31,16,0.12)] text-[12px] font-bold text-ink/85 hover:bg-white/40"
          >
            取消
          </Link>
          <button
            type="button"
            disabled={saving}
            onClick={() => void submit()}
            className="px-5 py-2.5 rounded-full bg-accent text-white text-[12px] font-bold shadow-md hover:opacity-95 disabled:opacity-50"
          >
            {saving ? "保存中…" : "保存并进入纠纷列表"}
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-[12px] border border-red-300/50 bg-red-50/80 px-4 py-2 text-[13px] text-red-900">
          {error}
        </div>
      ) : null}

      <div className="parchment-card rounded-[2rem] p-6 md:p-8 space-y-8 border-[rgba(56,31,16,0.1)] shadow-[var(--shadow)]">
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-ink flex items-center gap-2">
            <iconify-icon icon="lucide:file-text" className="text-gold text-2xl" />
            基本信息
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-2">
              <span className="text-[11px] uppercase tracking-widest text-gold font-bold">案名</span>
              <input
                className="w-full rounded-[16px] border border-[rgba(56,31,16,0.12)] bg-white/45 px-4 py-3 text-[14px] text-ink"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：解除劳动合同争议"
              />
            </label>
            <label className="block space-y-2">
              <span className="text-[11px] uppercase tracking-widest text-gold font-bold">案型</span>
              <select
                className="w-full rounded-[16px] border border-[rgba(56,31,16,0.12)] bg-white/45 px-4 py-3 text-[14px] text-ink"
                value={caseType}
                onChange={(e) => setCaseType(e.target.value)}
              >
                <option value="劳动仲裁">劳动仲裁</option>
                <option value="民事争议">民事争议</option>
              </select>
            </label>
          </div>
          <label className="block space-y-2">
            <span className="text-[11px] uppercase tracking-widest text-gold font-bold">案情摘要</span>
            <textarea
              rows={4}
              className="w-full rounded-[16px] border border-[rgba(56,31,16,0.12)] bg-white/45 px-4 py-3 text-[14px] text-ink resize-y"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="一句话概括争议焦点"
            />
          </label>
        </section>

        <section className="space-y-4 pt-2 border-t border-[rgba(56,31,16,0.08)]">
          <h2 className="font-display text-xl font-bold text-ink flex items-center gap-2">
            <iconify-icon icon="lucide:scale" className="text-gold text-2xl" />
            诉请与答辩
          </h2>
          <label className="block space-y-2">
            <span className="text-[11px] uppercase tracking-widest text-gold font-bold">申请人请求</span>
            <textarea
              rows={3}
              className="w-full rounded-[16px] border border-[rgba(56,31,16,0.12)] bg-white/45 px-4 py-3 text-[14px] text-ink resize-y"
              value={plaintiffClaim}
              onChange={(e) => setPlaintiffClaim(e.target.value)}
            />
          </label>
          <label className="block space-y-2">
            <span className="text-[11px] uppercase tracking-widest text-gold font-bold">被申请人答辩方向</span>
            <textarea
              rows={3}
              className="w-full rounded-[16px] border border-[rgba(56,31,16,0.12)] bg-white/45 px-4 py-3 text-[14px] text-ink resize-y"
              value={defendantDirection}
              onChange={(e) => setDefendantDirection(e.target.value)}
            />
          </label>
        </section>

        <section className="space-y-4 pt-2 border-t border-[rgba(56,31,16,0.08)]">
          <h2 className="font-display text-xl font-bold text-ink flex items-center gap-2">
            <iconify-icon icon="lucide:paperclip" className="text-gold text-2xl" />
            证据与线索
          </h2>
          <textarea
            rows={3}
            className="w-full rounded-[16px] border border-[rgba(56,31,16,0.12)] bg-white/45 px-4 py-3 text-[14px] text-ink resize-y"
            value={evidenceNotes}
            onChange={(e) => setEvidenceNotes(e.target.value)}
            placeholder="书面证据、时间线等"
          />
        </section>

        <section className="space-y-2 pt-2 border-t border-[rgba(56,31,16,0.08)]">
          <span className="text-[11px] uppercase tracking-widest text-gold font-bold">案情全文（可选）</span>
          <textarea
            rows={5}
            className="w-full rounded-[16px] border border-[rgba(56,31,16,0.12)] bg-white/45 px-4 py-3 text-[14px] text-ink resize-y"
            value={caseText}
            onChange={(e) => setCaseText(e.target.value)}
            placeholder="若填写全文，将优先于分项拼接"
          />
        </section>
      </div>
    </div>
  );
}
