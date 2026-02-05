"use client";

import { useMemo, useState } from "react";
import { Chat, Message } from "./types";
import { askBackendStream } from "./lib/api";
import ChatSidebar from "./components/ChatSidebar";
import ChatArea from "./components/ChatArea";
import ChatInput from "./components/ChatInput";

function createNewChat(): Chat {
  return {
    id: crypto.randomUUID(),
    title: "New chat",
    messages: [],
  };
}

export default function Home() {
  const [chats, setChats] = useState<Chat[]>([createNewChat()]);
  const [activeChatId, setActiveChatId] = useState<string>(chats[0].id);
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

  const handleSend = async (text: string) => {
    const trimmed = text.trim();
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

  return (
    <div className="flex h-screen w-full bg-neutral-950 text-neutral-100 overflow-hidden font-sans selection:bg-blue-500/30">
      <ChatSidebar
        chats={chats}
        activeChatId={activeChatId}
        onSelectChat={setActiveChatId}
        onNewChat={handleNewChat}
      />

      <main className="flex flex-1 flex-col h-full relative">
        <header className="flex h-14 items-center justify-between border-b border-neutral-800 bg-neutral-950/50 px-6 backdrop-blur-md z-10 shrink-0">
          <div>
            <h2 className="text-sm font-semibold text-neutral-200">
              {activeChat.title}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <div
              className={`w-2 h-2 rounded-full ${isLoading ? "bg-blue-500 animate-pulse" : "bg-emerald-500/50"}`}
            />
            <span className="text-xs text-neutral-500 font-medium">
              {isLoading ? status || "Processing" : "Ready"}
            </span>
          </div>
        </header>

        <ChatArea
          messages={activeChat.messages}
          isLoading={isLoading}
          status={status}
        />

        <div className="shrink-0 p-4 pt-0 bg-gradient-to-t from-neutral-950 via-neutral-950 to-transparent z-10">
          <ChatInput onSend={handleSend} isLoading={isLoading} />
        </div>
      </main>
    </div>
  );
}
