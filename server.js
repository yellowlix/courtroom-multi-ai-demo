const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const OpenAI = require("openai");

const PORT = Number(process.env.PORT || 3000);
const MODEL_FALLBACK = process.env.LLM_MODEL || "doubao-seed-2-0-pro-260215";
const PUBLIC_DIR = __dirname;
const INDEX_PATH = path.join(PUBLIC_DIR, "index.html");
const REVIEW_PATH = path.join(PUBLIC_DIR, "review.html");
const WARCASES_PATH = path.join(PUBLIC_DIR, "warcases.html");
const CASES_PATH = path.join(PUBLIC_DIR, "cases.html");
const CASES_NEW_PATH = path.join(PUBLIC_DIR, "cases-new.html");
const DATA_DIR = path.join(PUBLIC_DIR, "data");
const REVIEW_ARCHIVE_FILE = path.join(DATA_DIR, "review-archive.json");
const CASES_FILE = path.join(DATA_DIR, "cases.json");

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
      const caseText = compileCaseNarrative(body);
      if (!caseText) {
        sendJson(response, 400, { error: "请填写案情：可直接提供全文 caseText，或至少填写摘要/诉请/答辩/证据中一项。" });
        return;
      }
      const title =
        String(body.title || "").trim() ||
        caseText.split(/\r?\n/)[0].slice(0, 48) ||
        "未命名案件";
      const caseType = String(body.caseType || "").trim() || "民事争议";
      const id = `case_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;
      const createdAt = new Date().toISOString();
      const record = {
        id,
        title,
        caseType,
        summary: String(body.summary || "").trim(),
        plaintiffClaim: String(body.plaintiffClaim || "").trim(),
        defendantDirection: String(body.defendantDirection || "").trim(),
        evidenceNotes: String(body.evidenceNotes || "").trim(),
        caseText,
        createdAt
      };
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

function serveIndex(response, method = "GET") {
  if (method === "HEAD") {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end();
    return;
  }
  fs.readFile(INDEX_PATH, (error, buffer) => {
    if (error) {
      sendJson(response, 500, { error: "Unable to read index.html." });
      return;
    }

    response.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8"
    });
    response.end(buffer);
  });
}

function serveReview(response, method = "GET") {
  if (method === "HEAD") {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end();
    return;
  }
  fs.readFile(REVIEW_PATH, (error, buffer) => {
    if (error) {
      sendJson(response, 500, { error: "Unable to read review.html." });
      return;
    }

    response.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8"
    });
    response.end(buffer);
  });
}

function serveWarcases(response, method = "GET") {
  if (method === "HEAD") {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end();
    return;
  }
  fs.readFile(WARCASES_PATH, (error, buffer) => {
    if (error) {
      sendJson(response, 500, { error: "Unable to read warcases.html." });
      return;
    }

    response.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8"
    });
    response.end(buffer);
  });
}

function serveCasesPage(response, filePath, method = "GET") {
  if (method === "HEAD") {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end();
    return;
  }
  fs.readFile(filePath, (error, buffer) => {
    if (error) {
      sendJson(response, 500, { error: "Unable to read cases page." });
      return;
    }
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end(buffer);
  });
}

function serveStaticFile(requestPath, response, method = "GET") {
  const normalizedPath = path.normalize(requestPath).replace(/^(\.\.[/\\])+/, "");
  const pathSlash = normalizedPath.replace(/\\/g, "/");
  const filePath = path.join(PUBLIC_DIR, normalizedPath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendJson(response, 403, { error: "Forbidden." });
    return;
  }

  fs.stat(filePath, (statError, stats) => {
    if (statError || !stats.isFile()) {
      // 无扩展名路径：/cases、/cases/new 落到静态层时仍返回对应 HTML（避免仅因未重启而 404）
      if (pathSlash === "cases") {
        serveCasesPage(response, CASES_PATH, method);
        return;
      }
      if (pathSlash === "cases/new") {
        serveCasesPage(response, CASES_NEW_PATH, method);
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
    redirect(response, "/courtroom");
    return;
  }

  if (getOrHead && pathname === "/courtroom") {
    serveIndex(response, m);
    return;
  }

  if (getOrHead && pathname === "/review") {
    serveReview(response, m);
    return;
  }

  if (getOrHead && pathname === "/warcases") {
    serveWarcases(response, m);
    return;
  }

  if (getOrHead && pathname === "/cases") {
    serveCasesPage(response, CASES_PATH, m);
    return;
  }

  if (getOrHead && pathname === "/cases/new") {
    serveCasesPage(response, CASES_NEW_PATH, m);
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

  if (getOrHead) {
    serveStaticFile(decodeURIComponent(pathname.slice(1)), response, m);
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

  if (request.method === "POST" && pathname === "/api/trial/stream") {
    await handleTrialStream(request, response);
    return;
  }

  sendJson(response, 404, { error: "Resource not found." });
});

server.listen(PORT, () => {
  console.log(`Courtroom multi-agent demo listening on http://localhost:${PORT}`);
});
