import { useEffect, useState, useRef } from "react";

import { projectsApi, tasksApi } from "../api/endpoints";

import { useLanguage } from "../context/LanguageContext";
import NavBar from "../components/NavBar";
import type { Project, CreateProjectRequest } from "../types";

/* ─── tiny modal for create / edit ─────────────────────────── */
interface ProjectModalProps {
  initial?: Project | null;
  onClose: () => void;
  onSave: (data: CreateProjectRequest) => Promise<void>;
}
function ProjectModal({ initial, onClose, onSave }: ProjectModalProps) {
  const { t } = useLanguage();
  const [name, setName] = useState(initial?.name ?? "");
  const [desc, setDesc] = useState(initial?.description ?? "");
  const [saving, setSaving] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const handleSubmit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({ name: name.trim(), description: desc.trim() });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    background: "var(--bg-void)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    padding: "10px 14px",
    color: "var(--text-primary)",
    fontSize: 15,
    fontFamily: "var(--font-ui)",
    outline: "none",
    transition: "border-color 0.2s",
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(5,5,8,0.75)",
        backdropFilter: "blur(8px)",
        zIndex: 100,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="fade-up"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: 16,
          padding: 28,
          width: "100%",
          maxWidth: 440,
          boxShadow:
            "0 24px 60px rgba(0,0,0,0.5), 0 0 0 1px var(--border-glow)",
        }}
      >
        {/* header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 24,
          }}
        >
          <div>
            <div
              style={{
                fontSize: 15,
                fontFamily: "var(--font-mono)",
                color: "var(--accent)",
                letterSpacing: "0.15em",
                marginBottom: 4,
              }}
            >
              {initial ? t('projects.modal.edit.sub') : t('projects.modal.new.sub')}
            </div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 700,
                color: "var(--text-primary)",
              }}
            >
              {initial ? t('projects.modal.edit.title') : t('projects.modal.new.title')}
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "1px solid var(--border)",
              borderRadius: 8,
              color: "var(--text-muted)",
              width: 32,
              height: 32,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 16,
            }}
          >
            ×
          </button>
        </div>

        {/* fields */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label
              style={{
                display: "block",
                fontSize: 15,
                fontFamily: "var(--font-mono)",
                color: "var(--text-muted)",
                letterSpacing: "0.1em",
                marginBottom: 6,
              }}
            >
              {t('projects.modal.name')}
            </label>
            <input
              ref={nameRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              placeholder={t('projects.modal.name.placeholder')}
              style={inputStyle}
              onFocus={(e) =>
                (e.currentTarget.style.borderColor = "var(--accent)")
              }
              onBlur={(e) =>
                (e.currentTarget.style.borderColor = "var(--border)")
              }
            />
          </div>
          <div>
            <label
              style={{
                display: "block",
                fontSize: 15,
                fontFamily: "var(--font-mono)",
                color: "var(--text-muted)",
                letterSpacing: "0.1em",
                marginBottom: 6,
              }}
            >
              {t('projects.modal.desc')}
            </label>
            <textarea
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder={t('projects.modal.desc.placeholder')}
              rows={3}
              style={{
                ...inputStyle,
                resize: "vertical",
                minHeight: 80,
              }}
              onFocus={(e) =>
                (e.currentTarget.style.borderColor = "var(--accent)")
              }
              onBlur={(e) =>
                (e.currentTarget.style.borderColor = "var(--border)")
              }
            />
          </div>
        </div>

        {/* actions */}
        <div
          style={{
            display: "flex",
            gap: 10,
            marginTop: 24,
            justifyContent: "flex-end",
          }}
        >
          <button
            onClick={onClose}
            style={{
              padding: "9px 18px",
              borderRadius: 8,
              border: "1px solid var(--border)",
              background: "transparent",
              color: "var(--text-secondary)",
              fontSize: 15,
              fontFamily: "var(--font-mono)",
              cursor: "pointer",
              letterSpacing: "0.06em",
            }}
          >
            {t('projects.modal.cancel')}
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving || !name.trim()}
            style={{
              padding: "9px 22px",
              borderRadius: 8,
              border: "1px solid var(--border-glow)",
              background: "var(--accent)",
              color: "#fff",
              fontSize: 15,
              fontFamily: "var(--font-mono)",
              fontWeight: 600,
              cursor: "pointer",
              letterSpacing: "0.06em",
              opacity: saving || !name.trim() ? 0.5 : 1,
            }}
          >
            {saving ? t('projects.modal.saving') : initial ? t('projects.modal.update') : t('projects.modal.save')}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── project card ──────────────────────────────────────────── */
interface ProjectCardProps {
  project: Project;
  tasksDone: number;
  onEdit: () => void;
  onDelete: () => void;
}
function ProjectCard({
  project,
  tasksDone,
  onEdit,
  onDelete,
}: ProjectCardProps) {
  const { t } = useLanguage();
  const pct =
    project.taskCount > 0
      ? Math.round((tasksDone / project.taskCount) * 100)
      : 0;

  const created = new Date(project.createdAt).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div
      className="fade-up"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: 14,
        padding: 20,
        display: "flex",
        flexDirection: "column",
        gap: 14,
        transition: "border-color 0.2s, box-shadow 0.2s",
        cursor: "default",
        position: "relative",
        overflow: "hidden",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor =
          "var(--border-glow)";
        (e.currentTarget as HTMLDivElement).style.boxShadow =
          "0 0 20px var(--accent-glow)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = "var(--border)";
        (e.currentTarget as HTMLDivElement).style.boxShadow = "none";
      }}
    >
      {/* accent stripe */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: 3,
          height: "100%",
          background: "var(--accent)",
          borderRadius: "14px 0 0 14px",
          opacity: 0.7,
        }}
      />

      {/* top row */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          paddingLeft: 8,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: 15,
              fontFamily: "var(--font-mono)",
              color: "var(--text-muted)",
              letterSpacing: "0.1em",
              marginBottom: 4,
            }}
          >
            {`// PROJECT_${String(project.id).padStart(3, "0")}`}
          </div>
          <div
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: "var(--text-primary)",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {project.name}
          </div>
        </div>

        {/* actions */}
        <div style={{ display: "flex", gap: 6, flexShrink: 0, marginLeft: 10 }}>
          <button
            onClick={onEdit}
            title="Edit"
            style={{
              background: "var(--bg-elevated)",
              border: "1px solid var(--border)",
              borderRadius: 7,
              color: "var(--text-muted)",
              width: 28,
              height: 28,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
          <button
            onClick={onDelete}
            title="Delete"
            style={{
              background: "var(--bg-elevated)",
              border: "1px solid var(--border)",
              borderRadius: 7,
              color: "var(--red)",
              width: 28,
              height: 28,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14H6L5 6" />
              <path d="M10 11v6M14 11v6" />
              <path d="M9 6V4h6v2" />
            </svg>
          </button>
        </div>
      </div>

      {/* description */}
      {project.description && (
        <p
          style={{
            fontSize: 15,
            color: "var(--text-muted)",
            lineHeight: 1.6,
            paddingLeft: 8,
            margin: 0,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {project.description}
        </p>
      )}

      {/* progress */}
      <div style={{ paddingLeft: 8 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 6,
          }}
        >
          <span
            style={{
              fontSize: 14,
              fontFamily: "var(--font-mono)",
              color: "var(--text-muted)",
              letterSpacing: "0.1em",
            }}
          >
            {t('projects.card.progress')}
          </span>
          <span
            style={{
              fontSize: 14,
              fontFamily: "var(--font-mono)",
              color: pct === 100 ? "var(--green)" : "var(--accent)",
            }}
          >
            {pct}%
          </span>
        </div>
        <div
          style={{
            height: 3,
            background: "var(--bg-elevated)",
            borderRadius: 99,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${pct}%`,
              background:
                pct === 100
                  ? "var(--green)"
                  : "linear-gradient(90deg, var(--accent), var(--cyan))",
              borderRadius: 99,
              transition: "width 0.6s ease",
              boxShadow:
                pct === 100
                  ? "0 0 8px var(--green)"
                  : "0 0 8px var(--accent-glow)",
            }}
          />
        </div>
      </div>

      {/* footer stats */}
      <div
        style={{
          display: "flex",
          gap: 16,
          paddingLeft: 8,
          paddingTop: 6,
          borderTop: "1px solid var(--border)",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: "var(--text-primary)",
              fontFamily: "var(--font-mono)",
            }}
          >
            {project.taskCount}
          </div>
          <div
            style={{
              fontSize: 13,
              color: "var(--text-muted)",
              letterSpacing: "0.1em",
              fontFamily: "var(--font-mono)",
            }}
          >
            {t('projects.card.total')}
          </div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: "var(--green)",
              fontFamily: "var(--font-mono)",
            }}
          >
            {tasksDone}
          </div>
          <div
            style={{
              fontSize: 13,
              color: "var(--text-muted)",
              letterSpacing: "0.1em",
              fontFamily: "var(--font-mono)",
            }}
          >
            {t('projects.card.done')}
          </div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: "var(--cyan)",
              fontFamily: "var(--font-mono)",
            }}
          >
            {project.taskCount - tasksDone}
          </div>
          <div
            style={{
              fontSize: 13,
              color: "var(--text-muted)",
              letterSpacing: "0.1em",
              fontFamily: "var(--font-mono)",
            }}
          >
            {t('projects.card.open')}
          </div>
        </div>
        <div style={{ marginLeft: "auto", textAlign: "right" }}>
          <div
            style={{
              fontSize: 13,
              color: "var(--text-muted)",
              fontFamily: "var(--font-mono)",
              letterSpacing: "0.06em",
            }}
          >
            {t('projects.card.created')}
          </div>
          <div
            style={{
              fontSize: 14,
              color: "var(--text-secondary)",
              fontFamily: "var(--font-mono)",
            }}
          >
            {created}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── empty state ───────────────────────────────────────────── */
function EmptyState({ onNew }: { onNew: () => void }) {
  const { t } = useLanguage();
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
        padding: "80px 24px",
        textAlign: "center",
      }}
    >
      <div
        style={{
          width: 64,
          height: 64,
          borderRadius: 16,
          background: "var(--accent-dim)",
          border: "1px solid var(--border-glow)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 4,
        }}
      >
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
        >
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
          <line x1="12" y1="12" x2="12" y2="16" />
          <line x1="10" y1="14" x2="14" y2="14" />
        </svg>
      </div>
      <div>
        <div
          style={{
            fontSize: 16,
            fontWeight: 700,
            color: "var(--text-primary)",
            marginBottom: 6,
          }}
        >
          {t('projects.empty.title')}
        </div>
        <div
          style={{
            fontSize: 15,
            color: "var(--text-muted)",
            fontFamily: "var(--font-mono)",
            letterSpacing: "0.05em",
          }}
        >
          {t('projects.empty.sub')}
        </div>
      </div>
      <button
        onClick={onNew}
        style={{
          marginTop: 8,
          padding: "10px 24px",
          borderRadius: 10,
          border: "1px solid var(--border-glow)",
          background: "var(--accent)",
          color: "#fff",
          fontSize: 15,
          fontFamily: "var(--font-mono)",
          fontWeight: 600,
          cursor: "pointer",
          letterSpacing: "0.08em",
        }}
      >
        {t('projects.newProject')}
      </button>
    </div>
  );
}

/* ─── main page ─────────────────────────────────────────────── */
export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [doneCounts, setDoneCounts] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [search, setSearch] = useState("");
  const { t } = useLanguage();

  /* load data */
  useEffect(() => {
    const load = async () => {
      const [projs, tasks] = await Promise.all([
        projectsApi.getAll(),
        tasksApi.getAll(),
      ]);
      setProjects(projs);
      const counts: Record<number, number> = {};
      tasks.forEach((t) => {
        if (t.projectId && t.status === "Done") {
          counts[t.projectId] = (counts[t.projectId] ?? 0) + 1;
        }
      });
      setDoneCounts(counts);
      setLoading(false);
    };
    load();
  }, []);

  const filtered = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.description.toLowerCase().includes(search.toLowerCase()),
  );

  const handleCreate = async (data: CreateProjectRequest) => {
    const created = await projectsApi.create(data);
    setProjects((prev) => [created, ...prev]);
  };

  const handleEdit = async (data: CreateProjectRequest) => {
    if (!editing) return;
    // projectsApi.update not yet in endpoints — call via raw api
    const { default: api } = await import("../api/axios");
    const res = await api.put(`/projects/${editing.id}`, data);
    const updated: Project = res.data;
    setProjects((prev) => prev.map((p) => (p.id === editing.id ? updated : p)));
  };

  const handleDelete = async (id: number) => {
    if (!confirm(t('projects.deleteConfirm')))
      return;
    setProjects((prev) => prev.filter((p) => p.id !== id));
    try {
      await projectsApi.delete(id);
    } catch {
      const fresh = await projectsApi.getAll();
      setProjects(fresh);
    }
  };

  const totalTasks = projects.reduce((s, p) => s + p.taskCount, 0);
  const totalDone = Object.values(doneCounts).reduce((s, v) => s + v, 0);

  /* loading state */
  if (loading)
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          gap: 16,
          background: "var(--bg-void)",
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            border: "2px solid var(--border)",
            borderTop: "2px solid var(--accent)",
            borderRadius: "50%",
            animation: "spin 0.8s linear infinite",
          }}
        />
        <div
          style={{
            fontSize: 15,
            color: "var(--text-muted)",
            fontFamily: "var(--font-mono)",
            letterSpacing: "0.15em",
          }}
        >
          {t('projects.loading')}
        </div>
      </div>
    );

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--bg-void)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* grid bg */}
      <div
        style={{
          position: "fixed",
          inset: 0,
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.015) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.015) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />

      {/* ── NAVBAR ── */}
      <NavBar onOpenAI={() => {}} />

      {/* ── MAIN ── */}
      <main
        style={{
          flex: 1,
          padding: "28px 24px",
          maxWidth: 1100,
          margin: "0 auto",
          width: "100%",
          position: "relative",
          zIndex: 1,
        }}
      >
        {/* page header */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            marginBottom: 28,
            flexWrap: "wrap",
            gap: 16,
          }}
        >
          <div>
            <div
              style={{
                fontSize: 15,
                fontFamily: "var(--font-mono)",
                color: "var(--accent)",
                letterSpacing: "0.15em",
                marginBottom: 4,
              }}
            >
              {t("projects.subtitle")}
            </div>
            <h1
              style={{
                fontSize: 28,
                fontWeight: 800,
                color: "var(--text-primary)",
                margin: 0,
                letterSpacing: "-0.02em",
              }}
            >
              {t("projects.title")}
            </h1>
          </div>
          <button
            onClick={() => {
              setEditing(null);
              setShowModal(true);
            }}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 20px",
              borderRadius: 10,
              border: "1px solid var(--border-glow)",
              background: "var(--accent)",
              color: "#fff",
              fontSize: 15,
              fontFamily: "var(--font-mono)",
              fontWeight: 600,
              cursor: "pointer",
              letterSpacing: "0.08em",
              boxShadow: "0 0 16px var(--accent-glow)",
            }}
          >
            {t("projects.newProject")}
          </button>
        </div>

        {/* stats bar */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 12,
            marginBottom: 24,
          }}
        >
          {[
            {
              label: t("projects.totalProjects"),
              value: projects.length,
              color: "var(--accent)",
            },
            {
              label: t("projects.totalTasks"),
              value: totalTasks,
              color: "var(--cyan)",
            },
            {
              label: t("projects.tasksDone"),
              value: totalDone,
              color: "var(--green)",
            },
            {
              label: t("projects.completionRate"),
              value: `${totalTasks > 0 ? Math.round((totalDone / totalTasks) * 100) : 0}%`,
              color: "var(--amber)",
            },
          ].map((s) => (
            <div
              key={s.label}
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border)",
                borderRadius: 10,
                padding: "12px 16px",
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              <div
                style={{
                  fontSize: 13,
                  fontFamily: "var(--font-mono)",
                  color: "var(--text-muted)",
                  letterSpacing: "0.12em",
                }}
              >
                {s.label}
              </div>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  color: s.color,
                  fontFamily: "var(--font-mono)",
                }}
              >
                {s.value}
              </div>
            </div>
          ))}
        </div>

        {/* search */}
        <div style={{ position: "relative", marginBottom: 24 }}>
          <svg
            style={{
              position: "absolute",
              left: 12,
              top: "50%",
              transform: "translateY(-50%)",
              pointerEvents: "none",
            }}
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--text-muted)"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("projects.search")}
            style={{
              width: "100%",
              background: "var(--bg-surface)",
              border: "1px solid var(--border)",
              borderRadius: 10,
              padding: "10px 14px 10px 36px",
              color: "var(--text-primary)",
              fontSize: 15,
              fontFamily: "var(--font-ui)",
              outline: "none",
              transition: "border-color 0.2s",
            }}
            onFocus={(e) =>
              (e.currentTarget.style.borderColor = "var(--accent)")
            }
            onBlur={(e) =>
              (e.currentTarget.style.borderColor = "var(--border)")
            }
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              style={{
                position: "absolute",
                right: 10,
                top: "50%",
                transform: "translateY(-50%)",
                background: "none",
                border: "none",
                color: "var(--text-muted)",
                cursor: "pointer",
                fontSize: 16,
                lineHeight: 1,
              }}
            >
              ×
            </button>
          )}
        </div>

        {/* grid or empty */}
        {filtered.length === 0 ? (
          projects.length === 0 ? (
            <EmptyState onNew={() => setShowModal(true)} />
          ) : (
            <div
              style={{
                textAlign: "center",
                padding: "60px 0",
                color: "var(--text-muted)",
                fontFamily: "var(--font-mono)",
                fontSize: 15,
                letterSpacing: "0.1em",
              }}
            >
              // NO MATCH FOUND
            </div>
          )
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
              gap: 16,
            }}
          >
            {filtered.map((p) => (
              <ProjectCard
                key={p.id}
                project={p}
                tasksDone={doneCounts[p.id] ?? 0}
                onEdit={() => {
                  setEditing(p);
                  setShowModal(true);
                }}
                onDelete={() => handleDelete(p.id)}
              />
            ))}
          </div>
        )}
      </main>

      {/* modal */}
      {showModal && (
        <ProjectModal
          initial={editing}
          onClose={() => {
            setShowModal(false);
            setEditing(null);
          }}
          onSave={editing ? handleEdit : handleCreate}
        />
      )}
    </div>
  );
}
