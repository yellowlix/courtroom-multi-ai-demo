/** 解析 fetch ReadableStream 中的 SSE 片段（与 index.html parseSseEvents 一致） */
export function parseSseEvents(buffer: string): {
  events: Array<{ event: string; data: unknown }>;
  remaining: string;
} {
  const events: Array<{ event: string; data: unknown }> = [];
  let remaining = buffer;

  while (remaining.includes("\n\n")) {
    const boundary = remaining.indexOf("\n\n");
    const rawEvent = remaining.slice(0, boundary);
    remaining = remaining.slice(boundary + 2);
    const lines = rawEvent.split("\n");
    let eventName = "message";
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length) {
      try {
        events.push({
          event: eventName,
          data: JSON.parse(dataLines.join("\n")),
        });
      } catch {
        /* skip malformed */
      }
    }
  }

  return { events, remaining };
}
