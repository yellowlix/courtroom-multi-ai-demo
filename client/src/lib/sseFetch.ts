/** POST + SSE：解析 event:/data: 行（与 server writeSseEvent 一致） */
export async function postSse(
  url: string,
  body: Record<string, unknown>,
  onEvent: (eventName: string, data: unknown) => void
): Promise<void> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = (await res.json()) as { error?: string };
      if (j.error) msg = j.error;
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  const reader = res.body?.getReader();
  if (!reader) throw new Error("No response body");
  const decoder = new TextDecoder();
  let buffer = "";
  let currentEvent = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() || "";
    for (const block of blocks) {
      if (!block.trim()) continue;
      currentEvent = "";
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) {
          currentEvent = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          const raw = line.slice(5).trim().replace(/\r$/, "");
          try {
            const data = JSON.parse(raw) as unknown;
            onEvent(currentEvent || "message", data);
          } catch {
            onEvent(currentEvent || "message", raw);
          }
        }
      }
    }
  }
}
