import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTopBarActions } from "../context/TopBarActionsContext";
import { postSse } from "../lib/sseFetch";

type Msg = { role: string; content: string; createdAt?: string };

export default function ConsultPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  const sessionId = search.get("sessionId") || "";
  const { setActions } = useTopBarActions();

  const [messages, setMessages] = useState<Msg[]>([]);
  const [briefId, setBriefId] = useState("");
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState("");
  const [pendingAssistant, setPendingAssistant] = useState("");

  const loadSession = useCallback(
    (sid: string) => {
      fetch(`/api/consult-sessions?id=${encodeURIComponent(sid)}`)
        .then((r) => {
          if (!r.ok) throw new Error("无法加载会话");
          return r.json();
        })
        .then((d) => {
          setMessages(Array.isArray(d.item?.messages) ? d.item.messages : []);
          setBriefId(String(d.item?.briefId || ""));
        })
        .catch((e) => setError(String(e.message || e)));
    },
    []
  );

  useEffect(() => {
    if (sessionId) {
      loadSession(sessionId);
      return;
    }
    setError("");
    fetch("/api/consult/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create" }),
    })
      .then((r) => {
        if (!r.ok) return r.json().then((j) => Promise.reject(new Error(j.error || r.statusText)));
        return r.json();
      })
      .then((j) => {
        const id = j.item?.id;
        if (!id) throw new Error("未返回 sessionId");
        const next = new URLSearchParams(search);
        next.set("sessionId", id);
        setSearch(next, { replace: true });
      })
      .catch((e) => setError(String(e.message || e)));
  }, [sessionId, loadSession, search, setSearch]);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || !sessionId || streaming) return;
    setError("");
    setInput("");
    setStreaming(true);
    setPendingAssistant("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    let acc = "";
    try {
      await postSse(
        "/api/consult/stream",
        { sessionId, userMessage: text },
        (ev, data) => {
          if (ev === "assistant-delta" && data && typeof data === "object" && "chunk" in data) {
            const chunk = String((data as { chunk?: string }).chunk || "");
            acc += chunk;
            setPendingAssistant(acc);
          }
          if (ev === "error" && data && typeof data === "object" && "error" in data) {
            setError(String((data as { error?: string }).error));
          }
        }
      );
      setPendingAssistant("");
      loadSession(sessionId);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
      loadSession(sessionId);
    } finally {
      setStreaming(false);
    }
  }, [input, sessionId, streaming, loadSession]);

  const generateBrief = useCallback(async () => {
    if (!sessionId) return;
    setError("");
    try {
      const r = await fetch("/api/brief-drafts/from-consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consultSessionId: sessionId }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "生成失败");
      const id = j.item?.id;
      if (id) {
        setBriefId(id);
        navigate(`/drafts/${encodeURIComponent(id)}`);
      }
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
  }, [sessionId, navigate]);

  const goTrial = useCallback(async () => {
    if (!briefId) {
      setError("请先生成整理稿（与卷宗字段对齐后再进庭）。");
      return;
    }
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
          disabled={streaming || !sessionId}
          onClick={generateBrief}
          className="px-4 py-2 rounded-full border border-[rgba(63,42,29,0.15)] text-xs font-bold tracking-wide text-ink/90 hover:bg-white/50 disabled:opacity-50"
        >
          生成/更新整理稿并打开
        </button>
        <button
          type="button"
          disabled={streaming || !briefId}
          onClick={goTrial}
          className="px-4 py-2 rounded-full bg-accent text-white text-xs font-bold tracking-wide shadow-md hover:opacity-95 disabled:opacity-50"
        >
          转入模拟庭审
        </button>
      </div>
    );
    return () => setActions(null);
  }, [setActions, streaming, sessionId, briefId, generateBrief, goTrial]);

  const displayMessages = [...messages];
  if (pendingAssistant) {
    displayMessages.push({ role: "assistant", content: pendingAssistant });
  }

  return (
    <div className="space-y-6">
      <div className="parchment-card rounded-2xl overflow-hidden border border-[rgba(167,131,66,0.28)] bg-[rgba(167,131,66,0.06)] shadow-[var(--shadow)]">
        <div className="flex gap-4 p-5 md:p-6">
          <div className="w-11 h-11 rounded-full bg-white/90 flex items-center justify-center text-gold shrink-0 shadow-sm border border-[rgba(167,131,66,0.25)]">
            <iconify-icon icon="lucide:shield-alert" className="text-xl" />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-ink mb-1">免责声明</h4>
            <p className="text-[13px] leading-relaxed text-muted font-medium">
              本 AI 输出仅供参考，不构成正式法律意见或律师代理。决策前请咨询持牌专业人士。详见产品免责与 MVP 定稿。
            </p>
          </div>
        </div>
      </div>
      {error ? (
        <div className="rounded-[12px] border border-red-300/50 bg-red-50/80 px-4 py-2 text-[13px] text-red-900">
          {error}
        </div>
      ) : null}

      <div className="parchment-card rounded-[1.5rem] flex flex-col border-[rgba(56,31,16,0.12)] shadow-[var(--shadow-strong)] overflow-hidden min-h-[min(80vh,560px)]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-[rgba(56,31,16,0.08)] bg-[rgba(255,252,247,0.72)]">
          <p className="text-[12px] text-muted">
            会话{" "}
            {sessionId ? <span className="font-mono text-[11px] text-ink/80">{sessionId}</span> : "创建中…"}
            {briefId ? (
              <span className="ml-2">
                · 已关联整理稿{" "}
                <button
                  type="button"
                  className="text-accent font-bold underline"
                  onClick={() => navigate(`/drafts/${encodeURIComponent(briefId)}`)}
                >
                  {briefId}
                </button>
              </span>
            ) : null}
          </p>
        </div>

        <div className="flex-1 p-6 md:p-8 space-y-8 overflow-y-auto custom-scroll min-h-[240px]">
          {displayMessages.length === 0 ? (
            <p className="text-muted text-[13px] text-center py-8">在下方输入案情与问题，点击发送。</p>
          ) : (
            displayMessages.map((m, i) =>
              m.role === "user" ? (
                <div key={`${i}-${m.role}`} className="flex gap-4 max-w-[85%]">
                  <div className="w-10 h-10 rounded-full bg-[#e8ddca] border border-[rgba(56,31,16,0.1)] shrink-0 flex items-center justify-center text-ink shadow-sm">
                    <iconify-icon icon="lucide:user" className="text-xl" />
                  </div>
                  <div className="bg-white/90 p-5 rounded-2xl rounded-tl-none border border-[rgba(56,31,16,0.06)] shadow-sm min-w-0">
                    <p className="text-[15px] leading-relaxed text-ink whitespace-pre-wrap">{m.content}</p>
                    <div className="mt-2 text-[10px] text-muted/70 font-bold uppercase tracking-tighter">用户</div>
                  </div>
                </div>
              ) : (
                <div key={`${i}-${m.role}`} className="flex flex-row-reverse gap-4 max-w-[92%] ml-auto">
                  <div className="w-10 h-10 rounded-full bg-accent border border-[#6b1a1a] shrink-0 flex items-center justify-center text-[#fff7ef] shadow-md">
                    <iconify-icon icon="lucide:landmark" className="text-xl" />
                  </div>
                  <div className="bg-[#fffaf5] p-6 rounded-2xl rounded-tr-none border border-[rgba(167,131,66,0.22)] shadow-lg min-w-0">
                    <div className="font-display text-base font-bold mb-2 text-accent border-b border-[#8f2323]/10 pb-2 flex items-center gap-2">
                      <iconify-icon icon="lucide:scroll-text" />
                      律师专家
                    </div>
                    <div className="text-[15px] leading-relaxed text-ink whitespace-pre-wrap">{m.content}</div>
                  </div>
                </div>
              )
            )
          )}
        </div>

        <div className="border-t border-[rgba(56,31,16,0.1)] bg-[rgba(255,250,240,0.92)] p-4 md:p-5">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="输入案情与问题…"
              rows={3}
              className="flex-1 rounded-[18px] bg-white/55 border border-[rgba(56,31,16,0.1)] px-4 py-3 text-[14px] text-ink resize-y min-h-[88px] shadow-inner"
              disabled={streaming || !sessionId}
            />
            <button
              type="button"
              onClick={sendMessage}
              disabled={streaming || !sessionId || !input.trim()}
              className="shrink-0 px-8 py-3 rounded-full bg-accent text-white text-sm font-bold shadow-md hover:opacity-95 disabled:opacity-50 self-end sm:self-stretch"
            >
              {streaming ? "回复中…" : "发送"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
