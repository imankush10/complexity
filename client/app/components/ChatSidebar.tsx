"use client";

import { MessageSquarePlus, MessageSquare } from "lucide-react";
import { Chat } from "../types";
import { cn } from "../lib/utils";
import { motion } from "framer-motion";

interface ChatSidebarProps {
  chats: Chat[];
  activeChatId: string;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
}

export default function ChatSidebar({
  chats,
  activeChatId,
  onSelectChat,
  onNewChat,
}: ChatSidebarProps) {
  return (
    <aside className="hidden w-72 flex-col border-r border-neutral-800 bg-neutral-950 flex-shrink-0 md:flex">
      <div className="p-4 border-b border-neutral-800/50">
        <div className="flex items-center justify-between mb-6">
            <span className="text-xs font-semibold tracking-wider text-neutral-500 uppercase">
              Complexity
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] bg-neutral-900 border border-neutral-800 text-neutral-400">
                BETA
            </span>
        </div>
        
        <button
          onClick={onNewChat}
          className="group flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-700 bg-neutral-800/50 py-2.5 text-sm font-medium text-neutral-200 transition-all hover:bg-neutral-800 hover:border-neutral-600 hover:shadow-md active:scale-95"
        >
          <MessageSquarePlus size={16} className="text-blue-400 group-hover:text-blue-300 transition-colors" />
          <span>New Research</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1 custom-scrollbar">
        <div className="px-2 pb-2 text-xs font-medium text-neutral-500">
            Recent
        </div>
        {chats.map((chat) => (
          <button
            key={chat.id}
            onClick={() => onSelectChat(chat.id)}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-all",
              chat.id === activeChatId
                ? "bg-neutral-900 text-neutral-100 shadow-sm ring-1 ring-neutral-800"
                : "text-neutral-400 hover:bg-neutral-900/50 hover:text-neutral-300"
            )}
          >
            <MessageSquare size={14} className={cn(
                "shrink-0",
                chat.id === activeChatId ? "text-blue-400" : "text-neutral-600"
            )} />
            <span className="truncate">{chat.title}</span>
          </button>
        ))}
      </div>
      
      <div className="p-4 border-t border-neutral-800 text-xs text-neutral-600 text-center">
        Powered by Deep Research
      </div>
    </aside>
  );
}
