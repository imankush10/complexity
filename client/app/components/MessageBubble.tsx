"use client";

import { Message } from "../types";
import { cn, linkifyCitations, parseSourceMap } from "../lib/utils";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { motion } from "framer-motion";
import { Bot, User } from "lucide-react";
import SourceAccordion from "./SourceAccordion";

interface MessageBubbleProps {
  message: Message;
}

export default function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const sourceMap = parseSourceMap(message.sources ?? "");
  const content = linkifyCitations(message.content, sourceMap);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={cn(
        "flex w-full gap-4 p-6",
        isUser ? "bg-neutral-900/40" : "bg-transparent"
      )}
    >
      <div className="flex-shrink-0">
        <div
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-full border",
            isUser
              ? "border-neutral-700 bg-neutral-800 text-neutral-200"
              : "border-blue-900/30 bg-blue-950/20 text-blue-400"
          )}
        >
          {isUser ? <User size={16} /> : <Bot size={16} />}
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-hidden">
        <div className="markdown prose prose-invert max-w-none text-neutral-200 prose-p:leading-relaxed prose-pre:bg-neutral-900 prose-pre:border prose-pre:border-neutral-800">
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
                    target="_blank"
                    rel="noreferrer"
                    className={cn(
                      "transition-colors",
                      isCitation
                        ? "inline-flex items-center justify-center rounded-full border border-neutral-700 bg-neutral-800 px-1.5 py-0.5 text-[0.7rem] font-medium text-blue-400 no-underline hover:border-blue-800 hover:bg-blue-900/30"
                        : "text-blue-400 underline decoration-blue-400/30 underline-offset-4 hover:decoration-blue-400"
                    )}
                  >
                    {children}
                  </a>
                );
              },
            }}
          >
            {content}
          </ReactMarkdown>
        </div>

        {!isUser && (
          <div className="space-y-2">
            {message.queries && message.queries.length > 0 && (
              <SourceAccordion title="Search Strategy" type="strategy">
                <ul className="list-disc space-y-1 pl-4 text-sm text-neutral-400">
                  {message.queries.map((query, i) => (
                    <li key={i}>{query}</li>
                  ))}
                </ul>
              </SourceAccordion>
            )}

            {message.sources && message.sources.length > 0 && (
              <SourceAccordion title="Sources" type="sources">
                <pre className="whitespace-pre-wrap text-xs text-neutral-400 leading-relaxed">
                  {message.sources}
                </pre>
              </SourceAccordion>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
