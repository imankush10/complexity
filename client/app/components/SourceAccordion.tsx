"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Search, BookOpen } from "lucide-react";
import { cn } from "../lib/utils";

interface SourceAccordionProps {
  title: string;
  children: React.ReactNode;
  type: "strategy" | "sources";
}

export default function SourceAccordion({
  title,
  children,
  type,
}: SourceAccordionProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/30 overflow-hidden text-sm">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center justify-between px-4 py-2.5 text-neutral-400 hover:bg-neutral-800/50 hover:text-neutral-200 transition-colors"
      >
        <div className="flex items-center gap-2">
            {type === "strategy" ? <Search size={14} /> : <BookOpen size={14} />}
          <span className="font-medium">{title}</span>
        </div>
        <ChevronDown
          size={14}
          className={cn("transition-transform duration-200", isOpen && "rotate-180")}
        />
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="px-4 py-3 border-t border-neutral-800/50 bg-neutral-900/20">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
