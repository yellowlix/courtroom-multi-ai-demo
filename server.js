const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const OpenAI = require("openai");

const PORT = Number(process.env.PORT || 3000);
const MODEL_FALLBACK = process.env.LLM_MODEL || "doubao-seed-2-0-pro-260215";
const PUBLIC_DIR = __dirname;
const INDEX_PATH = path.join(PUBLIC_DIR, "index.html");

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

const resolvedApiKey = process.env.LLM_API_KEY || process.env.OPENAI_API_KEY || process.env.MOONSHOT_API_KEY;
const resolvedBaseUrl = process.env.LLM_BASE_URL || process.env.OPENAI_BASE_URL || process.env.MOONSHOT_BASE_URL;

if (!resolvedApiKey) {
  console.warn("Missing LLM_API_KEY/OPENAI_API_KEY/MOONSHOT_API_KEY. API requests will fail until one is set.");
}

const agentDefinitions = [
  {
    name: "书记员 AI",
    phase: "阶段一",
    role: "整理案情、提取争议焦点，生成供后续代理引用的中立摘要。",
    instructions:
      "你是模拟法庭中的书记员。请保持中立，用中文输出。你的任务是根据案情生成结构化庭审摘要，必须包含：案情摘要、争议焦点、关键证据、待查明问题。不要下判决。"
  },
  {
    name: "检察官 AI",
    phase: "阶段二",
    role: "发表首轮公诉意见，先建立完整的指控链和举证逻辑。",
    instructions:
      "你是模拟法庭中的检察官，正在进行首轮陈词。请使用中文，基于原始案情和已有上下文提出公诉意见。必须包含：指控主张、证据链说明、对辩方可能抗辩的预判。不要编造案情之外的事实。"
  },
  {
    name: "辩护律师 AI",
    phase: "阶段三",
    role: "针对检方首轮陈词逐点反驳，强调证据断点和证明标准缺口。",
    instructions:
      "你是模拟法庭中的辩护律师，正在进行反驳陈词。请使用中文，基于原始案情和前序角色输出进行抗辩，尤其要直接回应检察官的核心指控。必须包含：辩护主张、对检方观点的回应、证据漏洞、合理怀疑点、希望补充审查的事项。"
  },
  {
    name: "检察官 AI（再回应）",
    phase: "阶段四",
    role: "针对辩方反驳进行第二轮回应，补强检方逻辑并聚焦争点。",
    instructions:
      "你是模拟法庭中的检察官，正在进行第二轮回应。请使用中文，基于原始案情和前序角色发言，重点回应辩护律师提出的质疑。必须包含：对辩方观点的回应、仍然成立的核心指控、哪些证据最值得法庭采信、需要法庭重点关注的争点。不要编造新事实。"
  },
  {
    name: "法官 AI",
    phase: "阶段五",
    role: "综合控辩双方两轮交锋结果，权衡证明力并给出裁判意见。",
    instructions:
      "你是模拟法庭中的法官。请使用中文，综合原始案情和前序角色发言，尤其要比较检方与辩方的交锋结果。必须包含：争点归纳、对控辩双方观点的比较分析、采信分析、裁判倾向、后续程序建议。保持审慎，不要把不确定事实说成既定事实。"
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
      sendJson(response, 500, { error: "无法读取前端页面。" });
      return;
    }

    response.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8"
    });
    response.end(buffer);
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
    ? transcript.map((entry, index) => `${index + 1}. ${entry.name}：\n${entry.content}`).join("\n\n")
    : "暂无前序代理输出。";

  return (
    "以下是模拟法庭案件材料，请围绕它工作。\n\n" +
    `原始案情：\n${caseText}\n\n` +
    `前序代理发言：\n${priorMessages}\n\n` +
    "请根据你的角色职责，输出清晰、成段、适合前端直接展示的内容。"
  );
}

function buildPrompts(agent, caseText, transcript) {
  return {
    systemPrompt: agent.instructions,
    userPrompt: buildInput(caseText, transcript),
    contextCount: transcript.length,
    contextSources: transcript.map((entry) => entry.name)
  };
}

async function runAgent(agent, caseText, transcript, model) {
  const prompts = buildPrompts(agent, caseText, transcript);
  const client = new OpenAI({
    apiKey: resolvedApiKey,
    baseURL: resolvedBaseUrl || undefined
  });

  const response = await client.chat.completions.create({
    model,
    temperature: 0.6,
    messages: [
      {
        role: "system",
        content: prompts.systemPrompt
      },
      {
        role: "user",
        content: prompts.userPrompt
      }
    ]
  });

  const content = response.choices?.[0]?.message?.content?.trim() || "";
  if (!content) {
    throw new Error(`${agent.name} 未返回可展示内容。`);
  }

  return {
    name: agent.name,
    phase: agent.phase,
    role: agent.role,
    content,
    prompts,
    model,
    verdict: agent.name === "法官 AI"
  };
}

async function runAgentStream(agent, caseText, transcript, model, onChunk) {
  const prompts = buildPrompts(agent, caseText, transcript);
  const client = new OpenAI({
    apiKey: resolvedApiKey,
    baseURL: resolvedBaseUrl || undefined
  });

  const stream = await client.chat.completions.create({
    model,
    temperature: 0.6,
    stream: true,
    messages: [
      {
        role: "system",
        content: prompts.systemPrompt
      },
      {
        role: "user",
        content: prompts.userPrompt
      }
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
    throw new Error(`${agent.name} 未返回可展示内容。`);
  }

  return {
    name: agent.name,
    phase: agent.phase,
    role: agent.role,
    content: finalContent,
    prompts,
    model,
    verdict: agent.name === "法官 AI"
  };
}

async function handleTrial(request, response) {
  if (!resolvedApiKey) {
    sendJson(response, 500, { error: "服务端未检测到可用密钥，请先在环境变量或 .env 中配置 LLM_API_KEY。" });
    return;
  }

  let payload;
  try {
    payload = await readRequestBody(request);
  } catch (error) {
    sendJson(response, 400, { error: "请求体不是有效的 JSON。" });
    return;
  }

  const caseText = String(payload.caseText || "").trim();
  const model = String(payload.model || MODEL_FALLBACK).trim() || MODEL_FALLBACK;

  if (!caseText) {
    sendJson(response, 400, { error: "案情内容不能为空。" });
    return;
  }

  try {
    const transcript = [];
    for (const agent of agentDefinitions) {
      const result = await runAgent(agent, caseText, transcript, model);
      transcript.push(result);
    }

    sendJson(response, 200, {
      summary: "本次庭审使用辩论式多代理协作。书记员先整理案情，随后控辩双方进行两轮交锋，最后由法官综合双方论证后裁判。",
      keyPoints: `协作链路为：书记员整理焦点，检方首轮陈词，辩方反驳，检方再回应，法官最终裁判。当前后端 baseURL：${resolvedBaseUrl || "OpenAI default"}。`,
      agents: transcript
    });
  } catch (error) {
    console.error(error);
    sendJson(response, 500, {
      error: `模型调用失败：${error.message}`
    });
  }
}

async function handleTrialStream(request, response) {
  if (!resolvedApiKey) {
    response.writeHead(500, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive"
    });
    writeSseEvent(response, "error", {
      error: "服务端未检测到可用密钥，请先在环境变量或 .env 中配置 LLM_API_KEY。"
    });
    response.end();
    return;
  }

  let payload;
  try {
    payload = await readRequestBody(request);
  } catch (error) {
    response.writeHead(400, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive"
    });
    writeSseEvent(response, "error", { error: "请求体不是有效的 JSON。" });
    response.end();
    return;
  }

  const caseText = String(payload.caseText || "").trim();
  const model = String(payload.model || MODEL_FALLBACK).trim() || MODEL_FALLBACK;

  if (!caseText) {
    response.writeHead(400, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive"
    });
    writeSseEvent(response, "error", { error: "案情内容不能为空。" });
    response.end();
    return;
  }

  response.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive"
  });

  writeSseEvent(response, "summary", {
    summary: "本次庭审采用流式辩论模式。书记员先整理争点，随后检方与辩方展开两轮交锋，法官最后总结裁判。",
    keyPoints: `当前请求模型：${model}。后端 baseURL：${resolvedBaseUrl || "OpenAI default"}。`,
    totalAgents: agentDefinitions.length
  });

  try {
    const transcript = [];
    for (const agent of agentDefinitions) {
      writeSseEvent(response, "agent-start", {
        name: agent.name,
        phase: agent.phase,
        role: agent.role,
        prompts: buildPrompts(agent, caseText, transcript),
        model,
        verdict: agent.name === "法官 AI"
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
      summary: "庭审直播结束，辩论式多代理协作已完成，法官裁判意见已生成。",
      keyPoints: `协作链路为：书记员整理焦点，检方首轮陈词，辩方反驳，检方再回应，法官最终裁判。当前模型：${model}。`,
      agents: transcript
    });
  } catch (error) {
    console.error(error);
    writeSseEvent(response, "error", {
      error: `模型调用失败：${error.message}`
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

  if (request.method === "POST" && requestUrl.pathname === "/api/trial") {
    await handleTrial(request, response);
    return;
  }

  if (request.method === "POST" && requestUrl.pathname === "/api/trial/stream") {
    await handleTrialStream(request, response);
    return;
  }

  sendJson(response, 404, { error: "未找到对应资源。" });
});

server.listen(PORT, () => {
  console.log(`Courtroom multi-agent demo listening on http://localhost:${PORT}`);
});
