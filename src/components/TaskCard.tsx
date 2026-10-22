import { Draggable } from "@hello-pangea/dnd";
import type { Task } from "../types";

interface Props {
  task: Task;
  index: number;
  onDelete: (id: number) => void;
}

const PRIORITY_CONFIG = {
  High: {
    color: "#ef4444",
    bg: "rgba(239,68,68,0.08)",
    border: "rgba(239,68,68,0.25)",
    dot: "#ef4444",
  },
  Medium: {
    color: "#f59e0b",
    bg: "rgba(245,158,11,0.08)",
    border: "rgba(245,158,11,0.25)",
    dot: "#f59e0b",
  },
  Low: {
    color: "#10b981",
    bg: "rgba(16,185,129,0.08)",
    border: "rgba(16,185,129,0.25)",
    dot: "#10b981",
  },
};

export default function TaskCard({ task, index, onDelete }: Props) {
  const cfg = PRIORITY_CONFIG[task.priority] ?? PRIORITY_CONFIG.Medium;

  const dueDate = task.dueDate
    ? new Date(task.dueDate).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      })
    : null;
  const isOverdue =
    task.dueDate &&
    new Date(task.dueDate) < new Date() &&
    task.status !== "Done";

  return (
    <Draggable draggableId={String(task.id)} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          style={{
            ...card,
            boxShadow: snapshot.isDragging
              ? `0 0 0 1px var(--accent), 0 20px 40px rgba(0,0,0,0.5), 0 0 30px var(--accent-glow)`
              : `0 1px 0 rgba(255,255,255,0.03)`,
            transform: snapshot.isDragging
              ? "rotate(2deg) scale(1.02)"
              : undefined,
            background: snapshot.isDragging
              ? "var(--bg-hover)"
              : "var(--bg-elevated)",
            ...provided.draggableProps.style,
          }}
        >
          {/* Left accent bar */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: "15%",
              bottom: "15%",
              width: 2,
              background: cfg.color,
              borderRadius: "0 2px 2px 0",
              opacity: 0.8,
            }}
          />

          {/* Header row */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              marginBottom: 8,
            }}
          >
            <span
              style={{
                fontSize: 14,
                fontWeight: 600,
                letterSpacing: "0.1em",
                padding: "3px 8px",
                borderRadius: 4,
                background: cfg.bg,
                color: cfg.color,
                border: `1px solid ${cfg.border}`,
                fontFamily: "var(--font-mono)",
                display: "flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              <span
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: "50%",
                  background: cfg.color,
                  display: "inline-block",
                  boxShadow: `0 0 6px ${cfg.color}`,
                }}
              />
              {task.priority.toUpperCase()}
            </span>

            <button
              onClick={() => onDelete(task.id)}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: "var(--text-muted)",
                fontSize: 16,
                lineHeight: 1,
                padding: 2,
                borderRadius: 4,
                transition: "color 0.15s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "#ef4444")}
              onMouseLeave={(e) =>
                (e.currentTarget.style.color = "var(--text-muted)")
              }
            >
              ✕
            </button>
          </div>

          {/* Title */}
          <p
            style={{
              fontSize: 15,
              fontWeight: 500,
              color: "var(--text-primary)",
              lineHeight: 1.45,
              marginBottom: task.description ? 5 : 0,
            }}
          >
            {task.title}
          </p>

          {/* Description */}
          {task.description && (
            <p
              style={{
                fontSize: 15,
                color: "var(--text-secondary)",
                lineHeight: 1.5,
                marginBottom: 8,
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {task.description}
            </p>
          )}

          {/* Footer */}
          {(task.projectName || dueDate) && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginTop: 8,
                flexWrap: "wrap",
              }}
            >
              {task.projectName && (
                <span
                  style={{
                    fontSize: 15,
                    color: "#6366f1",
                    background: "rgba(99,102,241,0.1)",
                    border: "1px solid rgba(99,102,241,0.2)",
                    padding: "2px 8px",
                    borderRadius: 4,
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  ◈ {task.projectName}
                </span>
              )}
              {dueDate && (
                <span
                  style={{
                    fontSize: 15,
                    color: isOverdue ? "#ef4444" : "var(--text-muted)",
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  {isOverdue ? "⚠" : "◷"} {dueDate}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </Draggable>
  );
}

const card: React.CSSProperties = {
  position: "relative",
  borderRadius: "var(--radius-md)",
  border: "1px solid var(--border)",
  padding: "12px 14px 12px 18px",
  marginBottom: 6,
  cursor: "grab",
  userSelect: "none",
  transition: "border-color 0.2s, background 0.2s",
  overflow: "hidden",
};