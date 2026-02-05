"use client";

import { useEffect, useRef } from "react";
import { Message } from "../types";
import MessageBubble from "./MessageBubble";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

interface ChatAreaProps {
  messages: Message[];
  isLoading: boolean;
  status: string;
}

export default function ChatArea({ messages, isLoading, status }: ChatAreaProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, status]); // specific dependency on status to scroll when status updates

  const isEmpty = messages.length === 0;

  return (
    <div className="flex-1 overflow-y-auto custom-scrollbar relative" ref={scrollRef}>
      {isEmpty ? (
        <div className="absolute inset-0 flex items-center justify-center p-8">
            <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="max-w-md text-center space-y-6"
            >
                <div className="mx-auto w-16 h-16 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center shadow-2xl shadow-blue-900/20">
                    <Sparkles className="text-blue-400" size={32} />
                </div>
                <div className="space-y-2">
                    <h2 className="text-2xl font-semibold text-neutral-100 tracking-tight">
                        Deep Research Assistant
                    </h2>
                    <p className="text-neutral-400 text-sm leading-relaxed">
                        Ask complex questions requiring live data. I'll browse the web, analyze sources, and provide a cited answer.
                    </p>
                </div>
            </motion.div>
        </div>
      ) : (
        <div className="mx-auto max-w-3xl flex flex-col gap-2 py-6 min-h-full">
          {messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))}
          
          {isLoading && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="px-6 py-4"
            >
                  <div className="flex items-center gap-3 text-sm text-neutral-400 bg-neutral-900/30 rounded-full px-4 py-2 w-fit border border-neutral-800/50">
                    <div className="flex gap-1">
                        <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                        <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                        <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce"></span>
                    </div>
                    <span>{status || "Thinking..."}</span>
                  </div>
              </motion.div>
          )}
          <div className="h-4" /> {/* Spacer */}
        </div>
      )}
    </div>
  );
}
