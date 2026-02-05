"use client";

import { useState, useRef, useEffect } from "react";
import { ArrowUp } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "../lib/utils";

interface ChatInputProps {
  onSend: (message: string) => void;
  isLoading: boolean;
}

export default function ChatInput({ onSend, isLoading }: ChatInputProps) {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    if (!input.trim() || isLoading) return;
    onSend(input);
    setInput("");
    if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [input]);

  return (
    <div className="relative mx-auto max-w-3xl px-4 py-6">
      <div className="relative flex items-end gap-2 rounded-2xl border border-neutral-800 bg-neutral-900/50 p-2 shadow-sm transition-colors focus-within:border-neutral-700 focus-within:ring-1 focus-within:ring-neutral-700/50">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a deep research question..."
          rows={1}
          className="max-h-48 min-h-[44px] w-full resize-none bg-transparent px-4 py-3 text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none"
        />
        <motion.button
          onClick={handleSend}
          disabled={!input.trim() || isLoading}
          whileTap={{ scale: 0.95 }}
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all",
            input.trim() && !isLoading
              ? "bg-blue-600 text-white shadow-md hover:bg-blue-500"
              : "bg-neutral-800 text-neutral-500 cursor-not-allowed"
          )}
        >
          <ArrowUp size={18} />
        </motion.button>
      </div>
      <div className="mt-2 text-center text-xs text-neutral-500">
        AI-generated responses can still contain errors. Verify critical information.
      </div>
    </div>
  );
}
