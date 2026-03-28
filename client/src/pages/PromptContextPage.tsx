import { useCallback, useEffect, useState } from "react";
import { useTopBarActions } from "../context/TopBarActionsContext";

type ContextCard = {
  id: string;
  title: string;
  body: string;
  enabled: boolean;
  sortOrder?: number;
  sourceCaseId?: string;
  sourceRunId?: string;
  createdAt?: string;
  updatedAt?: string;
};

type PendingItem = {
  id: string;
  kind: string;
  sourceReviewId?: string;
  field?: string;
  previewText: string;
  payload?: { title?: string; body?: string };
  createdAt?: string;
};

type LibDoc = {
  items: ContextCard[];
  pending: PendingItem[];
  injectMaxChars: number;
};

type Profile = {
  base: string;
  modes: { consult: string; plaintiff: string; defendant: string; judge: string };
  meta: Record<string, unknown>;
};

const MODE_KEYS = ["consult", "plaintiff", "defendant", "judge"] as const;

export default function PromptContextPage() {
  const { setActions } = useTopBarActions();
  const [tab, setTab] = useState<"cards" | "prompt" | "pending">("cards");
  const [lib, setLib] = useState<LibDoc>({ items: [], pending: [], injectMaxChars: 8000 });
  const [profile, setProfile] = useState<Profile>({
    base: "",
    modes: { consult: "", plaintiff: "", defendant: "", judge: "" },
    meta: {},
  });
  const [modeTab, setModeTab] = useState<(typeof MODE_KEYS)[number]>("consult");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [reviews, setReviews] = useState<{ id: string; title?: string; createdAt?: string }[]>([]);
  const [pickReviewId, setPickReviewId] = useState("");
  const [pickField, setPickField] = useState("excerpt");
  const [pickKind, setPickKind] = useState<"context" | "prompt">("context");

  const loadAll = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/context-library").then((r) => r.json()),
      fetch("/api/prompt-profile").then((r) => r.json()),
    ])
      .then(([libData, prof]) => {
        setLib({
          items: Array.isArray(libData.items) ? libData.items : [],
          pending: Array.isArray(libData.pending) ? libData.pending : [],
          injectMaxChars: typeof libData.injectMaxChars === "number" ? libData.injectMaxChars : 8000,
        });
        setProfile({
          base: String(prof.base || ""),
          modes: {
            consult: String(prof.modes?.consult || ""),
            plaintiff: String(prof.modes?.plaintiff || ""),
            defendant: String(prof.modes?.defendant || ""),
            judge: String(prof.modes?.judge || ""),
          },
          meta: prof.meta && typeof prof.meta === "object" ? prof.meta : {},
        });
      })
      .catch((e) => setError(String(e.message || e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const saveLibrary = useCallback(async () => {
    setSaving(true);
    setError("");
    try {
      const r = await fetch("/api/context-library", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lib),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "保存失败");
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setSaving(false);
    }
  }, [lib]);

  const saveProfile = useCallback(async () => {
    setSaving(true);
    setError("");
    try {
      const r = await fetch("/api/prompt-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "保存失败");
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setSaving(false);
    }
  }, [profile]);

  useEffect(() => {
    const label =
      tab === "cards" ? "保存上下文库" : tab === "prompt" ? "保存 Prompt" : null;
    if (!label) {
      setActions(null);
      return () => setActions(null);
    }
    setActions(
      <button
        type="button"
        disabled={saving || loading}
        onClick={() => void (tab === "cards" ? saveLibrary() : saveProfile())}
        className="px-4 py-2 rounded-full bg-accent text-white text-xs font-bold shadow-md hover:opacity-95 disabled:opacity-50"
      >
        {saving ? "保存中…" : label}
      </button>
    );
    return () => setActions(null);
  }, [setActions, tab, saving, loading, saveLibrary, saveProfile]);

  const openArchiveModal = useCallback(() => {
    setError("");
    fetch("/api/reviews")
      .then((r) => r.json())
      .then((d) => setReviews(Array.isArray(d.items) ? d.items : []))
      .catch(() => setReviews([]));
    setModalOpen(true);
  }, []);

  const extractFromReview = useCallback(async () => {
    if (!pickReviewId) {
      setError("请选择归档条目");
      return;
    }
    try {
      const r = await fetch("/api/prompt-context/extract-from-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewId: pickReviewId,
          field: pickField,
          kind: pickKind,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "抽取失败");
      setModalOpen(false);
      loadAll();
      setTab("pending");
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
  }, [pickReviewId, pickField, pickKind, loadAll]);

  const mergePending = useCallback(
    async (pendingId: string, target: "card" | "prompt") => {
      setError("");
      try {
        const r = await fetch("/api/prompt-context/pending/merge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pendingId, target }),
        });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "合并失败");
        loadAll();
        if (target === "prompt") {
          const pr = await fetch("/api/prompt-profile").then((x) => x.json());
          setProfile({
            base: String(pr.base || ""),
            modes: {
              consult: String(pr.modes?.consult || ""),
              plaintiff: String(pr.modes?.plaintiff || ""),
              defendant: String(pr.modes?.defendant || ""),
              judge: String(pr.modes?.judge || ""),
            },
            meta: pr.meta && typeof pr.meta === "object" ? pr.meta : {},
          });
        }
      } catch (e) {
        setError(String(e instanceof Error ? e.message : e));
      }
    },
    [loadAll]
  );

  const dropPending = useCallback(
    async (id: string) => {
      setError("");
      try {
        const r = await fetch(`/api/prompt-context/pending?id=${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        if (!r.ok) {
          const j = await r.json();
          throw new Error(j.error || "删除失败");
        }
        loadAll();
      } catch (e) {
        setError(String(e instanceof Error ? e.message : e));
      }
    },
    [loadAll]
  );

  const addCard = useCallback(() => {
    const id = `ctx_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
    const now = new Date().toISOString();
    setLib((L) => ({
      ...L,
      items: [
        ...L.items,
        {
          id,
          title: "新卡片",
          body: "",
          enabled: true,
          sortOrder: L.items.length,
          createdAt: now,
          updatedAt: now,
        },
      ],
    }));
  }, []);

  const updateCard = useCallback((id: string, patch: Partial<ContextCard>) => {
    setLib((L) => ({
      ...L,
      items: L.items.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c)),
    }));
  }, []);

  const removeCard = useCallback((id: string) => {
    setLib((L) => ({ ...L, items: L.items.filter((c) => c.id !== id) }));
  }, []);

  const moveCard = useCallback((id: string, dir: -1 | 1) => {
    setLib((L) => {
      const idx = L.items.findIndex((c) => c.id === id);
      if (idx < 0) return L;
      const j = idx + dir;
      if (j < 0 || j >= L.items.length) return L;
      const next = [...L.items];
      [next[idx], next[j]] = [next[j], next[idx]];
      return {
        ...L,
        items: next.map((c, i) => ({ ...c, sortOrder: i })),
      };
    });
  }, []);

  if (loading) {
    return <div className="parchment-card rounded-[20px] p-6 text-muted">加载中…</div>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-4xl font-bold text-ink tracking-tight">上下文与 Prompt</h1>
        <p className="text-muted text-sm mt-3 max-w-2xl leading-relaxed">
          管理可注入庭审与咨询的上下文卡片，以及各模式 Prompt 基座；支持从归档抽取待确认条目。
        </p>
      </div>

      <div className="surface-switch flex-wrap">
        {(
          [
            ["cards", "上下文卡片"],
            ["prompt", "Prompt（基底+模式）"],
            ["pending", "待确认"],
          ] as const
        ).map(([k, lab]) => (
          <button
            key={k}
            type="button"
            className={tab === k ? "is-active" : ""}
            onClick={() => setTab(k)}
          >
            {lab}
          </button>
        ))}
      </div>
      {error ? (
        <div className="rounded-[12px] border border-red-300/50 bg-red-50/80 px-4 py-2 text-[13px] text-red-900">
          {error}
        </div>
      ) : null}

      {tab === "cards" && (
        <div className="parchment-card rounded-[20px] p-6 space-y-4">
          <div className="flex flex-wrap gap-4 items-end">
            <label className="text-[13px] text-ink">
              注入总字符上限
              <input
                type="number"
                min={100}
                max={100000}
                className="ml-2 w-28 rounded-[10px] border border-[rgba(56,31,16,0.12)] px-2 py-1 text-[13px]"
                value={lib.injectMaxChars}
                onChange={(e) =>
                  setLib((L) => ({ ...L, injectMaxChars: Number(e.target.value) || 8000 }))
                }
              />
            </label>
            <button
              type="button"
              onClick={addCard}
              className="px-4 py-2 rounded-full border border-border text-[12px] font-bold text-ink"
            >
              + 新卡片
            </button>
            <button
              type="button"
              onClick={openArchiveModal}
              className="px-4 py-2 rounded-full border border-border text-[12px] font-bold text-ink"
            >
              从归档抽取…
            </button>
          </div>
          <ul className="space-y-3">
            {lib.items.map((c) => (
              <li
                key={c.id}
                className="rounded-[16px] border border-[rgba(56,31,16,0.1)] bg-white/35 p-4 space-y-2"
              >
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <label className="flex items-center gap-2 text-[12px]">
                    <input
                      type="checkbox"
                      checked={c.enabled}
                      onChange={(e) => updateCard(c.id, { enabled: e.target.checked })}
                    />
                    启用
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="text-[11px] text-muted"
                      onClick={() => moveCard(c.id, -1)}
                    >
                      上移
                    </button>
                    <button
                      type="button"
                      className="text-[11px] text-muted"
                      onClick={() => moveCard(c.id, 1)}
                    >
                      下移
                    </button>
                    <button
                      type="button"
                      className="text-[11px] text-red-800"
                      onClick={() => removeCard(c.id)}
                    >
                      删除
                    </button>
                  </div>
                </div>
                <input
                  className="w-full rounded-[12px] border border-[rgba(56,31,16,0.1)] px-3 py-2 text-[14px] font-bold"
                  value={c.title}
                  onChange={(e) => updateCard(c.id, { title: e.target.value })}
                />
                <textarea
                  rows={4}
                  className="w-full rounded-[12px] border border-[rgba(56,31,16,0.1)] px-3 py-2 text-[13px] resize-y"
                  value={c.body}
                  onChange={(e) => updateCard(c.id, { body: e.target.value })}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "prompt" && (
        <div className="parchment-card rounded-[20px] p-6 space-y-4">
          <label className="block text-[11px] uppercase tracking-widest text-gold font-bold">共享基底</label>
          <textarea
            rows={6}
            className="w-full rounded-[16px] border border-[rgba(56,31,16,0.12)] bg-white/40 px-4 py-3 text-[14px]"
            value={profile.base}
            onChange={(e) => setProfile((p) => ({ ...p, base: e.target.value }))}
          />
          <div className="flex flex-wrap gap-2">
            {MODE_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                className={`px-3 py-1.5 rounded-full text-[12px] font-bold ${
                  modeTab === k ? "bg-accent text-white" : "border border-border text-muted"
                }`}
                onClick={() => setModeTab(k)}
              >
                {k}
              </button>
            ))}
          </div>
          <textarea
            rows={8}
            className="w-full rounded-[16px] border border-[rgba(56,31,16,0.12)] bg-white/40 px-4 py-3 text-[14px]"
            value={profile.modes[modeTab]}
            onChange={(e) =>
              setProfile((p) => ({
                ...p,
                modes: { ...p.modes, [modeTab]: e.target.value },
              }))
            }
          />
          <label className="block text-[12px] text-muted">changelog（写入 meta）</label>
          <input
            className="w-full rounded-[12px] border border-[rgba(56,31,16,0.1)] px-3 py-2 text-[13px]"
            value={String(profile.meta.changelog || "")}
            onChange={(e) =>
              setProfile((p) => ({
                ...p,
                meta: { ...p.meta, changelog: e.target.value },
              }))
            }
          />
        </div>
      )}

      {tab === "pending" && (
        <div className="parchment-card rounded-[20px] p-6 space-y-4">
          <button
            type="button"
            onClick={openArchiveModal}
            className="px-4 py-2 rounded-full border border-border text-[12px] font-bold"
          >
            从归档抽取…
          </button>
          {lib.pending.length === 0 ? (
            <p className="text-muted text-[13px]">暂无待确认项。</p>
          ) : (
            <ul className="space-y-3">
              {lib.pending.map((p) => (
                <li
                  key={p.id}
                  className="rounded-[14px] border border-[rgba(56,31,16,0.1)] bg-white/35 p-4 space-y-2"
                >
                  <p className="text-[11px] text-muted font-mono">{p.id}</p>
                  <p className="text-[12px]">
                    {p.kind} · {p.field} · review {p.sourceReviewId}
                  </p>
                  <p className="text-[13px] text-ink/90 whitespace-pre-wrap line-clamp-6">{p.previewText}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-full bg-accent text-white text-[12px] font-bold"
                      onClick={() => void mergePending(p.id, "card")}
                    >
                      并入卡片库
                    </button>
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-full border border-border text-[12px] font-bold"
                      onClick={() => void mergePending(p.id, "prompt")}
                    >
                      合并到 Prompt
                    </button>
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-full text-[12px] text-red-800"
                      onClick={() => void dropPending(p.id)}
                    >
                      丢弃
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="parchment-card max-w-lg w-full p-6 space-y-4 rounded-[20px] shadow-xl">
            <h3 className="font-display text-lg font-bold">从归档抽取</h3>
            <label className="block text-[12px] text-muted">归档条目</label>
            <select
              className="w-full rounded-[12px] border border-border px-3 py-2 text-[13px]"
              value={pickReviewId}
              onChange={(e) => setPickReviewId(e.target.value)}
            >
              <option value="">请选择</option>
              {reviews.map((r) => (
                <option key={r.id} value={r.id}>
                  {(r.title || r.id).slice(0, 48)} · {String(r.createdAt || "").slice(0, 10)}
                </option>
              ))}
            </select>
            <label className="block text-[12px] text-muted">字段</label>
            <select
              className="w-full rounded-[12px] border border-border px-3 py-2 text-[13px]"
              value={pickField}
              onChange={(e) => setPickField(e.target.value)}
            >
              <option value="excerpt">excerpt</option>
              <option value="judgeReason">judgeReason</option>
              <option value="issueDigest">issueDigest</option>
              <option value="evidenceDigest">evidenceDigest</option>
            </select>
            <label className="block text-[12px] text-muted">待确认类型</label>
            <select
              className="w-full rounded-[12px] border border-border px-3 py-2 text-[13px]"
              value={pickKind}
              onChange={(e) => setPickKind(e.target.value as "context" | "prompt")}
            >
              <option value="context">上下文（并入卡片）</option>
              <option value="prompt">Prompt（合并到 consult 模式）</option>
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                className="px-4 py-2 rounded-full border border-border text-[13px]"
                onClick={() => setModalOpen(false)}
              >
                取消
              </button>
              <button
                type="button"
                className="px-4 py-2 rounded-full bg-accent text-white text-[13px] font-bold"
                onClick={() => void extractFromReview()}
              >
                加入待确认
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
