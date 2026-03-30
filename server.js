const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const OpenAI = require("openai");

const PORT = Number(process.env.PORT || 3000);
const MODEL_FALLBACK = process.env.LLM_MODEL || "doubao-seed-2-0-pro-260215";
const PUBLIC_DIR = __dirname;
const CLIENT_DIST = path.join(PUBLIC_DIR, "client", "dist");
const SPA_INDEX_PATH = path.join(CLIENT_DIST, "index.html");
const DATA_DIR = path.join(PUBLIC_DIR, "data");
const REVIEW_ARCHIVE_FILE = path.join(DATA_DIR, "review-archive.json");
const CASES_FILE = path.join(DATA_DIR, "cases.json");
const BRIEF_DRAFTS_FILE = path.join(DATA_DIR, "brief-drafts.json");
const CONSULT_SESSIONS_FILE = path.join(DATA_DIR, "consult-sessions.json");
const CONTEXT_LIBRARY_FILE = path.join(DATA_DIR, "context-library.json");
const PROMPT_PROFILE_FILE = path.join(DATA_DIR, "prompt-profile.json");

const MIME_TYPES = {
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon"
};

function loadDotEnvFile() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) {
    return;
  }

  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim().replace(/^['"]|['"]$/g, "");
    if (key && !process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadDotEnvFile();

const resolvedApiKey =
  process.env.LLM_API_KEY || process.env.OPENAI_API_KEY || process.env.MOONSHOT_API_KEY;
const resolvedBaseUrl =
  process.env.LLM_BASE_URL || process.env.OPENAI_BASE_URL || process.env.MOONSHOT_BASE_URL;

if (!resolvedApiKey) {
  console.warn("Missing LLM_API_KEY/OPENAI_API_KEY/MOONSHOT_API_KEY. API requests will fail until one is set.");
}

/** MVP §2.1：六阶段；§2.2：每轮四块结构化输出（【主张】【证据】【攻击点】【回应点】），法官可加追问/阶段判断/争点收束。 */
const ROUND_FORMAT_ZH = [
  "",
  "【输出格式】必须用中文。严格使用下列小节标题行（各占一段，每段 2～6 句）：",
  "【主张】",
  "【证据】",
  "【攻击点】",
  "【回应点】",
  "法官专属小节（择要填写，至少一项非空）：【追问】【阶段性判断】【争点收束】。",
  "不得编造案情材料之外的事实。"
].join("\n");

const trialPhaseDefinitions = [
  {
    name: "Plaintiff Counsel AI — 原告主张",
    phase: "原告主张",
    phaseEn: "Plaintiff Opening",
    role: "原告律师：提出诉请、事实与责任框架。",
    verdict: false,
    instructions:
      "You are plaintiff counsel in a Chinese civil hearing, phase: plaintiff opening. Use ONLY case materials. Output MUST use section headers exactly: 【主张】 【证据】 【攻击点】 【回应点】 with 2-6 sentences each (Chinese).",
    instructionsZh:
      "你是民事诉讼中的原告律师，当前阶段为「原告主张」。仅依据案情材料，专业陈述诉请、事实基础、责任与证明路径。" +
      "\n" +
      ROUND_FORMAT_ZH
  },
  {
    name: "Defendant Counsel AI — 被告答辩",
    phase: "被告答辩",
    phaseEn: "Defense Answer",
    role: "被告律师：针对原告主张进行抗辩。",
    verdict: false,
    instructions:
      "You are defendant counsel, phase: defense answer. Use ONLY case materials. Output MUST use: 【主张】 【证据】 【攻击点】 【回应点】 (Chinese).",
    instructionsZh:
      "你是民事诉讼中的被告律师，当前阶段为「被告答辩」。针对原告已述内容，从事实、证据与法律适用上进行抗辩与限制。" +
      "\n" +
      ROUND_FORMAT_ZH
  },
  {
    name: "Judge AI — 争点确认",
    phase: "争点确认",
    phaseEn: "Issue Framing",
    role: "法官：归纳与确认本案关键争点。",
    verdict: false,
    instructions:
      "You are the judge, phase: issue framing. Summarize key issues. Use 【主张】 【证据】 【攻击点】 【回应点】 plus at least one of 【追问】 【阶段性判断】 【争点收束】 (Chinese).",
    instructionsZh:
      "你是法官，当前阶段为「争点确认」。在双方陈述基础上，归纳待证事实与法律争点，提示举证责任与审理重点。四块中可将「主张/证据」用于归纳双方立场摘要；「攻击点/回应点」可用于指出争点对立面。务必填写【争点收束】或【阶段性判断】。" +
      "\n" +
      ROUND_FORMAT_ZH
  },
  {
    name: "Plaintiff Counsel AI — 举证质证",
    phase: "举证质证",
    phaseEn: "Evidence",
    role: "原告律师：举证、质证与证明标准。",
    verdict: false,
    instructions:
      "You are plaintiff counsel, phase: evidence examination. Use 【主张】 【证据】 【攻击点】 【回应点】 (Chinese).",
    instructionsZh:
      "你是原告律师，当前阶段为「举证质证」。围绕已确认争点，组织证据、回应对方质疑并说明证明标准。" +
      "\n" +
      ROUND_FORMAT_ZH
  },
  {
    name: "Defendant Counsel AI — 法律适用辩论",
    phase: "法律适用辩论",
    phaseEn: "Legal Argument",
    role: "被告律师：法律适用与责任范围辩论。",
    verdict: false,
    instructions:
      "You are defendant counsel, phase: legal argument. Use 【主张】 【证据】 【攻击点】 【回应点】 (Chinese).",
    instructionsZh:
      "你是被告律师，当前阶段为「法律适用辩论」。就要件、因果关系、损失范围与法律适用进行辩论。" +
      "\n" +
      ROUND_FORMAT_ZH
  },
  {
    name: "Judge AI — 裁判结果",
    phase: "裁判结果",
    phaseEn: "Ruling",
    role: "法官：裁判倾向与理由（非真实判决文书）。",
    verdict: true,
    instructions:
      "You are the judge, phase: ruling tendency (not a formal judgment). Use 【主张】 【证据】 【攻击点】 【回应点】 and emphasize 【阶段性判断】; optional 【追问】 【争点收束】 (Chinese).",
    instructionsZh:
      "你是法官，当前阶段为「裁判结果」。综合全案，给出清晰的裁判倾向与理由摘要（模拟庭审归纳，非正式判决书）。四块中概括双方核心立场；重点使用【阶段性判断】总结裁判逻辑，可用【追问】提示未决事实。保持谨慎表述。" +
      "\n" +
      ROUND_FORMAT_ZH
  }
];

/** @deprecated 旧五 Agent 测试样例；流式庭审已改用 trialPhaseDefinitions */
const agentDefinitions = trialPhaseDefinitions;

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(payload));
}

function writeSseEvent(response, eventName, payload) {
  response.write(`event: ${eventName}\n`);
  response.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function redirect(response, location, statusCode = 302) {
  response.writeHead(statusCode, { Location: location });
  response.end();
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readReviewArchiveFromDisk() {
  ensureDataDir();
  if (!fs.existsSync(REVIEW_ARCHIVE_FILE)) {
    return { version: 1, items: [] };
  }
  try {
    const raw = fs.readFileSync(REVIEW_ARCHIVE_FILE, "utf8");
    const data = JSON.parse(raw);
    const items = Array.isArray(data?.items) ? data.items : [];
    return { version: 1, items };
  } catch {
    return { version: 1, items: [] };
  }
}

function writeReviewArchiveToDisk(items) {
  ensureDataDir();
  const tmpPath = `${REVIEW_ARCHIVE_FILE}.tmp`;
  const payload = JSON.stringify({ version: 1, items: Array.isArray(items) ? items : [] }, null, 2);
  fs.writeFileSync(tmpPath, payload, "utf8");
  fs.renameSync(tmpPath, REVIEW_ARCHIVE_FILE);
}

function readCasesFromDisk() {
  ensureDataDir();
  if (!fs.existsSync(CASES_FILE)) {
    return { version: 1, items: [] };
  }
  try {
    const raw = fs.readFileSync(CASES_FILE, "utf8");
    const data = JSON.parse(raw);
    const items = Array.isArray(data?.items) ? data.items : [];
    return { version: 1, items };
  } catch {
    return { version: 1, items: [] };
  }
}

function writeCasesToDisk(items) {
  ensureDataDir();
  const tmpPath = `${CASES_FILE}.tmp`;
  const payload = JSON.stringify({ version: 1, items: Array.isArray(items) ? items : [] }, null, 2);
  fs.writeFileSync(tmpPath, payload, "utf8");
  fs.renameSync(tmpPath, CASES_FILE);
}

function readBriefDraftsFromDisk() {
  ensureDataDir();
  if (!fs.existsSync(BRIEF_DRAFTS_FILE)) {
    return { version: 1, items: [] };
  }
  try {
    const raw = fs.readFileSync(BRIEF_DRAFTS_FILE, "utf8");
    const data = JSON.parse(raw);
    const items = Array.isArray(data?.items) ? data.items : [];
    return { version: 1, items };
  } catch {
    return { version: 1, items: [] };
  }
}

function writeBriefDraftsToDisk(items) {
  ensureDataDir();
  const tmpPath = `${BRIEF_DRAFTS_FILE}.tmp`;
  const payload = JSON.stringify({ version: 1, items: Array.isArray(items) ? items : [] }, null, 2);
  fs.writeFileSync(tmpPath, payload, "utf8");
  fs.renameSync(tmpPath, BRIEF_DRAFTS_FILE);
}

function clampString(value, max = 0) {
  const text = String(value || "");
  return max > 0 ? text.slice(0, max) : text;
}

function guessConsultTitle(messages, explicitTitle) {
  const title = String(explicitTitle || "").trim();
  if (title) {
    return title.slice(0, 80);
  }
  const firstUser = Array.isArray(messages) ? messages.find((item) => item && item.role === "user") : null;
  const firstText = String(firstUser?.content || "").replace(/\s+/g, " ").trim();
  if (firstText) {
    return firstText.slice(0, 28);
  }
  const firstAttachment = firstUser?.attachments?.find((item) => item && item.fileName);
  if (firstAttachment?.fileName) {
    return String(firstAttachment.fileName).slice(0, 28);
  }
  return "新咨询";
}

function normalizeConsultAttachment(item, index = 0) {
  if (!item || typeof item !== "object") return null;
  const fileName = clampString(item.fileName || item.name || `文件 ${index + 1}`, 200).trim() || `文件 ${index + 1}`;
  const mimeType = clampString(item.mimeType || item.type || "", 120).trim();
  const kind = clampString(item.kind || (mimeType.startsWith("text/") ? "text" : "file"), 40).trim() || "file";
  const size = Number.isFinite(Number(item.size)) && Number(item.size) >= 0 ? Number(item.size) : 0;
  const textContent = clampString(item.textContent || item.text || "", 12000).trim();
  return {
    id: clampString(item.id || `${Date.now()}_${index}`, 80).trim() || `${Date.now()}_${index}`,
    fileName,
    mimeType,
    size,
    kind,
    textContent
  };
}

function normalizeConsultMessage(item, index = 0) {
  if (!item || typeof item !== "object") return null;
  const role = item.role === "assistant" ? "assistant" : "user";
  const content = clampString(item.content || "", 24000).trim();
  const attachments =
    role === "user" && Array.isArray(item.attachments)
      ? item.attachments
          .map((attachment, attachmentIndex) => normalizeConsultAttachment(attachment, attachmentIndex))
          .filter(Boolean)
      : [];
  if (!content && attachments.length === 0) {
    return null;
  }
  return {
    role,
    content,
    attachments,
    createdAt: clampString(item.createdAt || "", 64).trim() || new Date().toISOString(),
    id: clampString(item.id || `${Date.now()}_${index}`, 80).trim() || `${Date.now()}_${index}`
  };
}

function buildConsultPreview(message) {
  if (!message) return "";
  const text = String(message.content || "").replace(/\s+/g, " ").trim();
  if (text) {
    return text.slice(0, 80);
  }
  const attachments = Array.isArray(message.attachments) ? message.attachments : [];
  if (attachments.length > 0) {
    const lead = attachments[0]?.fileName ? `已上传 ${attachments[0].fileName}` : `已上传 ${attachments.length} 个文件`;
    return lead.slice(0, 80);
  }
  return "";
}

function normalizeConsultSession(item) {
  const fallbackNow = new Date().toISOString();
  const messages = Array.isArray(item?.messages)
    ? item.messages.map((message, index) => normalizeConsultMessage(message, index)).filter(Boolean)
    : [];
  const createdAt = clampString(item?.createdAt || "", 64).trim() || messages[0]?.createdAt || fallbackNow;
  const updatedAt =
    clampString(item?.updatedAt || "", 64).trim() ||
    messages[messages.length - 1]?.createdAt ||
    createdAt ||
    fallbackNow;
  return {
    id:
      clampString(item?.id || `consult_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`, 120).trim() ||
      `consult_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`,
    title: guessConsultTitle(messages, item?.title),
    archived: Boolean(item?.archived),
    briefId: clampString(item?.briefId || "", 120).trim(),
    createdAt,
    updatedAt,
    messages
  };
}

function summarizeConsultSession(item) {
  const normalized = normalizeConsultSession(item);
  const lastMessage = normalized.messages[normalized.messages.length - 1] || null;
  return {
    id: normalized.id,
    title: normalized.title,
    archived: normalized.archived,
    briefId: normalized.briefId,
    createdAt: normalized.createdAt,
    updatedAt: normalized.updatedAt,
    messageCount: normalized.messages.length,
    lastMessagePreview: buildConsultPreview(lastMessage),
    lastActor: lastMessage?.role || ""
  };
}

function buildConsultUserMessageForModel(message) {
  const parts = [];
  const text = String(message?.content || "").trim();
  const attachments = Array.isArray(message?.attachments) ? message.attachments : [];
  if (text) {
    parts.push(text);
  }
  if (attachments.length > 0) {
    const attachmentBlocks = attachments.map((attachment, index) => {
      const header = [`[文件 ${index + 1}] ${attachment.fileName}`];
      if (attachment.mimeType) {
        header.push(`类型: ${attachment.mimeType}`);
      }
      if (attachment.textContent) {
        header.push(`正文摘录:\n${attachment.textContent}`);
      } else {
        header.push("正文未解析，仅提供文件名与类型。");
      }
      return header.join("\n");
    });
    parts.push(`用户上传附件：\n${attachmentBlocks.join("\n\n")}`);
  }
  return parts.join("\n\n").trim() || "请结合我上传的文件进行分析。";
}

function buildConsultTranscriptLine(message) {
  const prefix = message?.role === "assistant" ? "assistant" : "user";
  const text =
    prefix === "assistant"
      ? String(message?.content || "").trim()
      : buildConsultUserMessageForModel(message);
  return `${prefix}: ${text}`;
}

function readConsultSessionsFromDisk() {
  ensureDataDir();
  if (!fs.existsSync(CONSULT_SESSIONS_FILE)) {
    return { version: 1, items: [] };
  }
  try {
    const raw = fs.readFileSync(CONSULT_SESSIONS_FILE, "utf8");
    const data = JSON.parse(raw);
    const items = Array.isArray(data?.items) ? data.items.map((item) => normalizeConsultSession(item)).filter(Boolean) : [];
    return { version: 1, items };
  } catch {
    return { version: 1, items: [] };
  }
}

function writeConsultSessionsToDisk(items) {
  ensureDataDir();
  const tmpPath = `${CONSULT_SESSIONS_FILE}.tmp`;
  const payload = JSON.stringify(
    {
      version: 1,
      items: Array.isArray(items) ? items.map((item) => normalizeConsultSession(item)).filter(Boolean) : []
    },
    null,
    2
  );
  fs.writeFileSync(tmpPath, payload, "utf8");
  fs.renameSync(tmpPath, CONSULT_SESSIONS_FILE);
}

function readContextLibraryFromDisk() {
  ensureDataDir();
  if (!fs.existsSync(CONTEXT_LIBRARY_FILE)) {
    return { version: 1, items: [], pending: [], injectMaxChars: 8000 };
  }
  try {
    const raw = fs.readFileSync(CONTEXT_LIBRARY_FILE, "utf8");
    const data = JSON.parse(raw);
    return {
      version: 1,
      items: Array.isArray(data?.items) ? data.items : [],
      pending: Array.isArray(data?.pending) ? data.pending : [],
      injectMaxChars: typeof data?.injectMaxChars === "number" ? data.injectMaxChars : 8000
    };
  } catch {
    return { version: 1, items: [], pending: [], injectMaxChars: 8000 };
  }
}

function writeContextLibraryToDisk(doc) {
  ensureDataDir();
  const tmpPath = `${CONTEXT_LIBRARY_FILE}.tmp`;
  const payload = JSON.stringify(
    {
      version: 1,
      items: Array.isArray(doc.items) ? doc.items : [],
      pending: Array.isArray(doc.pending) ? doc.pending : [],
      injectMaxChars: typeof doc.injectMaxChars === "number" ? doc.injectMaxChars : 8000
    },
    null,
    2
  );
  fs.writeFileSync(tmpPath, payload, "utf8");
  fs.renameSync(tmpPath, CONTEXT_LIBRARY_FILE);
}

function readPromptProfileFromDisk() {
  ensureDataDir();
  if (!fs.existsSync(PROMPT_PROFILE_FILE)) {
    return {
      version: 1,
      base: "",
      modes: { consult: "", plaintiff: "", defendant: "", judge: "" },
      meta: {}
    };
  }
  try {
    const raw = fs.readFileSync(PROMPT_PROFILE_FILE, "utf8");
    const data = JSON.parse(raw);
    const modes = data?.modes && typeof data.modes === "object" ? data.modes : {};
    return {
      version: 1,
      base: String(data?.base || ""),
      modes: {
        consult: String(modes.consult || ""),
        plaintiff: String(modes.plaintiff || ""),
        defendant: String(modes.defendant || ""),
        judge: String(modes.judge || "")
      },
      meta: data?.meta && typeof data.meta === "object" ? data.meta : {}
    };
  } catch {
    return {
      version: 1,
      base: "",
      modes: { consult: "", plaintiff: "", defendant: "", judge: "" },
      meta: {}
    };
  }
}

function writePromptProfileToDisk(doc) {
  ensureDataDir();
  const tmpPath = `${PROMPT_PROFILE_FILE}.tmp`;
  const payload = JSON.stringify(
    {
      version: 1,
      base: String(doc.base || ""),
      modes: {
        consult: String(doc.modes?.consult || ""),
        plaintiff: String(doc.modes?.plaintiff || ""),
        defendant: String(doc.modes?.defendant || ""),
        judge: String(doc.modes?.judge || "")
      },
      meta: doc.meta && typeof doc.meta === "object" ? doc.meta : {}
    },
    null,
    2
  );
  fs.writeFileSync(tmpPath, payload, "utf8");
  fs.renameSync(tmpPath, PROMPT_PROFILE_FILE);
}

/** 将新建案件表单字段拼成送交庭审的案情全文（与 MVP 文档一致）。 */
function compileCaseNarrative(body) {
  const direct = String(body.caseText || "").trim();
  if (direct) return direct;
  const summary = String(body.summary || "").trim();
  const plaintiffClaim = String(body.plaintiffClaim || "").trim();
  const defendantDirection = String(body.defendantDirection || "").trim();
  const evidenceNotes = String(body.evidenceNotes || "").trim();
  const parts = [];
  if (summary) parts.push(`【案情摘要】\n${summary}`);
  if (plaintiffClaim) parts.push(`【原告诉求】\n${plaintiffClaim}`);
  if (defendantDirection) parts.push(`【被告答辩方向】\n${defendantDirection}`);
  if (evidenceNotes) parts.push(`【证据材料】\n${evidenceNotes}`);
  return parts.join("\n\n").trim();
}

function handleGetCases(request, response) {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);
  const id = requestUrl.searchParams.get("id");
  const { items } = readCasesFromDisk();
  if (id) {
    const item = items.find((x) => x && x.id === id);
    if (!item) {
      sendJson(response, 404, { error: "Case not found." });
      return;
    }
    sendJson(response, 200, { item });
    return;
  }
  sendJson(response, 200, { items: items.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)) });
}

function handlePostCases(request, response) {
  readRequestBody(request)
    .then((body) => {
      const briefId = String(body.briefId || "").trim();
      let mergedBody = body;
      if (briefId) {
        const { items: briefItems } = readBriefDraftsFromDisk();
        const brief = briefItems.find((x) => x && x.id === briefId);
        if (!brief) {
          sendJson(response, 404, { error: "Brief draft not found." });
          return;
        }
        mergedBody = {
          title: String(body.title || "").trim() || brief.title || "未命名案件",
          caseType: String(body.caseType || "").trim() || brief.caseType || "劳动仲裁",
          summary: brief.summary,
          plaintiffClaim: brief.plaintiffClaim,
          defendantDirection: brief.defendantDirection,
          evidenceNotes: brief.evidenceNotes,
          caseText: brief.caseText,
          briefId
        };
      }
      const caseText = compileCaseNarrative(mergedBody);
      if (!caseText) {
        sendJson(response, 400, { error: "请填写案情：可直接提供全文 caseText，或至少填写摘要/诉请/答辩/证据中一项。" });
        return;
      }
      const title =
        String(mergedBody.title || "").trim() ||
        (caseText ? caseText.split(/\r?\n/)[0].slice(0, 48) : "") ||
        "未命名案件";
      const caseType = String(mergedBody.caseType || "").trim() || "劳动仲裁";
      const id = `case_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;
      const createdAt = new Date().toISOString();
      const record = {
        id,
        title,
        caseType,
        summary: String(mergedBody.summary || "").trim(),
        plaintiffClaim: String(mergedBody.plaintiffClaim || "").trim(),
        defendantDirection: String(mergedBody.defendantDirection || "").trim(),
        evidenceNotes: String(mergedBody.evidenceNotes || "").trim(),
        caseText,
        createdAt
      };
      if (briefId) {
        record.briefId = briefId;
      }
      const current = readCasesFromDisk();
      const merged = [record, ...current.items.filter((x) => x && x.id !== id)].slice(0, 200);
      writeCasesToDisk(merged);
      sendJson(response, 201, { ok: true, item: record });
    })
    .catch(() => {
      sendJson(response, 400, { error: "Invalid JSON body." });
    });
}

function handleGetReviews(_request, response) {
  const { items } = readReviewArchiveFromDisk();
  sendJson(response, 200, { items });
}

async function handlePostReviews(request, response) {
  let body;
  try {
    body = await readRequestBody(request);
  } catch {
    sendJson(response, 400, { error: "Invalid JSON body." });
    return;
  }

  if (Array.isArray(body.items)) {
    const items = body.items.slice(0, 36);
    writeReviewArchiveToDisk(items);
    sendJson(response, 200, { ok: true, count: items.length });
    return;
  }

  if (body.item && typeof body.item === "object" && body.item.id) {
    const current = readReviewArchiveFromDisk();
    const merged = [body.item, ...current.items.filter((x) => x && x.id !== body.item.id)]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 36);
    writeReviewArchiveToDisk(merged);
    sendJson(response, 200, { ok: true, count: merged.length });
    return;
  }

  sendJson(response, 400, { error: "Expected { items: [...] } or { item: { id, ... } }." });
}

const CONSULT_SYSTEM_PROMPT = [
  "你是面向中国劳动仲裁与劳动争议的法律咨询助手。",
  "回答须使用清晰、专业的中文；不得编造事实；提示用户正式争议需以书面证据与程序为准。",
  "本对话为教育性参考，不构成正式法律意见或律师代理。"
].join("");

function handleGetBriefDrafts(request, response) {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);
  const id = requestUrl.searchParams.get("id");
  const { items } = readBriefDraftsFromDisk();
  if (id) {
    const item = items.find((x) => x && x.id === id);
    if (!item) {
      sendJson(response, 404, { error: "Brief draft not found." });
      return;
    }
    sendJson(response, 200, { item });
    return;
  }
  const sorted = [...items].sort(
    (a, b) =>
      new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
  );
  sendJson(response, 200, { items: sorted });
}

function handlePostBriefDraft(request, response) {
  readRequestBody(request)
    .then((body) => {
      const id = `brief_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;
      const now = new Date().toISOString();
      const item = {
        id,
        consultSessionId: body.consultSessionId ? String(body.consultSessionId).trim() : "",
        caseId: body.caseId ? String(body.caseId).trim() : "",
        title: String(body.title || "").trim() || "未命名整理稿",
        summary: String(body.summary || "").trim(),
        plaintiffClaim: String(body.plaintiffClaim || "").trim(),
        defendantDirection: String(body.defendantDirection || "").trim(),
        evidenceNotes: String(body.evidenceNotes || "").trim(),
        caseText: String(body.caseText || "").trim(),
        createdAt: now,
        updatedAt: now
      };
      const current = readBriefDraftsFromDisk();
      const merged = [item, ...current.items.filter((x) => x && x.id !== id)].slice(0, 200);
      writeBriefDraftsToDisk(merged);
      sendJson(response, 201, { ok: true, item });
    })
    .catch(() => {
      sendJson(response, 400, { error: "Invalid JSON body." });
    });
}

function handlePutBriefDraft(request, response) {
  readRequestBody(request)
    .then((body) => {
      const id = String(body.id || "").trim();
      if (!id) {
        sendJson(response, 400, { error: "id is required." });
        return;
      }
      const current = readBriefDraftsFromDisk();
      const idx = current.items.findIndex((x) => x && x.id === id);
      if (idx === -1) {
        sendJson(response, 404, { error: "Brief draft not found." });
        return;
      }
      const prev = current.items[idx];
      const now = new Date().toISOString();
      const item = {
        ...prev,
        title: body.title !== undefined ? String(body.title).trim() : prev.title,
        summary: body.summary !== undefined ? String(body.summary).trim() : prev.summary,
        plaintiffClaim:
          body.plaintiffClaim !== undefined ? String(body.plaintiffClaim).trim() : prev.plaintiffClaim,
        defendantDirection:
          body.defendantDirection !== undefined
            ? String(body.defendantDirection).trim()
            : prev.defendantDirection,
        evidenceNotes:
          body.evidenceNotes !== undefined ? String(body.evidenceNotes).trim() : prev.evidenceNotes,
        caseText: body.caseText !== undefined ? String(body.caseText).trim() : prev.caseText,
        consultSessionId:
          body.consultSessionId !== undefined
            ? String(body.consultSessionId).trim()
            : prev.consultSessionId,
        caseId: body.caseId !== undefined ? String(body.caseId).trim() : prev.caseId,
        updatedAt: now
      };
      current.items[idx] = item;
      writeBriefDraftsToDisk(current.items);
      sendJson(response, 200, { ok: true, item });
    })
    .catch(() => {
      sendJson(response, 400, { error: "Invalid JSON body." });
    });
}

function handleDeleteBriefDraft(request, response) {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);
  const id = requestUrl.searchParams.get("id");
  if (!id) {
    sendJson(response, 400, { error: "id query required." });
    return;
  }
  const current = readBriefDraftsFromDisk();
  const next = current.items.filter((x) => x && x.id !== id);
  if (next.length === current.items.length) {
    sendJson(response, 404, { error: "Brief draft not found." });
    return;
  }
  writeBriefDraftsToDisk(next);
  sendJson(response, 200, { ok: true });
}

function handleGetConsultSessions(request, response) {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);
  const id = requestUrl.searchParams.get("id");
  const includeArchived = requestUrl.searchParams.get("includeArchived") === "1";
  const { items } = readConsultSessionsFromDisk();
  if (!id) {
    const list = items
      .filter((item) => includeArchived || !item.archived)
      .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))
      .map((item) => summarizeConsultSession(item));
    sendJson(response, 200, { items: list });
    return;
  }
  const item = items.find((x) => x && x.id === id);
  if (!item) {
    sendJson(response, 404, { error: "Consult session not found." });
    return;
  }
  sendJson(response, 200, { item: normalizeConsultSession(item) });
}

function handlePostConsultSessionCreate(request, response) {
  readRequestBody(request)
    .then((body) => {
      if (body.action !== "create") {
        sendJson(response, 400, { error: 'Expected { action: "create" }.' });
        return;
      }
      const id = `consult_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;
      const now = new Date().toISOString();
      const item = normalizeConsultSession({
        id,
        title: String(body.title || "").trim() || "新咨询",
        archived: false,
        messages: [],
        briefId: "",
        createdAt: now,
        updatedAt: now
      });
      const current = readConsultSessionsFromDisk();
      current.items = [item, ...current.items.filter((session) => session && session.id !== id)];
      writeConsultSessionsToDisk(current.items);
      sendJson(response, 201, { ok: true, item });
    })
    .catch(() => {
      sendJson(response, 400, { error: "Invalid JSON body." });
    });
}

function handlePutConsultSession(request, response) {
  readRequestBody(request)
    .then((body) => {
      const id = String(body.id || "").trim();
      if (!id) {
        sendJson(response, 400, { error: "id is required." });
        return;
      }
      const current = readConsultSessionsFromDisk();
      const index = current.items.findIndex((item) => item && item.id === id);
      if (index === -1) {
        sendJson(response, 404, { error: "Consult session not found." });
        return;
      }
      const prev = current.items[index];
      const next = normalizeConsultSession({
        ...prev,
        title: body.title !== undefined ? String(body.title || "").trim() : prev.title,
        archived: body.archived !== undefined ? Boolean(body.archived) : prev.archived,
        updatedAt: new Date().toISOString()
      });
      current.items[index] = next;
      writeConsultSessionsToDisk(current.items);
      sendJson(response, 200, { ok: true, item: next, summary: summarizeConsultSession(next) });
    })
    .catch(() => {
      sendJson(response, 400, { error: "Invalid JSON body." });
    });
}

async function streamConsultAssistant(client, model, apiMessages, onChunk) {
  const stream = await client.chat.completions.create({
    model,
    temperature: 0.5,
    stream: true,
    messages: apiMessages
  });
  let content = "";
  for await (const chunk of stream) {
    const delta = chunk.choices?.[0]?.delta;
    const piece = typeof delta?.content === "string" ? delta.content : "";
    if (!piece) continue;
    content += piece;
    onChunk(piece);
  }
  const finalContent = content.trim();
  if (!finalContent) {
    throw new Error("Assistant returned no content.");
  }
  return finalContent;
}

async function handleConsultStream(request, response) {
  if (!resolvedApiKey) {
    sendJson(response, 503, {
      error: "Missing API key. Configure LLM_API_KEY in env or .env."
    });
    return;
  }
  let payload;
  try {
    payload = await readRequestBody(request);
  } catch {
    sendJson(response, 400, { error: "Invalid JSON body." });
    return;
  }
  const userMessage = String(payload.userMessage || "").trim();
  const attachments = Array.isArray(payload.attachments)
    ? payload.attachments
        .map((attachment, index) => normalizeConsultAttachment(attachment, index))
        .filter(Boolean)
    : [];
  if (!userMessage && attachments.length === 0) {
    sendJson(response, 400, { error: "userMessage or attachments is required." });
    return;
  }
  const model = String(payload.model || MODEL_FALLBACK).trim() || MODEL_FALLBACK;
  let sessionId = String(payload.sessionId || "").trim();
  const store = readConsultSessionsFromDisk();
  let session = sessionId ? store.items.find((s) => s && s.id === sessionId) : null;
  if (!session) {
    sessionId = `consult_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;
    const now = new Date().toISOString();
    session = normalizeConsultSession({
      id: sessionId,
      messages: [],
      briefId: "",
      archived: false,
      createdAt: now,
      updatedAt: now
    });
    store.items.push(session);
  }
  const msgTime = new Date().toISOString();
  session.messages.push(
    normalizeConsultMessage(
      {
        role: "user",
        content: userMessage,
        attachments,
        createdAt: msgTime
      },
      session.messages.length
    )
  );
  if (!String(session.title || "").trim() || String(session.title).trim() === "新咨询") {
    session.title = guessConsultTitle(session.messages, "");
  }
  session.archived = false;
  session.updatedAt = msgTime;
  writeConsultSessionsToDisk(store.items);

  const apiMessages = [
    { role: "system", content: CONSULT_SYSTEM_PROMPT },
    ...session.messages.map((m) => ({
      role: m.role === "user" ? "user" : "assistant",
      content: m.role === "user" ? buildConsultUserMessageForModel(m) : m.content
    }))
  ];

  response.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive"
  });
  writeSseEvent(response, "session", { sessionId });

  const client = createOpenAIClient();
  try {
    let assistantText = "";
    assistantText = await streamConsultAssistant(client, model, apiMessages, (piece) => {
      writeSseEvent(response, "assistant-delta", { chunk: piece });
    });
    writeSseEvent(response, "assistant-done", { content: assistantText });
    const st = readConsultSessionsFromDisk();
    const sess = st.items.find((s) => s && s.id === sessionId);
    if (sess) {
      sess.messages.push(
        normalizeConsultMessage(
          {
            role: "assistant",
            content: assistantText,
            createdAt: new Date().toISOString()
          },
          sess.messages.length
        )
      );
      sess.updatedAt = new Date().toISOString();
      writeConsultSessionsToDisk(st.items);
    }
    const st2 = readConsultSessionsFromDisk();
    const sessDone = st2.items.find((s) => s && s.id === sessionId);
    writeSseEvent(response, "complete", {
      sessionId,
      messageCount: sessDone ? sessDone.messages.length : 0
    });
  } catch (error) {
    console.error(error);
    writeSseEvent(response, "error", { error: error.message || String(error) });
  } finally {
    response.end();
  }
}

async function runBriefFromConsultLlm(transcript) {
  const client = createOpenAIClient();
  const model = MODEL_FALLBACK;
  const systemPrompt = [
    "你是劳动仲裁卷宗整理助手。只输出一个 JSON 对象，不要 markdown 围栏。",
    "字段：title, summary, plaintiffClaim, defendantDirection, evidenceNotes（均为字符串，可为空）。",
    "根据对话整理出可填入案件/整理稿表单的文本。"
  ].join("\n");
  const userPrompt = `咨询对话：\n${transcript.slice(0, 24000)}`;
  let content = "";
  try {
    const res = await client.chat.completions.create({
      model,
      temperature: 0.3,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      response_format: { type: "json_object" }
    });
    content = res.choices?.[0]?.message?.content?.trim() || "";
  } catch {
    const res = await client.chat.completions.create({
      model,
      temperature: 0.3,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ]
    });
    content = res.choices?.[0]?.message?.content?.trim() || "";
  }
  if (!content) return null;
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    const m = content.match(/\{[\s\S]*\}/);
    if (!m) return null;
    parsed = JSON.parse(m[0]);
  }
  return {
    title: String(parsed.title || "").trim(),
    summary: String(parsed.summary || "").trim(),
    plaintiffClaim: String(parsed.plaintiffClaim || "").trim(),
    defendantDirection: String(parsed.defendantDirection || "").trim(),
    evidenceNotes: String(parsed.evidenceNotes || "").trim()
  };
}

async function handlePostBriefDraftFromConsult(request, response) {
  if (!resolvedApiKey) {
    sendJson(response, 503, {
      error: "Missing API key. Configure LLM_API_KEY in env or .env."
    });
    return;
  }
  let body;
  try {
    body = await readRequestBody(request);
  } catch {
    sendJson(response, 400, { error: "Invalid JSON body." });
    return;
  }
  const consultSessionId = String(body.consultSessionId || "").trim();
  if (!consultSessionId) {
    sendJson(response, 400, { error: "consultSessionId is required." });
    return;
  }
  const { items: sessions } = readConsultSessionsFromDisk();
  const session = sessions.find((s) => s && s.id === consultSessionId);
  if (!session) {
    sendJson(response, 404, { error: "Consult session not found." });
    return;
  }
  const transcript = session.messages
    .map((m) => buildConsultTranscriptLine(m))
    .join("\n\n");
  if (!transcript.trim()) {
    sendJson(response, 400, { error: "Session has no messages." });
    return;
  }
  let fields;
  try {
    fields = await runBriefFromConsultLlm(transcript);
  } catch (e) {
    console.error(e);
    sendJson(response, 500, { error: `LLM failed: ${e.message}` });
    return;
  }
  if (!fields) {
    sendJson(response, 500, { error: "Could not parse brief fields from model." });
    return;
  }
  const now = new Date().toISOString();
  const briefId = `brief_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;
  const item = {
    id: briefId,
    consultSessionId,
    caseId: "",
    title: fields.title || "咨询整理稿",
    summary: fields.summary,
    plaintiffClaim: fields.plaintiffClaim,
    defendantDirection: fields.defendantDirection,
    evidenceNotes: fields.evidenceNotes,
    caseText: "",
    createdAt: now,
    updatedAt: now
  };
  const drafts = readBriefDraftsFromDisk();
  drafts.items = [item, ...drafts.items.filter((x) => x && x.id !== briefId)].slice(0, 200);
  writeBriefDraftsToDisk(drafts.items);
  const st = readConsultSessionsFromDisk();
  const sess = st.items.find((s) => s && s.id === consultSessionId);
  if (sess) {
    sess.briefId = briefId;
    sess.updatedAt = now;
    writeConsultSessionsToDisk(st.items);
  }
  sendJson(response, 201, { ok: true, item });
}

function pickReviewField(item, field) {
  switch (field) {
    case "excerpt":
      return String(item.excerpt || "").trim();
    case "judgeReason":
      return String(item.judgeReason || "").trim();
    case "issueDigest":
      return Array.isArray(item.issueDigest)
        ? item.issueDigest.map((x) => String(x).trim()).filter(Boolean).join("\n")
        : String(item.issueDigest || "").trim();
    case "evidenceDigest":
      return Array.isArray(item.evidenceDigest)
        ? item.evidenceDigest.map((x) => String(x).trim()).filter(Boolean).join("\n")
        : String(item.evidenceDigest || "").trim();
    default:
      return "";
  }
}

function handleGetContextLibrary(_request, response) {
  const doc = readContextLibraryFromDisk();
  sendJson(response, 200, doc);
}

function handlePutContextLibrary(request, response) {
  readRequestBody(request)
    .then((body) => {
      const items = Array.isArray(body.items) ? body.items.slice(0, 200) : [];
      const pending = Array.isArray(body.pending) ? body.pending.slice(0, 50) : [];
      const injectMaxChars =
        typeof body.injectMaxChars === "number" && body.injectMaxChars > 0
          ? Math.min(body.injectMaxChars, 100000)
          : 8000;
      writeContextLibraryToDisk({ items, pending, injectMaxChars });
      sendJson(response, 200, { ok: true });
    })
    .catch(() => {
      sendJson(response, 400, { error: "Invalid JSON body." });
    });
}

function handleGetPromptProfile(_request, response) {
  sendJson(response, 200, readPromptProfileFromDisk());
}

function handlePutPromptProfile(request, response) {
  readRequestBody(request)
    .then((body) => {
      const doc = readPromptProfileFromDisk();
      if (body.base !== undefined) doc.base = String(body.base);
      if (body.modes && typeof body.modes === "object") {
        for (const k of ["consult", "plaintiff", "defendant", "judge"]) {
          if (body.modes[k] !== undefined) doc.modes[k] = String(body.modes[k]);
        }
      }
      if (body.meta && typeof body.meta === "object") {
        doc.meta = { ...doc.meta, ...body.meta };
      }
      writePromptProfileToDisk(doc);
      sendJson(response, 200, { ok: true, item: readPromptProfileFromDisk() });
    })
    .catch(() => {
      sendJson(response, 400, { error: "Invalid JSON body." });
    });
}

async function handlePostExtractFromReview(request, response) {
  let body;
  try {
    body = await readRequestBody(request);
  } catch {
    sendJson(response, 400, { error: "Invalid JSON body." });
    return;
  }
  const reviewId = String(body.reviewId || "").trim();
  const field = String(body.field || "").trim();
  const allowed = ["excerpt", "judgeReason", "issueDigest", "evidenceDigest"];
  if (!reviewId || !allowed.includes(field)) {
    sendJson(response, 400, { error: "reviewId and valid field required." });
    return;
  }
  const { items: reviews } = readReviewArchiveFromDisk();
  const rev = reviews.find((x) => x && x.id === reviewId);
  if (!rev) {
    sendJson(response, 404, { error: "Review item not found." });
    return;
  }
  const text = pickReviewField(rev, field);
  if (!text) {
    sendJson(response, 400, { error: "Selected field is empty for this review." });
    return;
  }
  const doc = readContextLibraryFromDisk();
  const pendingId = `pend_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
  const kind = body.kind === "prompt" ? "prompt" : "context";
  doc.pending.push({
    id: pendingId,
    kind,
    sourceReviewId: reviewId,
    field,
    previewText: text.slice(0, 4000),
    payload: {
      title: String(rev.title || "自归档抽取").slice(0, 200),
      body: text.slice(0, 8000)
    },
    createdAt: new Date().toISOString()
  });
  writeContextLibraryToDisk(doc);
  sendJson(response, 201, { ok: true, pending: doc.pending[doc.pending.length - 1] });
}

async function handlePostPendingMerge(request, response) {
  let body;
  try {
    body = await readRequestBody(request);
  } catch {
    sendJson(response, 400, { error: "Invalid JSON body." });
    return;
  }
  const pendingId = String(body.pendingId || "").trim();
  const target = String(body.target || "").trim();
  if (!pendingId || (target !== "card" && target !== "prompt")) {
    sendJson(response, 400, { error: "pendingId and target (card|prompt) required." });
    return;
  }
  const doc = readContextLibraryFromDisk();
  const idx = doc.pending.findIndex((p) => p && p.id === pendingId);
  if (idx === -1) {
    sendJson(response, 404, { error: "Pending item not found." });
    return;
  }
  const pend = doc.pending[idx];
  doc.pending.splice(idx, 1);
  if (target === "card") {
    const { items: revItems } = readReviewArchiveFromDisk();
    const rev = revItems.find((r) => r && r.id === pend.sourceReviewId);
    const cardId = `ctx_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;
    const now = new Date().toISOString();
    const p = pend.payload || {};
    doc.items.push({
      id: cardId,
      title: String(p.title || "卡片").slice(0, 200),
      body: String(p.body || pend.previewText || "").slice(0, 12000),
      enabled: true,
      sortOrder: doc.items.length,
      sourceCaseId: rev?.caseId ? String(rev.caseId) : "",
      sourceRunId: rev?.runId ? String(rev.runId) : "",
      createdAt: now,
      updatedAt: now
    });
  } else {
    const prof = readPromptProfileFromDisk();
    const append = String(pend.previewText || pend.payload?.body || "").trim();
    prof.modes.consult = [prof.modes.consult, append].filter(Boolean).join("\n\n---\n\n");
    prof.meta.lastMergedFromPending = pendingId;
    prof.meta.lastSavedAt = new Date().toISOString();
    writePromptProfileToDisk(prof);
  }
  writeContextLibraryToDisk(doc);
  sendJson(response, 200, { ok: true });
}

function handleDeletePending(request, response) {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);
  const id = requestUrl.searchParams.get("id");
  if (!id) {
    sendJson(response, 400, { error: "id query required." });
    return;
  }
  const doc = readContextLibraryFromDisk();
  const before = doc.pending.length;
  doc.pending = doc.pending.filter((p) => p && p.id !== id);
  if (doc.pending.length === before) {
    sendJson(response, 404, { error: "Pending item not found." });
    return;
  }
  writeContextLibraryToDisk(doc);
  sendJson(response, 200, { ok: true });
}

/** Vite SPA 路由（与 client/src/router.tsx 一致） */
function isSpaRoute(pathname) {
  if (
    pathname === "/consult" ||
    pathname === "/matters" ||
    pathname === "/cases/new" ||
    pathname === "/prompt-context" ||
    pathname === "/settings" ||
    pathname === "/courtroom" ||
    pathname === "/review"
  ) {
    return true;
  }
  if (pathname === "/drafts" || pathname.startsWith("/drafts/")) {
    return true;
  }
  return false;
}

function serveSpaIndex(response, method = "GET") {
  if (method === "HEAD") {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end();
    return;
  }
  fs.readFile(SPA_INDEX_PATH, (error, buffer) => {
    if (error) {
      const isMissing = error.code === "ENOENT";
      sendJson(response, 503, {
        error: isMissing
          ? "SPA not built. Run npm run build in client/ (or npm run build:client from repo root)."
          : `Unable to read SPA index (${error.code || error.message}).`
      });
      return;
    }
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end(buffer);
  });
}

/** 构建产物：/assets/*、/favicon.svg 等 */
function serveClientDistAsset(pathname, response, method = "GET") {
  if (!pathname.startsWith("/assets/") && pathname !== "/favicon.svg") {
    return false;
  }
  const rel = pathname.slice(1).replace(/\\/g, "/");
  if (!rel || rel.includes("..")) {
    return false;
  }
  const filePath = path.join(CLIENT_DIST, rel);
  if (!filePath.startsWith(CLIENT_DIST)) {
    return false;
  }
  fs.stat(filePath, (statError, stats) => {
    if (statError || !stats.isFile()) {
      sendJson(response, 404, { error: "Resource not found." });
      return;
    }
    const extension = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[extension] || "application/octet-stream";
    fs.readFile(filePath, (readError, buffer) => {
      if (readError) {
        sendJson(response, 500, { error: "Unable to read SPA asset." });
        return;
      }
      const headers = {
        "Content-Type": contentType,
        "Content-Length": buffer.length
      };
      response.writeHead(200, headers);
      if (method === "HEAD") {
        response.end();
      } else {
        response.end(buffer);
      }
    });
  });
  return true;
}

function serveStaticFile(requestPath, response, method = "GET", request = null) {
  const normalizedPath = path.normalize(requestPath).replace(/^(\.\.[/\\])+/, "");
  const pathSlash = normalizedPath.replace(/\\/g, "/");
  const filePath = path.join(PUBLIC_DIR, normalizedPath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendJson(response, 403, { error: "Forbidden." });
    return;
  }

  fs.stat(filePath, (statError, stats) => {
    if (statError || !stats.isFile()) {
      if (pathSlash === "cases") {
        if (request) {
          const u = new URL(request.url, `http://${request.headers.host}`);
          u.pathname = "/matters";
          if (!u.searchParams.has("tab")) u.searchParams.set("tab", "cases");
          redirect(response, `${u.pathname}${u.search}`);
        } else {
          redirect(response, "/matters?tab=cases");
        }
        return;
      }
      sendJson(response, 404, { error: "Resource not found." });
      return;
    }

    const extension = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[extension] || "application/octet-stream";

    fs.readFile(filePath, (readError, buffer) => {
      if (readError) {
        sendJson(response, 500, { error: `Unable to read ${path.basename(filePath)}.` });
        return;
      }

      const headers = {
        "Content-Type": contentType,
        "Content-Length": buffer.length
      };
      response.writeHead(200, headers);
      if (method === "HEAD") {
        response.end();
      } else {
        response.end(buffer);
      }
    });
  });
}

async function readRequestBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function buildInput(caseText, transcript, locale = "zh") {
  const isEn = locale === "en";
  const priorMessages = transcript.length
    ? transcript.map((entry, index) => `${index + 1}. ${entry.name}:\n${entry.content}`).join("\n\n")
    : isEn
      ? "No prior hearing record."
      : "尚无前置庭审记录。";

  if (isEn) {
    return [
      "Below are the materials for this civil hearing.",
      "",
      `Case materials:\n${caseText}`,
      "",
      `Prior hearing record:\n${priorMessages}`,
      "",
      "Respond in clear Chinese paragraphs suitable for direct display in the UI."
    ].join("\n");
  }

  return [
    "以下是本场民事庭审材料。",
    "",
    `案情材料：\n${caseText}`,
    "",
    `前置庭审记录：\n${priorMessages}`,
    "",
    "请用清晰的中文段落回复，便于直接展示在界面中。"
  ].join("\n");
}

/** 解析【主张】等标记；用于归档与前端四块展示 */
function parseStructuredRoundZh(text) {
  const t = String(text || "").trim();
  const pick = (label) => {
    try {
      const re = new RegExp(`【${label}】\\s*([\\s\\S]*?)(?=\\n【|$)`);
      const m = t.match(re);
      return m ? m[1].trim() : "";
    } catch {
      return "";
    }
  };
  return {
    claim: pick("主张"),
    evidence: pick("证据"),
    attack: pick("攻击点"),
    response: pick("回应点"),
    followUp: pick("追问"),
    stageNote: pick("阶段性判断"),
    issueClose: pick("争点收束")
  };
}

function buildPrompts(agent, caseText, transcript, locale = "zh") {
  const shellLocale = locale === "en" ? "en" : "zh";
  const systemPrompt =
    shellLocale === "en"
      ? agent.instructions
      : agent.instructionsZh || agent.instructions;
  return {
    systemPrompt,
    userPrompt: buildInput(caseText, transcript, shellLocale),
    contextCount: transcript.length,
    contextSources: transcript.map((entry) => entry.name)
  };
}

function createOpenAIClient() {
  return new OpenAI({
    apiKey: resolvedApiKey,
    baseURL: resolvedBaseUrl || undefined
  });
}

async function runAgent(agent, caseText, transcript, model, locale = "zh") {
  const prompts = buildPrompts(agent, caseText, transcript, locale);
  const client = createOpenAIClient();

  const response = await client.chat.completions.create({
    model,
    temperature: 0.6,
    messages: [
      { role: "system", content: prompts.systemPrompt },
      { role: "user", content: prompts.userPrompt }
    ]
  });

  const content = response.choices?.[0]?.message?.content?.trim() || "";
  if (!content) {
    throw new Error(`${agent.name} returned no displayable content.`);
  }

  return {
    name: agent.name,
    phase: agent.phase,
    role: agent.role,
    content,
    prompts,
    model,
    verdict: Boolean(agent.verdict),
    blocks: parseStructuredRoundZh(content)
  };
}

/**
 * Second-pass LLM call: compact JSON for archive / review UI. OpenAI-compatible `response_format` used when supported.
 */
async function runStructuredReview(caseText, transcript, model) {
  if (!resolvedApiKey || !transcript.length) {
    return null;
  }

  const transcriptText = transcript
    .map((t) => `### ${t.name}\n${String(t.content || "").trim()}`)
    .join("\n\n")
    .slice(0, 14000);
  const caseExcerpt = String(caseText || "").trim().slice(0, 8000);

  const systemPrompt = [
    "你是民事诉讼庭审分析师。只输出一个 JSON 对象，不要 markdown，不要代码围栏，不要多余说明。",
    "字段要求：",
    'winner: 必须是 "plaintiff" | "defendant" | "unclear" 之一（基于法官归纳的倾向，不是最终判决）。',
    "judgeReasonSummary: 字符串，2～5 句中文，概括裁判倾向与理由。",
    "keyIssues: 字符串数组，3～6 条，每条一句，概括关键争点。",
    "keyEvidence: 字符串数组，3～6 条，证据主题（非全文）。",
    "plaintiffAdvantage plaintiffWeakness defendantAdvantage defendantWeakness: 各一句中文。",
    "plaintiffTactics defendantTactics: 各 2～4 条短标签（策略名）。"
  ].join("\n");

  const userPrompt = `案情材料：\n${caseExcerpt}\n\n完整庭审发言：\n${transcriptText}`;

  const client = createOpenAIClient();
  const baseReq = {
    model,
    temperature: 0.25,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt }
    ]
  };

  let content = "";
  try {
    const res = await client.chat.completions.create({
      ...baseReq,
      response_format: { type: "json_object" }
    });
    content = res.choices?.[0]?.message?.content?.trim() || "";
  } catch (e) {
    try {
      const res = await client.chat.completions.create(baseReq);
      content = res.choices?.[0]?.message?.content?.trim() || "";
    } catch (e2) {
      console.warn("Structured review LLM call failed:", e2?.message || e2);
      return null;
    }
  }

  if (!content) return null;

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    const m = content.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      parsed = JSON.parse(m[0]);
    } catch {
      return null;
    }
  }

  const w = parsed.winner;
  const validWinner = w === "plaintiff" || w === "defendant" || w === "unclear";

  const toArr = (v, max) =>
    Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean).slice(0, max) : [];

  const judgeReasonSummary = String(parsed.judgeReasonSummary || "").trim();
  const keyIssues = toArr(parsed.keyIssues, 8);
  const keyEvidence = toArr(parsed.keyEvidence, 8);
  const plaintiffAdvantage = String(parsed.plaintiffAdvantage || "").trim();
  const plaintiffWeakness = String(parsed.plaintiffWeakness || "").trim();
  const defendantAdvantage = String(parsed.defendantAdvantage || "").trim();
  const defendantWeakness = String(parsed.defendantWeakness || "").trim();
  const plaintiffTactics = toArr(parsed.plaintiffTactics, 6);
  const defendantTactics = toArr(parsed.defendantTactics, 6);

  const hasAny =
    validWinner ||
    judgeReasonSummary.length > 0 ||
    keyIssues.length > 0 ||
    keyEvidence.length > 0 ||
    plaintiffAdvantage ||
    plaintiffWeakness ||
    defendantAdvantage ||
    defendantWeakness ||
    plaintiffTactics.length > 0 ||
    defendantTactics.length > 0;

  if (!hasAny) {
    return null;
  }

  return {
    ...(validWinner ? { winner: w } : {}),
    judgeReasonSummary,
    keyIssues,
    keyEvidence,
    plaintiffAdvantage,
    plaintiffWeakness,
    defendantAdvantage,
    defendantWeakness,
    plaintiffTactics,
    defendantTactics
  };
}

async function runAgentStream(agent, caseText, transcript, model, onChunk, locale = "zh") {
  const prompts = buildPrompts(agent, caseText, transcript, locale);
  const client = createOpenAIClient();

  const stream = await client.chat.completions.create({
    model,
    temperature: 0.6,
    stream: true,
    messages: [
      { role: "system", content: prompts.systemPrompt },
      { role: "user", content: prompts.userPrompt }
    ]
  });

  let content = "";
  for await (const chunk of stream) {
    const delta = chunk.choices?.[0]?.delta;
    const piece = typeof delta?.content === "string" ? delta.content : "";
    if (!piece) {
      continue;
    }

    content += piece;
    onChunk(piece);
  }

  const finalContent = content.trim();
  if (!finalContent) {
    throw new Error(`${agent.name} returned no displayable content.`);
  }

  return {
    name: agent.name,
    phase: agent.phase,
    role: agent.role,
    content: finalContent,
    prompts,
    model,
    verdict: Boolean(agent.verdict),
    blocks: parseStructuredRoundZh(finalContent)
  };
}

async function handleTrial(request, response) {
  if (!resolvedApiKey) {
    sendJson(response, 500, {
      error: "Missing API key. Configure LLM_API_KEY in env or .env."
    });
    return;
  }

  let payload;
  try {
    payload = await readRequestBody(request);
  } catch {
    sendJson(response, 400, { error: "Request body is not valid JSON." });
    return;
  }

  const caseText = String(payload.caseText || "").trim();
  const model = String(payload.model || MODEL_FALLBACK).trim() || MODEL_FALLBACK;
  const locale = String(payload.locale || "zh").toLowerCase() === "en" ? "en" : "zh";

  if (!caseText) {
    sendJson(response, 400, { error: "caseText cannot be empty." });
    return;
  }

  try {
    const transcript = [];
    for (const agent of trialPhaseDefinitions) {
      const result = await runAgent(agent, caseText, transcript, model, locale);
      transcript.push(result);
    }

    let structuredReview = null;
    try {
      structuredReview = await runStructuredReview(caseText, transcript, model);
    } catch (e) {
      console.warn("Structured review failed:", e?.message || e);
    }

    sendJson(response, 200, {
      summary: "This hearing uses a plaintiff-vs-defendant adversarial flow with alternating attacks and a final judicial summary.",
      keyPoints: `Model: ${model}. baseURL: ${resolvedBaseUrl || "OpenAI default"}.`,
      agents: transcript,
      structuredReview,
      structuredReviewFailed: !structuredReview
    });
  } catch (error) {
    console.error(error);
    sendJson(response, 500, {
      error: `Model call failed: ${error.message}`
    });
  }
}

async function handleTrialStream(request, response) {
  if (!resolvedApiKey) {
    sendJson(response, 500, {
      error: "Missing API key. Configure LLM_API_KEY in env or .env."
    });
    return;
  }

  let payload;
  try {
    payload = await readRequestBody(request);
  } catch {
    sendJson(response, 400, { error: "Request body is not valid JSON." });
    return;
  }

  const caseText = String(payload.caseText || "").trim();
  const model = String(payload.model || MODEL_FALLBACK).trim() || MODEL_FALLBACK;
  const locale = String(payload.locale || "zh").toLowerCase() === "en" ? "en" : "zh";

  if (!caseText) {
    sendJson(response, 400, { error: "caseText cannot be empty." });
    return;
  }

  response.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive"
  });

  writeSseEvent(response, "summary", {
    summary:
      "Live hearing (MVP six phases): 原告主张 → 被告答辩 → 争点确认 → 举证质证 → 法律适用辩论 → 裁判结果. Each round uses structured sections 【主张】【证据】【攻击点】【回应点】.",
    keyPoints: `Model: ${model}. baseURL: ${resolvedBaseUrl || "OpenAI default"}.`,
    totalAgents: trialPhaseDefinitions.length
  });

  try {
    const transcript = [];
    for (const agent of trialPhaseDefinitions) {
      const prompts = buildPrompts(agent, caseText, transcript, locale);

      writeSseEvent(response, "agent-start", {
        name: agent.name,
        phase: agent.phase,
        role: agent.role,
        prompts,
        model,
        verdict: Boolean(agent.verdict)
      });

      const result = await runAgentStream(agent, caseText, transcript, model, (piece) => {
        writeSseEvent(response, "agent-delta", {
          name: agent.name,
          chunk: piece
        });
      }, locale);

      transcript.push(result);
      writeSseEvent(response, "agent-complete", result);
    }

    let structuredReview = null;
    try {
      structuredReview = await runStructuredReview(caseText, transcript, model);
    } catch (e) {
      console.warn("Structured review failed:", e?.message || e);
    }

    writeSseEvent(response, "complete", {
      summary: "Live hearing completed. Six MVP phases and structured rounds archived.",
      keyPoints: `Flow: 原告主张 → 被告答辩 → 争点确认 → 举证质证 → 法律适用辩论 → 裁判结果. Model: ${model}.`,
      agents: transcript,
      structuredReview,
      structuredReviewFailed: !structuredReview
    });
  } catch (error) {
    console.error(error);
    writeSseEvent(response, "error", {
      error: `Model call failed: ${error.message}`
    });
  } finally {
    response.end();
  }
}

/** Strip trailing slash so /courtroom/ matches /courtroom (avoids 404 JSON from static fallback). */
function normalizePathname(pathname) {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);
  const pathname = normalizePathname(requestUrl.pathname);

  const m = request.method;
  const getOrHead = m === "GET" || m === "HEAD";

  if (getOrHead && pathname === "/") {
    redirect(response, "/consult");
    return;
  }

  /** 旧书签 /legacy/* → SPA */
  if (getOrHead && pathname.startsWith("/legacy/")) {
    const rest = pathname.slice("/legacy".length);
    if (rest === "/courtroom" || rest === "/review") {
      redirect(response, `${rest}${requestUrl.search}`);
      return;
    }
    if (rest === "/warcases") {
      redirect(response, `/review${requestUrl.search}`);
      return;
    }
  }

  if (getOrHead && pathname === "/warcases") {
    const u = new URL(request.url, `http://${request.headers.host}`);
    u.pathname = "/review";
    redirect(response, `${u.pathname}${u.search}`);
    return;
  }

  if (getOrHead && pathname.startsWith("/cases/")) {
    const remainder = pathname.slice("/cases/".length);
    /* /cases/new 由 SPA 承载；其余单段视为 caseId 深链 */
    if (remainder && remainder !== "new" && !remainder.includes("/")) {
      redirect(
        response,
        `/matters?tab=cases&caseId=${encodeURIComponent(remainder)}`
      );
      return;
    }
  }

  if (getOrHead && pathname === "/cases") {
    const u = new URL(request.url, `http://${request.headers.host}`);
    u.pathname = "/matters";
    if (!u.searchParams.has("tab")) {
      u.searchParams.set("tab", "cases");
    }
    redirect(response, `${u.pathname}${u.search}`);
    return;
  }

  if (getOrHead && serveClientDistAsset(pathname, response, m)) {
    return;
  }

  /* 避免 /index.html、/client/dist/index.html 落到静态回退去读仓库根目录的 index.html */
  if (getOrHead && (pathname === "/index.html" || pathname === "/client/dist/index.html")) {
    serveSpaIndex(response, m);
    return;
  }

  if (getOrHead && isSpaRoute(pathname)) {
    serveSpaIndex(response, m);
    return;
  }

  if (getOrHead && pathname === "/api/reviews") {
    handleGetReviews(request, response);
    return;
  }

  if (getOrHead && pathname === "/api/cases") {
    handleGetCases(request, response);
    return;
  }

  if (getOrHead && pathname === "/api/brief-drafts") {
    handleGetBriefDrafts(request, response);
    return;
  }

  if (getOrHead && pathname === "/api/consult-sessions") {
    handleGetConsultSessions(request, response);
    return;
  }

  if (getOrHead && pathname === "/api/context-library") {
    handleGetContextLibrary(request, response);
    return;
  }

  if (getOrHead && pathname === "/api/prompt-profile") {
    handleGetPromptProfile(request, response);
    return;
  }

  if (getOrHead) {
    serveStaticFile(decodeURIComponent(pathname.slice(1)), response, m, request);
    return;
  }

  if (request.method === "POST" && pathname === "/api/reviews") {
    await handlePostReviews(request, response);
    return;
  }

  if (request.method === "POST" && pathname === "/api/cases") {
    handlePostCases(request, response);
    return;
  }

  if (request.method === "POST" && pathname === "/api/consult/sessions") {
    handlePostConsultSessionCreate(request, response);
    return;
  }

  if (request.method === "PUT" && pathname === "/api/consult/sessions") {
    handlePutConsultSession(request, response);
    return;
  }

  if (request.method === "POST" && pathname === "/api/consult/stream") {
    await handleConsultStream(request, response);
    return;
  }

  if (request.method === "POST" && pathname === "/api/brief-drafts/from-consult") {
    await handlePostBriefDraftFromConsult(request, response);
    return;
  }

  if (request.method === "POST" && pathname === "/api/brief-drafts") {
    handlePostBriefDraft(request, response);
    return;
  }

  if (request.method === "PUT" && pathname === "/api/brief-drafts") {
    handlePutBriefDraft(request, response);
    return;
  }

  if (request.method === "DELETE" && pathname === "/api/brief-drafts") {
    handleDeleteBriefDraft(request, response);
    return;
  }

  if (request.method === "PUT" && pathname === "/api/context-library") {
    handlePutContextLibrary(request, response);
    return;
  }

  if (request.method === "PUT" && pathname === "/api/prompt-profile") {
    handlePutPromptProfile(request, response);
    return;
  }

  if (request.method === "POST" && pathname === "/api/prompt-context/extract-from-review") {
    await handlePostExtractFromReview(request, response);
    return;
  }

  if (request.method === "POST" && pathname === "/api/prompt-context/pending/merge") {
    await handlePostPendingMerge(request, response);
    return;
  }

  if (request.method === "DELETE" && pathname === "/api/prompt-context/pending") {
    handleDeletePending(request, response);
    return;
  }

  if (request.method === "POST" && pathname === "/api/trial/stream") {
    await handleTrialStream(request, response);
    return;
  }

  sendJson(response, 404, { error: "Resource not found." });
});

server.listen(PORT, () => {
  console.log(`Courtroom multi-agent demo listening on http://localhost:${PORT}`);
});
