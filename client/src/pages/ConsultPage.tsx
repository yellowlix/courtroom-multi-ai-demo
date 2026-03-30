import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTopBarActions } from "../context/TopBarActionsContext";
import { postSse } from "../lib/sseFetch";

type MsgAttachment = {
  id?: string;
  fileName: string;
  mimeType?: string;
  size?: number;
  kind?: string;
  textContent?: string;
};

type Msg = {
  id?: string;
  role: string;
  content: string;
  createdAt?: string;
  attachments?: MsgAttachment[];
};

type ConsultSessionSummary = {
  id: string;
  title: string;
  archived: boolean;
  briefId?: string;
  createdAt?: string;
  updatedAt?: string;
  messageCount?: number;
  lastMessagePreview?: string;
  lastActor?: string;
};

type ConsultSessionDetail = ConsultSessionSummary & {
  messages: Msg[];
};

const TEXT_EXTENSIONS = new Set([
  ".txt",
  ".md",
  ".markdown",
  ".json",
  ".csv",
  ".tsv",
  ".log",
  ".html",
  ".xml",
  ".yaml",
  ".yml"
]);

function isTextLikeFile(file: File) {
  const lowerName = file.name.toLowerCase();
  const extension = lowerName.slice(lowerName.lastIndexOf("."));
  return file.type.startsWith("text/") || TEXT_EXTENSIONS.has(extension);
}

async function toAttachment(file: File): Promise<MsgAttachment> {
  let textContent = "";
  let kind = "file";
  if (isTextLikeFile(file) && file.size <= 1024 * 512) {
    try {
      textContent = (await file.text()).trim().slice(0, 12000);
      kind = textContent ? "text" : "file";
    } catch {
      textContent = "";
    }
  }
  return {
    id: `${file.name}-${file.size}-${file.lastModified}`,
    fileName: file.name,
    mimeType: file.type || "",
    size: file.size,
    kind,
    textContent
  };
}

function formatTime(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function attachmentMeta(attachment: MsgAttachment) {
  return attachment.textContent ? "已提取正文" : "仅发送元数据";
}

export default function ConsultPage() {
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const sessionId = search.get("sessionId") || "";
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { setActions } = useTopBarActions();

  const [sessions, setSessions] = useState<ConsultSessionSummary[]>([]);
  const [currentSession, setCurrentSession] = useState<ConsultSessionDetail | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [briefId, setBriefId] = useState("");
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState("");
  const [pendingAssistant, setPendingAssistant] = useState("");
  const [sidebarQuery, setSidebarQuery] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<MsgAttachment[]>([]);
  const [loadingSidebar, setLoadingSidebar] = useState(false);
  const [loadingSession, setLoadingSession] = useState(false);
  const [readingFiles, setReadingFiles] = useState(false);

  const openSession = useCallback(
    (id: string, replace = false) => {
      navigate(`/consult?sessionId=${encodeURIComponent(id)}`, { replace });
    },
    [navigate]
  );

  const loadSessions = useCallback(async () => {
    setLoadingSidebar(true);
    try {
      const response = await fetch("/api/consult-sessions?includeArchived=1");
      if (!response.ok) {
        throw new Error("无法加载会话列表");
      }
      const data = await response.json();
      const next = Array.isArray(data.items) ? (data.items as ConsultSessionSummary[]) : [];
      setSessions(next);
      return next;
    } finally {
      setLoadingSidebar(false);
    }
  }, []);

  const loadSession = useCallback(async (id: string) => {
    setLoadingSession(true);
    try {
      const response = await fetch(`/api/consult-sessions?id=${encodeURIComponent(id)}`);
      if (!response.ok) {
        throw new Error("无法加载会话");
      }
      const data = await response.json();
      const item = data.item as ConsultSessionDetail | undefined;
      if (!item) {
        throw new Error("会话不存在");
      }
      setCurrentSession(item);
      setMessages(Array.isArray(item.messages) ? item.messages : []);
      setBriefId(String(item.briefId || ""));
      return item;
    } finally {
      setLoadingSession(false);
    }
  }, []);

  const createSession = useCallback(
    async (replace = false) => {
      const response = await fetch("/api/consult/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", title: "新咨询" })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "创建会话失败");
      }
      const nextId = String(data.item?.id || "");
      if (!nextId) {
        throw new Error("未返回 sessionId");
      }
      await loadSessions();
      openSession(nextId, replace);
      return nextId;
    },
    [loadSessions, openSession]
  );

  const updateSession = useCallback(
    async (id: string, patch: { archived?: boolean; title?: string }) => {
      const response = await fetch("/api/consult/sessions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...patch })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "更新会话失败");
      }
      await loadSessions();
      return data.item as ConsultSessionDetail | undefined;
    },
    [loadSessions]
  );

  useEffect(() => {
    let cancelled = false;
    const bootstrap = async () => {
      try {
        setError("");
        const list = await loadSessions();
        if (cancelled) return;
        if (sessionId) {
          const exists = list.find((item) => item.id === sessionId);
          if (exists) {
            await loadSession(sessionId);
            return;
          }
        }
        const fallback = list.find((item) => !item.archived) || list[0];
        if (fallback) {
          openSession(fallback.id, true);
          return;
        }
        await createSession(true);
      } catch (err) {
        if (!cancelled) {
          setError(String(err instanceof Error ? err.message : err));
        }
      }
    };
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [sessionId, loadSession, loadSessions, createSession, openSession]);

  const generateBrief = useCallback(async () => {
    if (!sessionId) return;
    setError("");
    try {
      const response = await fetch("/api/brief-drafts/from-consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consultSessionId: sessionId })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "生成失败");
      }
      const nextBriefId = String(data.item?.id || "");
      if (nextBriefId) {
        setBriefId(nextBriefId);
        await loadSessions();
        await loadSession(sessionId);
        navigate(`/drafts/${encodeURIComponent(nextBriefId)}`);
      }
    } catch (err) {
      setError(String(err instanceof Error ? err.message : err));
    }
  }, [sessionId, loadSession, loadSessions, navigate]);

  const goTrial = useCallback(async () => {
    if (!briefId) {
      setError("请先生成整理稿，再转入模拟庭审。");
      return;
    }
    setError("");
    try {
      const response = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "创建案件失败");
      }
      const caseId = String(data.item?.id || "");
      if (caseId) {
        navigate(`/courtroom?caseId=${encodeURIComponent(caseId)}`);
      }
    } catch (err) {
      setError(String(err instanceof Error ? err.message : err));
    }
  }, [briefId, navigate]);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if ((!text && pendingAttachments.length === 0) || !sessionId || streaming) {
      return;
    }
    setError("");
    setInput("");
    setStreaming(true);
    setPendingAssistant("");
    const attachments = pendingAttachments;
    setPendingAttachments([]);
    setMessages((prev) => [
      ...prev,
      {
        role: "user",
        content: text,
        createdAt: new Date().toISOString(),
        attachments
      }
    ]);
    let streamed = "";
    try {
      await postSse(
        "/api/consult/stream",
        { sessionId, userMessage: text, attachments },
        (eventName, data) => {
          if (eventName === "assistant-delta" && data && typeof data === "object" && "chunk" in data) {
            const chunk = String((data as { chunk?: string }).chunk || "");
            streamed += chunk;
            setPendingAssistant(streamed);
          }
          if (eventName === "error" && data && typeof data === "object" && "error" in data) {
            setError(String((data as { error?: string }).error || "回复失败"));
          }
        }
      );
      setPendingAssistant("");
      await loadSession(sessionId);
      await loadSessions();
    } catch (err) {
      setError(String(err instanceof Error ? err.message : err));
      await loadSession(sessionId);
      await loadSessions();
    } finally {
      setStreaming(false);
    }
  }, [input, pendingAttachments, sessionId, streaming, loadSession, loadSessions]);

  const handleArchive = useCallback(
    async (target: ConsultSessionSummary, archived: boolean) => {
      setError("");
      try {
        await updateSession(target.id, { archived });
        if (target.id === sessionId) {
          if (archived) {
            const list = await loadSessions();
            const fallback = list.find((item) => !item.archived && item.id !== target.id) || list.find((item) => !item.archived);
            if (fallback) {
              openSession(fallback.id, true);
            } else {
              await createSession(true);
            }
            return;
          }
          await loadSession(target.id);
        }
      } catch (err) {
        setError(String(err instanceof Error ? err.message : err));
      }
    },
    [createSession, loadSession, loadSessions, openSession, sessionId, updateSession]
  );

  const onPickFiles = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (files.length === 0) return;
    setReadingFiles(true);
    setError("");
    try {
      const attachments = await Promise.all(files.slice(0, 6).map((file) => toAttachment(file)));
      setPendingAttachments((prev) => [...prev, ...attachments].slice(0, 6));
    } catch (err) {
      setError(String(err instanceof Error ? err.message : err));
    } finally {
      setReadingFiles(false);
    }
  }, []);

  useEffect(() => {
    setActions(
      <div className="flex flex-wrap gap-2 justify-end">
        <button
          type="button"
          disabled={streaming || !sessionId}
          onClick={() => void generateBrief()}
          className="px-4 py-2 rounded-full border border-[rgba(63,42,29,0.15)] text-xs font-bold tracking-wide text-ink/90 hover:bg-white/50 disabled:opacity-50"
        >
          生成/更新整理稿并打开
        </button>
        <button
          type="button"
          disabled={streaming || !briefId}
          onClick={() => void goTrial()}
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

  const filteredSessions = useMemo(() => {
    const query = sidebarQuery.trim().toLowerCase();
    if (!query) return sessions;
    return sessions.filter((item) => {
      const haystack = [item.title, item.lastMessagePreview || ""].join(" ").toLowerCase();
      return haystack.includes(query);
    });
  }, [sessions, sidebarQuery]);

  const activeSessions = filteredSessions.filter((item) => !item.archived);
  const archivedSessions = filteredSessions.filter((item) => item.archived);

  return (
    <div className="grid gap-6 xl:grid-cols-[320px,minmax(0,1fr)] min-h-[min(82vh,880px)]">
      <aside className="parchment-card rounded-[1.75rem] border border-[rgba(56,31,16,0.12)] shadow-[var(--shadow-strong)] overflow-hidden flex flex-col min-h-[min(82vh,880px)]">
        <div className="px-5 py-5 border-b border-[rgba(56,31,16,0.08)] bg-[rgba(255,252,247,0.8)]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.24em] text-muted">Consult</p>
              <h2 className="font-display text-2xl text-ink">法律咨询</h2>
            </div>
            <button
              type="button"
              onClick={() => void createSession()}
              className="w-11 h-11 rounded-2xl bg-[#8f2323] text-white shadow-md flex items-center justify-center hover:opacity-95"
              aria-label="新建对话"
            >
              <iconify-icon icon="lucide:square-pen" className="text-lg" />
            </button>
          </div>
          <label className="mt-4 flex items-center gap-3 rounded-2xl bg-white/80 border border-[rgba(56,31,16,0.08)] px-3 py-3 shadow-sm">
            <iconify-icon icon="lucide:search" className="text-base text-muted" />
            <input
              value={sidebarQuery}
              onChange={(event) => setSidebarQuery(event.target.value)}
              placeholder="搜索会话"
              className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted/70"
            />
          </label>
        </div>

        <div className="flex-1 overflow-y-auto custom-scroll px-4 py-4 space-y-5">
          <section className="space-y-2">
            <div className="flex items-center justify-between px-2">
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted">进行中</p>
              <span className="text-[11px] text-muted">{activeSessions.length}</span>
            </div>
            <div className="space-y-2">
              {activeSessions.map((item) => {
                const active = item.id === sessionId;
                return (
                  <div
                    key={item.id}
                    className={`group rounded-[1.2rem] border transition ${
                      active
                        ? "border-[#8f2323]/40 bg-[#fff7ef] shadow-sm"
                        : "border-transparent bg-white/55 hover:border-[rgba(56,31,16,0.08)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openSession(item.id)}
                      className="w-full text-left px-4 py-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-ink truncate">{item.title || "未命名会话"}</div>
                          <div className="mt-1 text-[12px] leading-5 text-muted line-clamp-2">
                            {item.lastMessagePreview || "新建会话，等待输入案情。"}
                          </div>
                        </div>
                        <span className="text-[10px] text-muted shrink-0">{formatTime(item.updatedAt)}</span>
                      </div>
                    </button>
                    <div className="px-4 pb-3 flex items-center justify-between gap-3">
                      <span className="text-[10px] uppercase tracking-[0.18em] text-muted">
                        {item.lastActor === "assistant" ? "律师回复" : item.messageCount ? "用户更新" : "空白会话"}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleArchive(item, true)}
                        className="opacity-0 group-hover:opacity-100 transition text-[11px] font-bold text-muted hover:text-accent"
                      >
                        归档
                      </button>
                    </div>
                  </div>
                );
              })}
              {!loadingSidebar && activeSessions.length === 0 ? (
                <div className="rounded-[1.2rem] border border-dashed border-[rgba(56,31,16,0.12)] px-4 py-5 text-sm text-muted">
                  没有匹配的进行中会话。可以新建一条咨询，或搜索归档记录。
                </div>
              ) : null}
            </div>
          </section>

          <section className="space-y-2">
            <div className="flex items-center justify-between px-2">
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted">已归档</p>
              <span className="text-[11px] text-muted">{archivedSessions.length}</span>
            </div>
            <div className="space-y-2">
              {archivedSessions.map((item) => {
                const active = item.id === sessionId;
                return (
                  <div
                    key={item.id}
                    className={`group rounded-[1.2rem] border transition ${
                      active
                        ? "border-[#8f2323]/30 bg-white/80 shadow-sm"
                        : "border-transparent bg-[rgba(255,255,255,0.42)] hover:border-[rgba(56,31,16,0.08)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openSession(item.id)}
                      className="w-full text-left px-4 py-3"
                    >
                      <div className="text-sm font-bold text-ink truncate">{item.title || "未命名会话"}</div>
                      <div className="mt-1 text-[12px] leading-5 text-muted line-clamp-2">
                        {item.lastMessagePreview || "已归档空白会话"}
                      </div>
                    </button>
                    <div className="px-4 pb-3 flex items-center justify-between gap-3">
                      <span className="text-[10px] text-muted">{formatTime(item.updatedAt)}</span>
                      <button
                        type="button"
                        onClick={() => void handleArchive(item, false)}
                        className="opacity-0 group-hover:opacity-100 transition text-[11px] font-bold text-muted hover:text-accent"
                      >
                        恢复
                      </button>
                    </div>
                  </div>
                );
              })}
              {!loadingSidebar && archivedSessions.length === 0 ? (
                <div className="rounded-[1.2rem] border border-dashed border-[rgba(56,31,16,0.12)] px-4 py-5 text-sm text-muted">
                  归档区为空，适合收纳已转成整理稿或已进入庭审的咨询记录。
                </div>
              ) : null}
            </div>
          </section>
        </div>
      </aside>

      <div className="space-y-5 min-w-0">
        <div className="parchment-card rounded-2xl overflow-hidden border border-[rgba(167,131,66,0.28)] bg-[rgba(167,131,66,0.06)] shadow-[var(--shadow)]">
          <div className="flex gap-4 p-5 md:p-6">
            <div className="w-11 h-11 rounded-full bg-white/90 flex items-center justify-center text-gold shrink-0 shadow-sm border border-[rgba(167,131,66,0.25)]">
              <iconify-icon icon="lucide:shield-alert" className="text-xl" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-ink mb-1">免责声明</h4>
              <p className="text-[13px] leading-relaxed text-muted font-medium">
                本 AI 输出仅供参考，不构成正式法律意见或律师代理。决策前请咨询持牌专业人士。支持在对话中上传文本类材料，非文本文件当前会以文件名与类型辅助分析。
              </p>
            </div>
          </div>
        </div>

        {error ? (
          <div className="rounded-[12px] border border-red-300/50 bg-red-50/80 px-4 py-2 text-[13px] text-red-900">
            {error}
          </div>
        ) : null}

        <section className="parchment-card rounded-[1.75rem] border-[rgba(56,31,16,0.12)] shadow-[var(--shadow-strong)] overflow-hidden min-h-[min(76vh,760px)] flex flex-col">
          <header className="px-5 py-4 border-b border-[rgba(56,31,16,0.08)] bg-[rgba(255,252,247,0.72)] flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-2xl text-ink truncate">
                  {currentSession?.title || "新咨询"}
                </h3>
                {currentSession?.archived ? (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[rgba(143,35,35,0.08)] text-accent">
                    已归档
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-[12px] text-muted">
                {sessionId ? (
                  <>
                    会话 <span className="font-mono text-[11px] text-ink/80">{sessionId}</span>
                    {briefId ? (
                      <>
                        {" "}
                        · 已关联整理稿{" "}
                        <button
                          type="button"
                          className="text-accent font-bold underline"
                          onClick={() => navigate(`/drafts/${encodeURIComponent(briefId)}`)}
                        >
                          {briefId}
                        </button>
                      </>
                    ) : null}
                  </>
                ) : (
                  "正在准备会话"
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void createSession()}
                className="px-3.5 py-2 rounded-full border border-[rgba(56,31,16,0.12)] text-xs font-bold text-ink hover:bg-white/60"
              >
                新建对话
              </button>
              {currentSession ? (
                <button
                  type="button"
                  onClick={() => void handleArchive(currentSession, !currentSession.archived)}
                  className="px-3.5 py-2 rounded-full border border-[rgba(56,31,16,0.12)] text-xs font-bold text-ink hover:bg-white/60"
                >
                  {currentSession.archived ? "恢复会话" : "归档会话"}
                </button>
              ) : null}
            </div>
          </header>

          <div className="flex-1 overflow-y-auto custom-scroll px-6 md:px-8 py-6 md:py-7 space-y-8 min-h-[320px]">
            {loadingSession && displayMessages.length === 0 ? (
              <div className="text-sm text-muted">正在载入会话内容…</div>
            ) : null}

            {!loadingSession && displayMessages.length === 0 ? (
              <div className="rounded-[1.5rem] border border-dashed border-[rgba(56,31,16,0.12)] bg-white/55 px-6 py-10 text-center">
                <p className="text-lg font-display text-ink">从这里开始一轮新的法律咨询</p>
                <p className="mt-3 text-[13px] leading-6 text-muted">
                  可以直接描述案情，也可以先上传聊天记录、合同、仲裁裁决、工资表等文本材料，再让系统帮你梳理争点和证据缺口。
                </p>
              </div>
            ) : null}

            {displayMessages.map((message, index) =>
              message.role === "user" ? (
                <div key={`${index}-${message.role}`} className="flex gap-4 max-w-[88%]">
                  <div className="w-10 h-10 rounded-full bg-[#e8ddca] border border-[rgba(56,31,16,0.1)] shrink-0 flex items-center justify-center text-ink shadow-sm">
                    <iconify-icon icon="lucide:user" className="text-xl" />
                  </div>
                  <div className="bg-white/92 p-5 rounded-2xl rounded-tl-none border border-[rgba(56,31,16,0.06)] shadow-sm min-w-0 flex-1">
                    {message.content ? (
                      <p className="text-[15px] leading-relaxed text-ink whitespace-pre-wrap">{message.content}</p>
                    ) : null}
                    {Array.isArray(message.attachments) && message.attachments.length > 0 ? (
                      <div className={`${message.content ? "mt-4" : ""} flex flex-wrap gap-2`}>
                        {message.attachments.map((attachment) => (
                          <div
                            key={attachment.id || attachment.fileName}
                            className="rounded-2xl border border-[rgba(56,31,16,0.1)] bg-[rgba(248,243,234,0.95)] px-3 py-2 min-w-[180px]"
                          >
                            <div className="flex items-center gap-2 text-[13px] font-bold text-ink">
                              <iconify-icon icon="lucide:paperclip" />
                              <span className="truncate">{attachment.fileName}</span>
                            </div>
                            <div className="mt-1 text-[11px] text-muted">
                              {attachment.mimeType || "未知类型"} · {attachmentMeta(attachment)}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    <div className="mt-3 text-[10px] text-muted/70 font-bold uppercase tracking-[0.18em]">
                      用户
                    </div>
                  </div>
                </div>
              ) : (
                <div key={`${index}-${message.role}`} className="flex flex-row-reverse gap-4 max-w-[94%] ml-auto">
                  <div className="w-10 h-10 rounded-full bg-accent border border-[#6b1a1a] shrink-0 flex items-center justify-center text-[#fff7ef] shadow-md">
                    <iconify-icon icon="lucide:landmark" className="text-xl" />
                  </div>
                  <div className="bg-[#fffaf5] p-6 rounded-2xl rounded-tr-none border border-[rgba(167,131,66,0.22)] shadow-lg min-w-0">
                    <div className="font-display text-base font-bold mb-2 text-accent border-b border-[#8f2323]/10 pb-2 flex items-center gap-2">
                      <iconify-icon icon="lucide:scroll-text" />
                      法律专家
                    </div>
                    <div className="text-[15px] leading-relaxed text-ink whitespace-pre-wrap">{message.content}</div>
                  </div>
                </div>
              )
            )}
          </div>

          <footer className="border-t border-[rgba(56,31,16,0.1)] bg-[rgba(255,250,240,0.94)] p-4 md:p-5">
            {pendingAttachments.length > 0 ? (
              <div className="mb-3 flex flex-wrap gap-2">
                {pendingAttachments.map((attachment) => (
                  <div
                    key={attachment.id || attachment.fileName}
                    className="inline-flex items-center gap-2 rounded-full bg-white/80 border border-[rgba(56,31,16,0.1)] px-3 py-2 text-[12px] text-ink"
                  >
                    <iconify-icon icon="lucide:file-text" />
                    <span className="max-w-[180px] truncate">{attachment.fileName}</span>
                    <span className="text-muted">{attachmentMeta(attachment)}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingAttachments((prev) => prev.filter((item) => (item.id || item.fileName) !== (attachment.id || attachment.fileName)))
                      }
                      className="text-muted hover:text-accent"
                      aria-label={`移除 ${attachment.fileName}`}
                    >
                      <iconify-icon icon="lucide:x" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="rounded-[1.5rem] border border-[rgba(56,31,16,0.1)] bg-white/70 shadow-inner overflow-hidden">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="输入案情、提问，或结合上传材料提出具体诉求…"
                rows={4}
                className="w-full bg-transparent px-4 py-4 text-[14px] text-ink resize-none outline-none placeholder:text-muted/70"
                disabled={streaming || !sessionId}
              />
              <div className="border-t border-[rgba(56,31,16,0.08)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(event) => void onPickFiles(event)}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={streaming || !sessionId || readingFiles}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-full border border-[rgba(56,31,16,0.12)] text-xs font-bold text-ink hover:bg-white/60 disabled:opacity-50"
                  >
                    <iconify-icon icon="lucide:paperclip" />
                    {readingFiles ? "读取文件中…" : "发送文件"}
                  </button>
                  <span className="text-[12px] text-muted">
                    文本类文件会提取正文，其他文件先作为附件元数据发送。
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void sendMessage()}
                  disabled={streaming || !sessionId || (!input.trim() && pendingAttachments.length === 0)}
                  className="shrink-0 px-8 py-3 rounded-full bg-accent text-white text-sm font-bold shadow-md hover:opacity-95 disabled:opacity-50"
                >
                  {streaming ? "回复中…" : "发送"}
                </button>
              </div>
            </div>
          </footer>
        </section>
      </div>
    </div>
  );
}
