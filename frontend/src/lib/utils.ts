import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatTimestamp(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return "Unknown";
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

export function createSnippet(content: string | null): string {
  if (!content) {
    return "No content saved yet. Start writing to see it here.";
  }

  const clean = content.replace(/\s+/g, " ").trim();
  if (clean.length <= 200) {
    return clean;
  }
  return `${clean.slice(0, 200)}…`;
}