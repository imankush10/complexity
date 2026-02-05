import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type SourceMap = Record<string, string>;

export function parseSourceMap(sources: string): SourceMap {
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

export function linkifyCitations(content: string, sourceMap: SourceMap): string {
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
