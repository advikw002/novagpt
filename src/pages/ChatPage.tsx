import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase, type Chat, type Message } from "../lib/supabase";
import { streamReply } from "../lib/ai";
import { renderMarkdown } from "../lib/markdown";
import { useAuth } from "../lib/auth";
import {
  Send, Plus, MessageSquare, Trash2, Loader2, Sparkles,
  RefreshCw, Search, Pencil, Check, X,
} from "lucide-react";

export default function ChatPage() {
  const { chatId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [chats, setChats] = useState<Chat[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingChats, setLoadingChats] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Record<string, string[]>>({});
  const [searchingMessages, setSearchingMessages] = useState(false);
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load chat list
  useEffect(() => {
    async function loadChats() {
      if (!user) return;
      setLoadingChats(true);
      const { data } = await supabase
        .from("chats")
        .select("id, user_id, title, created_at, updated_at")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });
      setChats((data as Chat[]) ?? []);
      setLoadingChats(false);
    }
    loadChats();
  }, [user]);

  // Load messages when chatId changes
  useEffect(() => {
    async function loadMessages() {
      if (!chatId) {
        setMessages([]);
        return;
      }
      setLoadingMessages(true);
      const { data } = await supabase
        .from("messages")
        .select("id, chat_id, role, content, created_at")
        .eq("chat_id", chatId)
        .order("created_at", { ascending: true });
      setMessages((data as Message[]) ?? []);
      setLoadingMessages(false);
    }
    loadMessages();
  }, [chatId]);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Search across chat titles AND message contents
  useEffect(() => {
    if (!searchQuery.trim() || !user) {
      setSearchResults({});
      setSearchingMessages(false);
      return;
    }
    setSearchingMessages(true);
    const q = searchQuery.toLowerCase();
    // search messages via ilike
    supabase
      .from("messages")
      .select("id, chat_id, content")
      .ilike("content", `%${searchQuery}%`)
      .then(({ data }) => {
        const results: Record<string, string[]> = {};
        for (const msg of (data ?? []) as Pick<Message, "id" | "chat_id" | "content">[]) {
          if (!results[msg.chat_id]) results[msg.chat_id] = [];
          // store a short snippet
          const idx = msg.content.toLowerCase().indexOf(q);
          const start = Math.max(0, idx - 30);
          const snippet = (start > 0 ? "…" : "") + msg.content.slice(start, idx + 60) + "…";
          results[msg.chat_id].push(snippet);
        }
        setSearchResults(results);
        setSearchingMessages(false);
      });
  }, [searchQuery, user]);

  const filteredChats = searchQuery
    ? chats.filter((c) => {
        const titleMatch = c.title.toLowerCase().includes(searchQuery.toLowerCase());
        const messageMatch = Boolean(searchResults[c.id]);
        return titleMatch || messageMatch;
      })
    : chats;

  async function handleSend() {
    if (!input.trim() || sending || !user) return;

    const text = input.trim();
    setInput("");
    setSending(true);

    let activeChatId = chatId;
    const historyForApi = [...messages];

    // Create a new chat if none selected
    if (!activeChatId) {
      const title = text.slice(0, 40) + (text.length > 40 ? "…" : "");
      const { data: newChat, error } = await supabase
        .from("chats")
        .insert({ user_id: user.id, title })
        .select("id, user_id, title, created_at, updated_at")
        .maybeSingle();
      if (error || !newChat) {
        setSending(false);
        return;
      }
      activeChatId = (newChat as Chat).id;
      setChats((prev) => [newChat as Chat, ...prev]);
      navigate(`/chat/${activeChatId}`);
    }

    // Save user message
    const { data: userMsg } = await supabase
      .from("messages")
      .insert({ chat_id: activeChatId, role: "user", content: text })
      .select("id, chat_id, role, content, created_at")
      .maybeSingle();

    if (userMsg) {
      setMessages((prev) => [...prev, userMsg as Message]);
    }

    // Stream assistant reply
    let assistantContent = "";
    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: tempId, chat_id: activeChatId!, role: "assistant", content: "", created_at: new Date().toISOString() },
    ]);

    await streamReply(
      historyForApi,
      text,
      (partial) => {
        assistantContent = partial;
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, content: partial } : m))
        );
      },
      async () => {
        const { data: savedMsg } = await supabase
          .from("messages")
          .insert({ chat_id: activeChatId, role: "assistant", content: assistantContent })
          .select("id, chat_id, role, content, created_at")
          .maybeSingle();
        if (savedMsg) {
          setMessages((prev) =>
            prev.map((m) => (m.id === tempId ? (savedMsg as Message) : m))
          );
        }
        setSending(false);
      },
      (err) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempId
              ? { ...m, content: `Sorry, something went wrong: ${err}` }
              : m
          )
        );
        setSending(false);
      }
    );
  }

  async function handleRegenerate() {
    if (!chatId || sending) return;
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return;

    // remove last assistant message
    const lastAssistantIdx = [...messages].reverse().findIndex((m) => m.role === "assistant");
    if (lastAssistantIdx !== -1) {
      const realIdx = messages.length - 1 - lastAssistantIdx;
      const lastAssistant = messages[realIdx];
      if (lastAssistant) {
        await supabase.from("messages").delete().eq("id", lastAssistant.id);
        setMessages((prev) => prev.filter((m) => m.id !== lastAssistant.id));
      }
    }

    setSending(true);
    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: tempId, chat_id: chatId, role: "assistant", content: "", created_at: new Date().toISOString() },
    ]);

    const historyForApi = messages.filter((m) => m.id !== tempId);

    let assistantContent = "";
    await streamReply(
      historyForApi,
      lastUser.content,
      (partial) => {
        assistantContent = partial;
        setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, content: partial } : m)));
      },
      async () => {
        const { data: savedMsg } = await supabase
          .from("messages")
          .insert({ chat_id: chatId, role: "assistant", content: assistantContent })
          .select("id, chat_id, role, content, created_at")
          .maybeSingle();
        if (savedMsg) {
          setMessages((prev) => prev.map((m) => (m.id === tempId ? (savedMsg as Message) : m)));
        }
        setSending(false);
      },
      (err) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempId ? { ...m, content: `Sorry, something went wrong: ${err}` } : m
          )
        );
        setSending(false);
      }
    );
  }

  function handleNewChat() {
    navigate("/chat");
    setMessages([]);
  }

  async function handleDeleteChat(id: string) {
    const { error } = await supabase.from("chats").delete().eq("id", id);
    if (error) return;
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (chatId === id) {
      navigate("/chat");
      setMessages([]);
    }
  }

  function startRename(chat: Chat) {
    setEditingChatId(chat.id);
    setEditTitle(chat.title);
  }

  async function saveRename(id: string) {
    const title = editTitle.trim();
    if (!title) {
      setEditingChatId(null);
      return;
    }
    const { error } = await supabase.from("chats").update({ title }).eq("id", id);
    if (!error) {
      setChats((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));
    }
    setEditingChatId(null);
  }

  function cancelRename() {
    setEditingChatId(null);
    setEditTitle("");
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <div className="flex h-full">
      {/* Chat list */}
      <div className="hidden w-72 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <div className="p-3">
          <button onClick={handleNewChat} className="btn-primary w-full">
            <Plus size={16} />
            New chat
          </button>
        </div>
        <div className="px-3 pb-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chats & messages"
              className="input pl-8 py-1.5 text-xs"
            />
            {searchingMessages && (
              <Loader2 size={12} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-slate-400" />
            )}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-3">
          {loadingChats ? (
            <div className="flex justify-center py-4">
              <Loader2 size={18} className="animate-spin text-slate-400" />
            </div>
          ) : filteredChats.length === 0 ? (
            <p className="px-2 py-4 text-center text-xs text-slate-400">
              {searchQuery ? "No chats found" : "No conversations yet"}
            </p>
          ) : (
            filteredChats.map((chat) => (
              <div
                key={chat.id}
                className={`group mb-0.5 rounded-lg px-2 py-2 text-sm transition-colors ${
                  chatId === chat.id
                    ? "bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                }`}
              >
                {editingChatId === chat.id ? (
                  <div className="flex items-center gap-1">
                    <input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveRename(chat.id);
                        if (e.key === "Escape") cancelRename();
                      }}
                      autoFocus
                      className="w-full rounded border border-brand-400 bg-white px-1.5 py-0.5 text-xs dark:bg-slate-800"
                    />
                    <button onClick={() => saveRename(chat.id)} className="text-green-600 hover:text-green-700" aria-label="Save">
                      <Check size={14} />
                    </button>
                    <button onClick={cancelRename} className="text-slate-400 hover:text-slate-600" aria-label="Cancel">
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => navigate(`/chat/${chat.id}`)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <MessageSquare size={15} className="shrink-0" />
                      <span className="truncate">{chat.title}</span>
                    </button>
                    <div className="flex shrink-0 items-center opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        onClick={() => startRename(chat)}
                        className="text-slate-400 hover:text-brand-600"
                        aria-label="Rename chat"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={() => handleDeleteChat(chat.id)}
                        className="ml-1 text-slate-400 hover:text-red-500"
                        aria-label="Delete chat"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                )}
                {searchQuery && searchResults[chat.id] && (
                  <p className="mt-1 ml-7 truncate text-xs text-slate-400">
                    {searchResults[chat.id][0]}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Chat area */}
      <div className="flex flex-1 flex-col">
        {!chatId && messages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-4">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-xl shadow-brand-600/30">
              <Sparkles size={32} />
            </div>
            <h2 className="mb-2 text-2xl font-bold">How can I help you today?</h2>
            <p className="mb-8 text-center text-sm text-slate-500">
              Ask me anything — I can help with questions, writing, ideas, and more.
            </p>
            <div className="grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                { title: "Explain a concept", text: "Explain how machine learning works in simple terms" },
                { title: "Write something", text: "Write a short professional email to schedule a meeting" },
                { title: "Brainstorm ideas", text: "Give me 5 ideas for a weekend project" },
                { title: "Get advice", text: "How can I improve my productivity while working from home?" },
              ].map((s) => (
                <button
                  key={s.title}
                  onClick={() => setInput(s.text)}
                  className="card p-4 text-left transition-colors hover:border-brand-300 dark:hover:border-brand-700"
                >
                  <p className="mb-1 text-sm font-semibold">{s.title}</p>
                  <p className="text-xs text-slate-500">{s.text}</p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto max-w-3xl px-4 py-6">
              {loadingMessages ? (
                <div className="flex justify-center py-8">
                  <Loader2 size={20} className="animate-spin text-slate-400" />
                </div>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="mb-6 flex gap-3">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        m.role === "user"
                          ? "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                          : "bg-brand-600 text-white"
                      }`}
                    >
                      {m.role === "user" ? <span className="text-sm font-semibold">U</span> : <Sparkles size={16} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="mb-1 text-xs font-medium text-slate-500">
                        {m.role === "user" ? "You" : "NovaGPT"}
                      </p>
                      {m.role === "assistant" && m.content ? (
                        <div
                          className="text-sm leading-relaxed [&_a]:text-brand-600 [&_h1]:mb-2 [&_h2]:mb-2 [&_h3]:mb-1 [&_li]:my-0.5 [&_ol]:my-2 [&_p]:my-1 [&_pre]:my-3 [&_ul]:my-2"
                          dangerouslySetInnerHTML={{ __html: renderMarkdown(m.content) }}
                        />
                      ) : (
                        <div className="whitespace-pre-wrap text-sm leading-relaxed">
                          {m.content}
                          {sending && m.id.startsWith("temp-") && (
                            <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-brand-500 align-middle" />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>
        )}

        {/* Input */}
        <div className="border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto max-w-3xl">
            {messages.length > 0 && !sending && messages[messages.length - 1]?.role === "assistant" && (
              <div className="mb-2 flex justify-center">
                <button onClick={handleRegenerate} className="btn-ghost text-xs">
                  <RefreshCw size={14} />
                  Regenerate response
                </button>
              </div>
            )}
            <div className="flex items-end gap-2 rounded-xl border border-slate-300 bg-white p-2 focus-within:border-brand-500 dark:border-slate-700 dark:bg-slate-800">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type your message…"
                rows={1}
                className="max-h-32 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm focus:outline-none"
                style={{ minHeight: "36px" }}
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || sending}
                className="btn-primary h-9 w-9 p-0"
                aria-label="Send"
              >
                {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              </button>
            </div>
            <p className="mt-2 text-center text-xs text-slate-400">
              NovaGPT can make mistakes. Check important info.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
