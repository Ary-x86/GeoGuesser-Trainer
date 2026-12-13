import { useMemo } from "react";
import { marked } from "marked";

marked.setOptions({ gfm: true, breaks: false });

/** Renders our own committed markdown (guides). Content is first-party, not user input. */
export function Markdown({ source, className }: { source: string; className?: string }) {
  const html = useMemo(() => marked.parse(source, { async: false }) as string, [source]);
  return <div className={`prose-night ${className || ""}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
