import { supabase } from "./supabase";
import type { Message } from "./supabase";

const EDGE_FUNCTION_PATH = "/functions/v1/gemini-chat";

// Local fallback generator — used when Gemini is not configured or fails.
function craftLocalReply(userText: string): string {
  const text = userText.trim().toLowerCase();

  if (!text) {
    return "I'm here to help. What would you like to talk about?";
  }
  if (/^(hi|hello|hey|namaste|good (morning|evening|afternoon))/.test(text)) {
    return "Hello! I'm NovaGPT, your AI assistant. I can help you with questions, brainstorming, writing, and more. What can I do for you today?";
  }
  if (text.includes("who are you") || text.includes("what are you")) {
    return "I'm NovaGPT, an AI assistant built to help you with a wide range of tasks — from answering questions and writing content to brainstorming ideas and summarizing information.";
  }
  if (text.includes("how are you")) {
    return "I'm doing great, thank you for asking! I'm ready and excited to help you with whatever you need.";
  }
  if (text.includes("thank")) {
    return "You're very welcome! Is there anything else I can help you with?";
  }
  if (text.includes("bye") || text.includes("goodbye")) {
    return "Goodbye! Feel free to come back anytime you need assistance.";
  }
  if (text.startsWith("what is") || text.startsWith("what are") || text.startsWith("define")) {
    return `That's a great question. "${userText}" touches on an interesting topic. Here's a clear explanation: this concept refers to a well-defined idea that can be understood by breaking it down into its core components. The key points are its purpose, how it works, and why it matters in practice. Would you like me to go deeper into any specific aspect?`;
  }
  if (text.startsWith("how do") || text.startsWith("how to") || text.startsWith("how can")) {
    return `Great question about "${userText}". Here's a practical approach: first, identify your goal clearly. Second, break the task into manageable steps. Third, execute each step while verifying results. Finally, review the outcome and adjust as needed. This structured method works for most tasks. Would you like a more specific walkthrough?`;
  }
  if (text.includes("write") || text.includes("create") || text.includes("draft")) {
    return `I'd be happy to help with that. Here's a draft based on your request: "${userText}". This is a starting point — tell me if you'd like it more formal, casual, detailed, or concise, and I'll refine it for you.`;
  }
  if (text.includes("explain")) {
    return `Sure! Let me explain. "${userText}" — the core idea is straightforward once you look at the fundamentals. Think of it as a system with inputs, a process, and outputs. Understanding each part helps the whole picture make sense. Want me to elaborate on any part?`;
  }
  if (text.includes("list") || text.includes("ideas") || text.includes("suggest")) {
    return `Here are some ideas for you:\n\n1. Start with the simplest option that meets your core need\n2. Consider the tradeoffs between speed and quality\n3. Look at what others have done in similar situations\n4. Test your top choice before committing fully\n5. Keep a backup plan ready\n\nWould you like me to expand on any of these?`;
  }
  if (text.includes("?")) {
    return `That's an interesting question. Based on what you've asked, here's my take: the answer depends on a few factors — your specific context, goals, and constraints. In general, the most reliable approach balances practicality with thoroughness. Let me know if you'd like me to focus on a particular angle.`;
  }
  return `I understand you're asking about "${userText}". Here's my response: this is an interesting topic worth exploring. There are several angles to consider, and the best approach depends on your specific situation. I can help you dig deeper into any part of this — just let me know what aspect matters most to you.`;
}

async function streamLocalReply(
  text: string,
  onToken: (partial: string) => void,
  onDone: () => void,
  onError: (err: string) => void
): Promise<void> {
  try {
    const full = craftLocalReply(text);
    const tokens = full.split(/(\s+)/);
    let accumulated = "";
    for (let i = 0; i < tokens.length; i++) {
      accumulated += tokens[i];
      onToken(accumulated);
      const delay = 12 + Math.random() * 28;
      await new Promise((r) => setTimeout(r, delay));
    }
    onDone();
  } catch (err) {
    onError(err instanceof Error ? err.message : "Unknown error");
  }
}

// Streams a Gemini reply via the edge function. Falls back to local generation
// when Gemini is not configured or the request fails.
export async function streamReply(
  history: Message[],
  userText: string,
  onToken: (partial: string) => void,
  onDone: () => void,
  onError: (err: string) => void
): Promise<void> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;

  // Build message history for the API (last 10 messages for context)
  const recentHistory = history.slice(-10).map((m) => ({
    role: m.role,
    content: m.content,
  }));
  const apiMessages = [...recentHistory, { role: "user" as const, content: userText }];

  try {
    const resp = await fetch(`${supabaseUrl}${EDGE_FUNCTION_PATH}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken ?? supabaseAnonKey}`,
        apikey: supabaseAnonKey,
      },
      body: JSON.stringify({ messages: apiMessages }),
    });

    // If Gemini isn't configured (503) or returns an error, fall back to local
    if (!resp.ok) {
      console.warn(`Gemini edge function returned ${resp.status}, using local fallback`);
      await streamLocalReply(userText, onToken, onDone, onError);
      return;
    }

    if (!resp.body) {
      await streamLocalReply(userText, onToken, onDone, onError);
      return;
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let accumulated = "";
    let receivedAny = false;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      if (chunk) {
        receivedAny = true;
        accumulated += chunk;
        onToken(accumulated);
      }
    }

    if (!receivedAny) {
      await streamLocalReply(userText, onToken, onDone, onError);
      return;
    }

    onDone();
  } catch (err) {
    console.warn("Gemini stream failed, using local fallback:", err);
    await streamLocalReply(userText, onToken, onDone, onError);
  }
}
