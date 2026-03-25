const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const OpenAI = require("openai");

const PORT = Number(process.env.PORT || 3000);
const MODEL_FALLBACK = process.env.LLM_MODEL || "doubao-seed-2-0-pro-260215";
const PUBLIC_DIR = __dirname;
const INDEX_PATH = path.join(PUBLIC_DIR, "index.html");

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

const agentDefinitions = [
  {
    name: "Plaintiff Counsel AI",
    phase: "Opening Claim",
    role: "Represents the plaintiff and establishes the opening liability theory with facts and evidence.",
    instructions:
      "You are the plaintiff's lawyer in a civil courtroom. Respond in Chinese. Present a strong but professional opening claim based only on the provided case materials. Include: plaintiff requests, factual basis, liability theory, strongest evidence path, and the issues the court should confirm first. Do not invent facts outside the case materials."
  },
  {
    name: "Defendant Counsel AI",
    phase: "Defense Answer",
    role: "Represents the defendant and attacks the plaintiff's facts, causation, and proof strength.",
    instructions:
      "You are the defendant's lawyer in a civil courtroom. Respond in Chinese. Build a targeted answer against the plaintiff's opening claim. Include: core defenses, weaknesses in the plaintiff's evidence chain, limits on liability or damages, and the issues the court should treat cautiously. Do not invent facts outside the case materials."
  },
  {
    name: "Plaintiff Counsel AI (Reinforcement)",
    phase: "Evidence Reinforcement",
    role: "Strengthens the plaintiff's proof after the defense answer, focusing on performance, damages, and burden of proof.",
    instructions:
      "You are the plaintiff's lawyer and you are now reinforcing the evidence. Respond in Chinese. Directly answer the defense points and strengthen the plaintiff's proof. Include: point-by-point response, evidence most worth crediting, why the plaintiff meets the proof standard, and which issues deserve the court's focus. Do not invent new facts."
  },
  {
    name: "Defendant Counsel AI (Cross Challenge)",
    phase: "Cross Challenge",
    role: "Continues to reduce the plaintiff's proof value and emphasize defects, alternative explanations, and liability boundaries.",
    instructions:
      "You are the defendant's lawyer and you are now making the final cross challenge. Respond in Chinese. Continue attacking the plaintiff's reinforced theory. Include: weakest link in the plaintiff's proof, uncertainty in damages or liability, alternative explanations, and reasons the court should not fully support the claim. Do not invent new facts."
  },
  {
    name: "Judge AI",
    phase: "Judicial Summary",
    role: "Synthesizes both sides' attacks and defenses and summarizes issues, evidentiary weight, and the likely ruling.",
    instructions:
      "You are the judge in a civil courtroom. Respond in Chinese. Carefully summarize both sides' arguments, the key issues, evidentiary weight, and a likely ruling direction. Include: key issues, comparison of both sides, credibility and weight of major evidence, ruling tendency, and procedural or reasoning notes. Stay cautious and do not turn uncertainty into established fact."
  }
];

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

function serveIndex(response) {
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

function serveStaticFile(requestPath, response) {
  const normalizedPath = path.normalize(requestPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(PUBLIC_DIR, normalizedPath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendJson(response, 403, { error: "Forbidden." });
    return;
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
        sendJson(response, 500, { error: `Unable to read ${path.basename(filePath)}.` });
        return;
      }

      response.writeHead(200, {
        "Content-Type": contentType
      });
      response.end(buffer);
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

function buildInput(caseText, transcript) {
  const priorMessages = transcript.length
    ? transcript.map((entry, index) => `${index + 1}. ${entry.name}:\n${entry.content}`).join("\n\n")
    : "No prior hearing record.";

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

function buildPrompts(agent, caseText, transcript) {
  return {
    systemPrompt: agent.instructions,
    userPrompt: buildInput(caseText, transcript),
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

async function runAgent(agent, caseText, transcript, model) {
  const prompts = buildPrompts(agent, caseText, transcript);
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
    verdict: agent.name === "Judge AI"
  };
}

async function runAgentStream(agent, caseText, transcript, model, onChunk) {
  const prompts = buildPrompts(agent, caseText, transcript);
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
    verdict: agent.name === "Judge AI"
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

  if (!caseText) {
    sendJson(response, 400, { error: "caseText cannot be empty." });
    return;
  }

  try {
    const transcript = [];
    for (const agent of agentDefinitions) {
      const result = await runAgent(agent, caseText, transcript, model);
      transcript.push(result);
    }

    sendJson(response, 200, {
      summary: "This hearing uses a plaintiff-vs-defendant adversarial flow with alternating attacks and a final judicial summary.",
      keyPoints: `Model: ${model}. baseURL: ${resolvedBaseUrl || "OpenAI default"}.`,
      agents: transcript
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
    summary: "Live adversarial hearing: plaintiff claim, defendant answer, plaintiff reinforcement, defendant cross challenge, then judicial summary.",
    keyPoints: `Model: ${model}. baseURL: ${resolvedBaseUrl || "OpenAI default"}.`,
    totalAgents: agentDefinitions.length
  });

  try {
    const transcript = [];
    for (const agent of agentDefinitions) {
      const prompts = buildPrompts(agent, caseText, transcript);

      writeSseEvent(response, "agent-start", {
        name: agent.name,
        phase: agent.phase,
        role: agent.role,
        prompts,
        model,
        verdict: agent.name === "Judge AI"
      });

      const result = await runAgentStream(agent, caseText, transcript, model, (piece) => {
        writeSseEvent(response, "agent-delta", {
          name: agent.name,
          chunk: piece
        });
      });

      transcript.push(result);
      writeSseEvent(response, "agent-complete", result);
    }

    writeSseEvent(response, "complete", {
      summary: "Live hearing completed. All adversarial rounds and the judicial summary have been archived.",
      keyPoints: `Flow: Opening Claim -> Defense Answer -> Evidence Reinforcement -> Cross Challenge -> Judicial Summary. Model: ${model}.`,
      agents: transcript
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

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);

  if (request.method === "GET" && requestUrl.pathname === "/") {
    serveIndex(response);
    return;
  }

  if (request.method === "GET") {
    serveStaticFile(decodeURIComponent(requestUrl.pathname.slice(1)), response);
    return;
  }

  if (request.method === "POST" && requestUrl.pathname === "/api/trial") {
    await handleTrial(request, response);
    return;
  }

  if (request.method === "POST" && requestUrl.pathname === "/api/trial/stream") {
    await handleTrialStream(request, response);
    return;
  }

  sendJson(response, 404, { error: "Resource not found." });
});

server.listen(PORT, () => {
  console.log(`Courtroom multi-agent demo listening on http://localhost:${PORT}`);
});
