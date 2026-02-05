const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

type StreamHandlers = {
  onStatus: (message: string) => void;
  onQueries: (queries: string[]) => void;
  onSources: (sources: string) => void;
  onToken: (token: string) => void;
  onError: (message: string) => void;
  onDone: () => void;
};

export async function askBackendStream(query: string, handlers: StreamHandlers) {
  const response = await fetch(`${API_BASE_URL}/ask/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });

  if (!response.ok || !response.body) {
    const errorText = await response.text();
    throw new Error(errorText || "Request failed");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const handleEventBlock = (block: string) => {
    const lines = block.split("\n");
    let event = "message";
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith("event:")) {
        event = line.replace("event:", "").trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.replace("data:", "").trim());
      }
    }

    const rawData = dataLines.join("\n");
    let parsed: any = rawData;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      parsed = rawData;
    }

    switch (event) {
      case "status":
        handlers.onStatus(parsed.message ?? String(parsed));
        break;
      case "queries":
        handlers.onQueries(parsed.queries ?? []);
        break;
      case "sources":
        handlers.onSources(parsed.sources ?? "");
        break;
      case "token":
        handlers.onToken(parsed.token ?? "");
        break;
      case "error":
        handlers.onError(parsed.message ?? "Unexpected error");
        break;
      case "done":
        handlers.onDone();
        break;
      default:
        break;
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";
    for (const part of parts) {
      if (part.trim()) {
        handleEventBlock(part.trim());
      }
    }
  }

  if (buffer.trim()) {
    handleEventBlock(buffer.trim());
  }
}
