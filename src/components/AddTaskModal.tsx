import { useState, type FormEvent } from "react";
import { tasksApi } from "../api/endpoints";
import type { Task, TaskPriority, Project } from "../types";
import { useLanguage } from "../context/LanguageContext";

interface Props {
  projects: Project[];
  onCreated: (task: Task) => void;
  onClose: () => void;
}

export default function AddTaskModal({ projects, onCreated, onClose }: Props) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    priority: "Medium" as TaskPriority,
    dueDate: "",
    projectId: "",
  });
  const set =
    (k: keyof typeof form) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const task = await tasksApi.create({
        title: form.title,
        description: form.description,
        priority: form.priority,
        dueDate: form.dueDate || undefined,
        projectId: form.projectId ? Number(form.projectId) : undefined,
      });
      onCreated(task);
      onClose();
    } catch {
      setError(t("addTask.error"));
    } finally {
      setLoading(false);
    }
  };

  const PRIORITIES: TaskPriority[] = ["Low", "Medium", "High"];
  const PRIORITY_COLORS: Record<string, string> = {
    High: "#ef4444",
    Medium: "#f59e0b",
    Low: "#10b981",
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(5,5,8,0.85)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 100,
        padding: "1rem",
        backdropFilter: "blur(4px)",
        animation: "fadeIn 0.2s ease",
      }}
      onClick={onClose}
    >
      <div
        className="fade-up"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-xl)",
          width: "100%",
          maxWidth: 480,
          overflow: "hidden",
          boxShadow:
            "0 0 0 1px rgba(99,102,241,0.15), 0 40px 80px rgba(0,0,0,0.6)",
        }}
      >
        {/* Top accent */}
        <div
          style={{
            height: 1,
            background:
              "linear-gradient(90deg, transparent, var(--accent), var(--cyan), transparent)",
          }}
        />

        {/* Header */}
        <div
          style={{
            padding: "1.25rem 1.5rem",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <div
              style={{
                fontSize: 14,
                fontFamily: "var(--font-mono)",
                color: "var(--accent)",
                letterSpacing: "0.15em",
                marginBottom: 2,
              }}
            >
              {t("addTask.sub")}
            </div>
            <h2
              style={{
                fontSize: 16,
                fontWeight: 600,
                color: "var(--text-primary)",
              }}
            >
              {t("addTask.title")}
            </h2>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "1px solid var(--border)",
              color: "var(--text-muted)",
              width: 32,
              height: 32,
              borderRadius: 8,
              cursor: "pointer",
              fontSize: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            ✕
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{
            padding: "1.5rem",
            display: "flex",
            flexDirection: "column",
            gap: "1.1rem",
          }}
        >
          {/* Title */}
          <div>
            <label style={labelStyle}>{t("addTask.missionTitle")}</label>
            <input
              style={inputStyle}
              placeholder={t("addTask.placeholder")}
              value={form.title}
              onChange={set("title")}
              required
              autoFocus
            />
          </div>

          {/* Description */}
          <div>
            <label style={labelStyle}>{t("addTask.briefing")}</label>
            <textarea
              style={{ ...inputStyle, minHeight: 72, resize: "vertical" }}
              placeholder={t("addTask.briefingPlaceholder")}
              value={form.description}
              onChange={set("description")}
            />
          </div>

          {/* Priority selector */}
          <div>
            <label style={labelStyle}>{t("addTask.threatLevel")}</label>
            <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
              {PRIORITIES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, priority: p }))}
                  style={{
                    flex: 1,
                    padding: "8px",
                    borderRadius: 8,
                    cursor: "pointer",
                    fontSize: 15,
                    fontWeight: 600,
                    letterSpacing: "0.08em",
                    fontFamily: "var(--font-mono)",
                    border: `1px solid ${form.priority === p ? PRIORITY_COLORS[p] : "var(--border)"}`,
                    background:
                      form.priority === p
                        ? `${PRIORITY_COLORS[p]}18`
                        : "var(--bg-deep)",
                    color:
                      form.priority === p
                        ? PRIORITY_COLORS[p]
                        : "var(--text-muted)",
                    transition: "all 0.15s",
                    boxShadow:
                      form.priority === p
                        ? `0 0 12px ${PRIORITY_COLORS[p]}30`
                        : "none",
                  }}
                >
                  {p.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}
          >
            <div>
              <label style={labelStyle}>{t("addTask.deadline")}</label>
              <input
                type="date"
                style={inputStyle}
                value={form.dueDate}
                onChange={set("dueDate")}
              />
            </div>
            {projects.length > 0 && (
              <div>
                <label style={labelStyle}>{t("addTask.project")}</label>
                <select
                  style={inputStyle}
                  value={form.projectId}
                  onChange={set("projectId")}
                >
                  <option value="">{t("addTask.none")}</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {error && (
            <div
              style={{
                padding: "10px 14px",
                background: "rgba(239,68,68,0.08)",
                border: "1px solid rgba(239,68,68,0.25)",
                borderRadius: 8,
                fontSize: 15,
                color: "#f87171",
                fontFamily: "var(--font-mono)",
              }}
            >
              ⚠ {error}
            </div>
          )}

          <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                flex: 1,
                padding: "11px",
                borderRadius: 10,
                border: "1px solid var(--border)",
                background: "transparent",
                color: "var(--text-secondary)",
                fontSize: 15,
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              {t("addTask.abort")}
            </button>
            <button
              type="submit"
              disabled={loading}
              style={{
                flex: 2,
                padding: "11px",
                borderRadius: 10,
                border: "1px solid var(--border-glow)",
                background: "var(--accent)",
                color: "#fff",
                fontSize: 15,
                fontWeight: 600,
                cursor: "pointer",
                letterSpacing: "0.06em",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                boxShadow: "0 0 20px var(--accent-glow)",
                transition: "opacity 0.2s",
              }}
            >
              {loading ? (
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  style={{ animation: "spin 0.8s linear infinite" }}
                >
                  <path d="M21 12a9 9 0 11-6.219-8.56" />
                </svg>
              ) : (
                "◈"
              )}{" "}
              {t("addTask.deploy")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 14,
  fontWeight: 600,
  letterSpacing: "0.12em",
  color: "var(--text-muted)",
  fontFamily: "var(--font-mono)",
  marginBottom: 6,
};
const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  background: "var(--bg-deep)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  color: "var(--text-primary)",
  fontSize: 15,
  fontFamily: "var(--font-ui)",
  boxSizing: "border-box",
  transition: "border-color 0.2s",
};