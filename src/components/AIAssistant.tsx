import { useState, useRef, useEffect } from "react";
import type { Task, Project } from "../types";
import api from "../api/axios";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface AIAssistantProps {
  tasks: Task[];
  projects: Project[];
  isOpen: boolean;
  onClose: () => void;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildSystemPrompt(tasks: Task[], projects: Project[]): string {
  const now = new Date();

  const overdue = tasks.filter(
    (t) => t.dueDate && new Date(t.dueDate) < now && t.status !== "Done",
  );
  const done = tasks.filter((t) => t.status === "Done");
  const inProgress = tasks.filter((t) => t.status === "InProgress");
  const todo = tasks.filter((t) => t.status === "Todo");

  const projectStats = projects.map((p) => {
    const projectTasks = tasks.filter((t) => t.projectId === p.id);
    const projectDone = projectTasks.filter((t) => t.status === "Done");
    const pct =
      projectTasks.length > 0
        ? Math.round((projectDone.length / projectTasks.length) * 100)
        : 0;
    return `  - ${p.name}: ${projectDone.length}/${projectTasks.length} tasks done (${pct}%)`;
  });

  return `أنت مساعد ذكي متخصص لنظام إدارة المشاريع NEXUS. مهمتك تحليل بيانات المشاريع والمهام وتقديم إجابات احترافية ومفيدة باللغة العربية.

## البيانات الحالية (محدّثة الآن):

### ملخص المهام:
- إجمالي المهام: ${tasks.length}
- مكتملة: ${done.length}
- قيد التنفيذ: ${inProgress.length}
- لم تبدأ: ${todo.length}
- متأخرة: ${overdue.length}
- نسبة الإنجاز الكلية: ${tasks.length > 0 ? Math.round((done.length / tasks.length) * 100) : 0}%

### المشاريع (${projects.length}):
${projectStats.join("\n")}

### المهام المتأخرة:
${
  overdue.length > 0
    ? overdue
        .map(
          (t) =>
            `  - "${t.title}" (أولوية: ${t.priority}, تاريخ التسليم: ${t.dueDate})`,
        )
        .join("\n")
    : "  لا توجد مهام متأخرة"
}

### المهام عالية الأولوية:
${
  tasks
    .filter((t) => t.priority === "High" && t.status !== "Done")
    .map((t) => `  - "${t.title}" (${t.status})`)
    .join("\n") || "  لا توجد"
}

## تعليمات الإجابة:
- أجب باللغة العربية دائماً
- كن موجزاً ومباشراً، استخدم الأرقام والنسب من البيانات
- إذا طُلب منك اقتراحات، كن عملياً وقابلاً للتنفيذ
- لا تختلق بيانات غير موجودة في البيانات أعلاه
- يمكنك استخدام الرموز التعبيرية لتوضيح المعلومات`;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 4,
        padding: "10px 0",
      }}
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          style={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            background: "var(--accent)",
            display: "inline-block",
            animation: `nexus-bounce 1.2s ${i * 0.2}s ease-in-out infinite`,
          }}
        />
      ))}
    </div>
  );
}

function MessageBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === "user";
  return (
    <div
      style={{
        display: "flex",
        gap: 10,
        flexDirection: isUser ? "row-reverse" : "row",
        animation: "nexus-fadeup 0.25s ease",
      }}
    >
      {/* avatar */}
      <div
        style={{
          width: 30,
          height: 30,
          borderRadius: 8,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 15,
          fontWeight: 700,
          fontFamily: "var(--font-mono)",
          background: isUser
            ? "var(--bg-elevated)"
            : "linear-gradient(135deg, #6366f1, #8b5cf6)",
          color: isUser ? "var(--text-muted)" : "#fff",
          border: isUser ? "1px solid var(--border)" : "none",
        }}
      >
        {isUser ? "YOU" : "AI"}
      </div>

      {/* bubble */}
      <div
        style={{
          maxWidth: "76%",
          padding: "10px 14px",
          borderRadius: isUser ? "12px 4px 12px 12px" : "4px 12px 12px 12px",
          fontSize: 15,
          lineHeight: 1.7,
          background: isUser ? "var(--bg-elevated)" : "var(--bg-surface)",
          border: `1px solid var(--border)`,
          color: "var(--text-primary)",
          fontFamily: "var(--font-mono)",
          letterSpacing: "0.02em",
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
        }}
      >
        {msg.content}
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

const SUGGESTIONS = [
  "ما المهام المتأخرة؟",
  "تقرير إنجاز المشاريع",
  "اقترح أولويات الأسبوع",
  "ما المهام عالية الأولوية؟",
  "ملخص الوضع الحالي",
];

export default function AIAssistant({
  tasks,
  projects,
  isOpen,
  onClose,
}: AIAssistantProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "مرحباً! أنا مساعد NEXUS الذكي 🤖\n\nيمكنني تحليل مشاريعك، متابعة المهام المتأخرة، وتقديم تقارير فورية. كيف يمكنني مساعدتك اليوم؟",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen]);

  const send = async (text: string) => {
    const userText = text.trim();
    if (!userText || loading) return;
    setInput("");

    const userMsg: Message = {
      role: "user",
      content: userText,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    const history = [...messages, userMsg].map((m) => ({
      role: m.role,
      content: m.content,
    }));

    try {
      const res = await api.post("/ai/chat", {
        system: buildSystemPrompt(tasks, projects),
        messages: history,
      });
      const reply =
        (res.data.content as { type: string; text?: string }[])
          ?.filter((b) => b.type === "text")
          .map((b) => b.text || "")
          .join("") || "عذراً، لم أتمكن من الإجابة.";

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: reply, timestamp: new Date() },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "تعذّر الاتصال. تأكد من الاتصال بالإنترنت وحاول مجدداً.",
          timestamp: new Date(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* keyframes */}
      <style>{`
        @keyframes nexus-fadeup { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes nexus-bounce { 0%,80%,100%{transform:translateY(0)} 40%{transform:translateY(-5px)} }
        @keyframes nexus-slidein { from{opacity:0;transform:translateX(24px)} to{opacity:1;transform:translateX(0)} }
        .nexus-sug:hover { border-color: var(--accent) !important; color: var(--accent) !important; }
        .nexus-msg-scroll::-webkit-scrollbar { width: 4px; }
        .nexus-msg-scroll::-webkit-scrollbar-track { background: transparent; }
        .nexus-msg-scroll::-webkit-scrollbar-thumb { background: var(--border); border-radius: 99px; }
      `}</style>

      {/* backdrop */}
      <div
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0,0,0,0.4)",
          backdropFilter: "blur(4px)",
          zIndex: 200,
        }}
      />

      {/* panel */}
      <div
        style={{
          position: "fixed",
          right: 24,
          bottom: 24,
          top: 80,
          width: 380,
          zIndex: 201,
          display: "flex",
          flexDirection: "column",
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: 18,
          overflow: "hidden",
          boxShadow:
            "0 32px 80px rgba(0,0,0,0.5), 0 0 0 1px var(--border-glow)",
          animation: "nexus-slidein 0.25s ease",
        }}
      >
        {/* ── header ── */}
        <div
          style={{
            padding: "14px 18px",
            background: "var(--bg-void)",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 16,
              }}
            >
              ⬡
            </div>
            <div>
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  color: "var(--text-primary)",
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.08em",
                }}
              >
                NEXUS AI
              </div>
              <div
                style={{
                  fontSize: 14,
                  color: "#6366f1",
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.12em",
                }}
              >
                // PROJECT INTELLIGENCE
              </div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                fontSize: 14,
                color: "#10b981",
                fontFamily: "var(--font-mono)",
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: "#10b981",
                  boxShadow: "0 0 6px #10b981",
                  display: "inline-block",
                }}
              />
              ONLINE
            </div>
            <button
              onClick={onClose}
              style={{
                background: "none",
                border: "1px solid var(--border)",
                borderRadius: 8,
                color: "var(--text-muted)",
                width: 28,
                height: 28,
                cursor: "pointer",
                fontSize: 16,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                lineHeight: 1,
              }}
            >
              ×
            </button>
          </div>
        </div>

        {/* ── stats bar ── */}
        <div
          style={{
            display: "flex",
            gap: 0,
            borderBottom: "1px solid var(--border)",
            flexShrink: 0,
          }}
        >
          {[
            { label: "PROJECTS", value: projects.length, color: "#6366f1" },
            { label: "TASKS", value: tasks.length, color: "var(--cyan)" },
            {
              label: "DONE",
              value: `${tasks.length > 0 ? Math.round((tasks.filter((t) => t.status === "Done").length / tasks.length) * 100) : 0}%`,
              color: "#10b981",
            },
            {
              label: "OVERDUE",
              value: tasks.filter(
                (t) =>
                  t.dueDate &&
                  new Date(t.dueDate) < new Date() &&
                  t.status !== "Done",
              ).length,
              color: "#ef4444",
            },
          ].map((s, i, arr) => (
            <div
              key={s.label}
              style={{
                flex: 1,
                padding: "8px 0",
                textAlign: "center",
                borderRight:
                  i < arr.length - 1 ? "1px solid var(--border)" : "none",
              }}
            >
              <div
                style={{
                  fontSize: 16,
                  fontWeight: 800,
                  color: s.color,
                  fontFamily: "var(--font-mono)",
                }}
              >
                {s.value}
              </div>
              <div
                style={{
                  fontSize: 13,
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.1em",
                }}
              >
                {s.label}
              </div>
            </div>
          ))}
        </div>

        {/* ── messages ── */}
        <div
          className="nexus-msg-scroll"
          style={{
            flex: 1,
            overflowY: "auto",
            padding: 16,
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          {messages.map((msg, i) => (
            <MessageBubble key={i} msg={msg} />
          ))}
          {loading && (
            <div style={{ display: "flex", gap: 10 }}>
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 15,
                  color: "#fff",
                  fontWeight: 700,
                  fontFamily: "var(--font-mono)",
                  flexShrink: 0,
                }}
              >
                AI
              </div>
              <div
                style={{
                  padding: "10px 14px",
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "4px 12px 12px 12px",
                }}
              >
                <TypingIndicator />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* ── suggestions ── */}
        {messages.length <= 1 && (
          <div
            style={{
              padding: "8px 16px",
              display: "flex",
              gap: 6,
              flexWrap: "wrap",
              borderTop: "1px solid var(--border)",
              flexShrink: 0,
            }}
          >
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                className="nexus-sug"
                onClick={() => send(s)}
                style={{
                  background: "var(--bg-void)",
                  border: "1px solid var(--border)",
                  borderRadius: 6,
                  color: "var(--text-muted)",
                  fontSize: 14,
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.06em",
                  padding: "5px 10px",
                  cursor: "pointer",
                  transition: "all 0.15s",
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* ── input ── */}
        <div
          style={{
            padding: "12px 14px",
            borderTop: "1px solid var(--border)",
            display: "flex",
            gap: 8,
            alignItems: "flex-end",
            background: "var(--bg-void)",
            flexShrink: 0,
          }}
        >
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder="اسأل عن مشاريعك... (Enter للإرسال)"
            rows={1}
            style={{
              flex: 1,
              background: "var(--bg-surface)",
              border: "1px solid var(--border)",
              borderRadius: 10,
              padding: "9px 13px",
              color: "var(--text-primary)",
              fontSize: 15,
              fontFamily: "var(--font-mono)",
              letterSpacing: "0.02em",
              resize: "none",
              outline: "none",
              lineHeight: 1.5,
              maxHeight: 100,
              transition: "border-color 0.2s",
              direction: "rtl",
            }}
            onFocus={(e) => (e.currentTarget.style.borderColor = "#6366f1")}
            onBlur={(e) =>
              (e.currentTarget.style.borderColor = "var(--border)")
            }
            onInput={(e) => {
              const el = e.currentTarget;
              el.style.height = "auto";
              el.style.height = Math.min(el.scrollHeight, 100) + "px";
            }}
          />
          <button
            onClick={() => send(input)}
            disabled={loading || !input.trim()}
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              border: "1px solid gray",
              background:
                loading || !input.trim()
                  ? "var(--bg-elevated)"
                  : "linear-gradient(135deg, #6366f1, #8b5cf6)",
              cursor: loading || !input.trim() ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              transition: "all 0.2s",
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill={loading || !input.trim() ? "gray" : "white"}
            >
              <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
            </svg>
          </button>
        </div>
      </div>
    </>
  );
}
