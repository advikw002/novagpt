// Lightweight markdown renderer — handles code blocks, inline code,
// bold, italic, headers, lists, and links without external dependencies.

type Block =
  | { type: "code"; lang: string; content: string }
  | { type: "text"; content: string };

function splitBlocks(md: string): Block[] {
  const blocks: Block[] = [];
  const regex = /```(\w+)?\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(md)) !== null) {
    if (match.index > lastIndex) {
      blocks.push({ type: "text", content: md.slice(lastIndex, match.index) });
    }
    blocks.push({ type: "code", lang: match[1] ?? "", content: match[2].trimEnd() });
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < md.length) {
    blocks.push({ type: "text", content: md.slice(lastIndex) });
  }
  return blocks;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function renderInline(text: string): string {
  let out = escapeHtml(text);
  // inline code
  out = out.replace(/`([^`]+)`/g, '<code class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.85em] text-brand-700 dark:bg-slate-800 dark:text-brand-300">$1</code>');
  // bold
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // italic
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  // links
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-brand-600 underline hover:text-brand-700 dark:text-brand-400">$1</a>'
  );
  return out;
}

function renderTextBlock(content: string): string {
  const lines = content.split("\n");
  let html = "";
  let inList = false;
  let listType: "ul" | "ol" = "ul";

  const closeList = () => {
    if (inList) {
      html += `</${listType}>`;
      inList = false;
    }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();

    if (!line.trim()) {
      closeList();
      continue;
    }

    // headers
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      closeList();
      const level = h[1].length;
      const sizes = ["text-lg", "text-base", "text-sm", "text-sm"];
      html += `<h${level} class="mt-3 mb-1 font-semibold ${sizes[level - 1]}">${renderInline(h[2])}</h${level}>`;
      continue;
    }

    // unordered list
    const ulMatch = line.match(/^[-*]\s+(.*)$/);
    if (ulMatch) {
      if (!inList || listType !== "ul") {
        closeList();
        html += '<ul class="ml-5 list-disc space-y-1 my-2">';
        inList = true;
        listType = "ul";
      }
      html += `<li>${renderInline(ulMatch[1])}</li>`;
      continue;
    }

    // ordered list
    const olMatch = line.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      if (!inList || listType !== "ol") {
        closeList();
        html += '<ol class="ml-5 list-decimal space-y-1 my-2">';
        inList = true;
        listType = "ol";
      }
      html += `<li>${renderInline(olMatch[1])}</li>`;
      continue;
    }

    closeList();
    html += `<p class="my-1">${renderInline(line)}</p>`;
  }
  closeList();
  return html;
}

export function renderMarkdown(md: string): string {
  const blocks = splitBlocks(md);
  let html = "";
  for (const block of blocks) {
    if (block.type === "code") {
      html += `<pre class="my-3 overflow-x-auto rounded-lg bg-slate-900 p-4 text-xs text-slate-100 dark:bg-black"><code>${escapeHtml(block.content)}</code></pre>`;
    } else {
      html += renderTextBlock(block.content);
    }
  }
  return html;
}
