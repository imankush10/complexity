"use client";

import { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: string;
  queries?: string[];
};

type Chat = {
  id: string;
  title: string;
  messages: Message[];
};

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

type SourceMap = Record<string, string>;

function parseSourceMap(sources: string): SourceMap {
  if (!sources) return {};
  const map: SourceMap = {};
  const regex = /===\s*\[(\d+)\][^\n]*\nURL:\s*(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(sources)) !== null) {
    const index = match[1];
    const url = match[2];
    if (index && url) {
      map[index] = url;
    }
  }
  return map;
}

function linkifyCitations(content: string, sourceMap: SourceMap): string {
  if (!content) return content;
  let updated = content.replace(/\[(\d+)\]/g, (full, idx) => {
    const url = sourceMap[idx];
    if (!url) return full;
    return `[\[${idx}\]](${url})`;
  });

  updated = updated.replace(/\(Source:\s*\[\d+\]\)/g, (full) => {
    const match = full.match(/\[(\d+)\]/);
    if (!match) return full;
    const idx = match[1];
    const url = sourceMap[idx];
    if (!url) return full;
    return `(Source: [\[${idx}\]](${url}))`;
  });

  return updated;
}

function createNewChat(): Chat {
  return {
    id: crypto.randomUUID(),
    title: "New chat",
    messages: [],
  };
}

type StreamHandlers = {
  onStatus: (message: string) => void;
  onQueries: (queries: string[]) => void;
  onSources: (sources: string) => void;
  onToken: (token: string) => void;
  onError: (message: string) => void;
  onDone: () => void;
};

async function askBackendStream(query: string, handlers: StreamHandlers) {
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

export default function Home() {
  const [chats, setChats] = useState<Chat[]>([createNewChat()]);
  const [activeChatId, setActiveChatId] = useState<string>(chats[0].id);
  const [input, setInput] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [status, setStatus] = useState<string>("");

  const activeChat = useMemo(
    () => chats.find((chat) => chat.id === activeChatId) ?? chats[0],
    [activeChatId, chats],
  );

  const updateActiveChat = (updater: (chat: Chat) => Chat) => {
    setChats((prev) =>
      prev.map((chat) => (chat.id === activeChatId ? updater(chat) : chat)),
    );
  };

  const updateMessage = (
    id: string,
    updater: (message: Message) => Message,
  ) => {
    updateActiveChat((chat) => ({
      ...chat,
      messages: chat.messages.map((message) =>
        message.id === id ? updater(message) : message,
      ),
    }));
  };

  const handleNewChat = () => {
    const newChat = createNewChat();
    setChats((prev) => [newChat, ...prev]);
    setActiveChatId(newChat.id);
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    const chatTitle =
      activeChat.title === "New chat" ? trimmed.slice(0, 40) : activeChat.title;

    const userMessageId = crypto.randomUUID();
    const assistantMessageId = crypto.randomUUID();

    updateActiveChat((chat) => ({
      ...chat,
      title: chatTitle,
      messages: [
        ...chat.messages,
        { id: userMessageId, role: "user", content: trimmed },
        {
          id: assistantMessageId,
          role: "assistant",
          content: "",
          sources: "",
          queries: [],
        },
      ],
    }));

    setInput("");
    setIsLoading(true);
    setStatus("Connecting...");

    try {
      await askBackendStream(trimmed, {
        onStatus: (message) => setStatus(message),
        onQueries: (queries) =>
          updateMessage(assistantMessageId, (message) => ({
            ...message,
            queries,
          })),
        onSources: (sources) =>
          updateMessage(assistantMessageId, (message) => ({
            ...message,
            sources,
          })),
        onToken: (token) =>
          updateMessage(assistantMessageId, (message) => ({
            ...message,
            content: `${message.content}${token}`,
          })),
        onError: (message) =>
          updateMessage(assistantMessageId, (msg) => ({
            ...msg,
            content: message,
          })),
        onDone: () => setStatus(""),
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.";
      updateMessage(assistantMessageId, (msg) => ({
        ...msg,
        content: message,
      }));
    } finally {
      setIsLoading(false);
      setStatus("");
    }
  };

  const renderMarkdown = (message: Message) => {
    const sourceMap = parseSourceMap(message.sources ?? "");
    const content = linkifyCitations(message.content, sourceMap);
    return (
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          a: ({ href, children, ...props }) => {
            const text = Array.isArray(children)
              ? children.map((child) => String(child)).join("")
              : String(children);
            const isCitation = /^\d+$/.test(text) || /^\[\d+\]$/.test(text);
            return (
              <a
                {...props}
                href={href}
                target={isCitation ? "_blank" : "_blank"}
                rel="noreferrer"
                className={isCitation ? "citation-link" : undefined}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    );
  };

  return (
    <div className="flex min-h-screen bg-neutral-950 text-neutral-100">
      <aside className="hidden w-72 flex-col border-r border-neutral-900 bg-neutral-950/80 p-6 md:flex">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.3em] text-neutral-500">
              Complexity
            </p>
            <h1 className="text-lg font-semibold text-neutral-100">
              Deep Research
            </h1>
          </div>
          <button
            onClick={handleNewChat}
            className="rounded-full border border-neutral-800 px-3 py-1 text-xs font-medium text-neutral-200 hover:border-neutral-500"
          >
            New
          </button>
        </div>

        <div className="space-y-2">
          {chats.map((chat) => (
            <button
              key={chat.id}
              onClick={() => setActiveChatId(chat.id)}
              className={`w-full rounded-xl px-4 py-3 text-left text-sm transition ${
                chat.id === activeChatId
                  ? "bg-neutral-900 text-white"
                  : "text-neutral-300 hover:bg-neutral-900/60"
              }`}
            >
              {chat.title}
            </button>
          ))}
        </div>
      </aside>

      <main className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-neutral-900 bg-neutral-950/80 px-6 py-4 backdrop-blur">
          <div>
            <h2 className="text-lg font-semibold text-neutral-100">
              Ask with evidence
            </h2>
            <p className="text-sm text-neutral-400">
              Responses grounded in live sources from your Python backend.
            </p>
          </div>
          <div className="text-xs text-neutral-500">
            {isLoading ? "Working" : "Ready"}
          </div>
        </header>

        <section className="flex-1 overflow-y-auto px-6 py-6">
          <div className="mx-auto flex max-w-3xl flex-col gap-6">
            {activeChat.messages.length === 0 ? (
              <div className="rounded-2xl border border-neutral-900 bg-neutral-950/60 p-8">
                <h3 className="text-lg font-semibold text-neutral-100">
                  Start a deep research session
                </h3>
                <p className="mt-2 text-sm text-neutral-400">
                  Ask complex questions and get citations, source material, and
                  structured answers.
                </p>
              </div>
            ) : (
              activeChat.messages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`rounded-2xl border px-5 py-4 shadow-sm ${
                    message.role === "user"
                      ? "border-neutral-800 bg-neutral-900/60"
                      : "border-neutral-900 bg-neutral-950"
                  }`}
                >
                  <p className="text-xs uppercase tracking-widest text-neutral-500">
                    {message.role === "user" ? "You" : "Research Output"}
                  </p>
                  <div className="markdown content-font mt-3 text-[15px] leading-relaxed text-neutral-100 md:text-base">
                    {renderMarkdown(message)}
                  </div>

                  {message.queries && message.queries.length > 0 && (
                    <div className="content-font mt-4 rounded-xl border border-neutral-900 bg-neutral-950/80 p-4 text-sm text-neutral-300">
                      <p className="mb-2 text-sm font-semibold text-neutral-200">
                        Search Strategy
                      </p>
                      <ul className="list-disc space-y-1 pl-4">
                        {message.queries.map((query, queryIndex) => (
                          <li key={`${query}-${queryIndex}`}>{query}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {message.sources && message.sources.length > 0 && (
                    <details className="content-font mt-4 rounded-xl border border-neutral-900 bg-neutral-950/80 p-4 text-sm text-neutral-300">
                      <summary className="cursor-pointer text-sm font-semibold text-neutral-200">
                        Source Material
                      </summary>
                      <pre className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">
                        {message.sources}
                      </pre>
                    </details>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        <footer className="border-t border-neutral-900 bg-neutral-950/80 px-6 py-4">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask a high-stakes question..."
              className="flex-1 rounded-full border border-neutral-800 bg-neutral-950/60 px-5 py-3 text-sm text-neutral-100 focus:border-neutral-400 focus:outline-none"
            />
            <button
              onClick={handleSend}
              disabled={isLoading}
              className="rounded-full bg-neutral-100 px-5 py-3 text-sm font-semibold text-neutral-950 transition hover:bg-white disabled:cursor-not-allowed disabled:bg-neutral-300"
            >
              {isLoading ? "Working" : "Send"}
            </button>
          </div>
          <div className="mx-auto mt-2 flex max-w-3xl items-center justify-between text-xs text-neutral-500">
            <span>{status || (isLoading ? "Working..." : "Ready")}</span>
            <span>Connected to backend: {API_BASE_URL}</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
