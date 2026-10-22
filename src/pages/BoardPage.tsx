import { useEffect, useState } from "react";
import { DragDropContext, Droppable, type DropResult } from "@hello-pangea/dnd";
import { tasksApi, projectsApi } from "../api/endpoints";

import TaskCard from "../components/TaskCard";
import AddTaskModal from "../components/AddTaskModal";

import type { Task, TaskStatus, Project } from "../types";

import AIAssistant from "../components/AIAssistant";
import { useLanguage } from "../context/LanguageContext";
import NavBar from "../components/NavBar";


const COLUMNS: {
  id: TaskStatus;
  label: string;
  mono: string;
  color: string;
  glow: string;
  dim: string;
}[] = [
  {
    id: "Todo",
    label: "QUEUED",
    mono: "// standby",
    color: "#6366f1",
    glow: "rgba(99,102,241,0.25)",
    dim: "rgba(99,102,241,0.07)",
  },
  {
    id: "InProgress",
    label: "ACTIVE",
    mono: "// executing",
    color: "#22d3ee",
    glow: "rgba(34,211,238,0.25)",
    dim: "rgba(34,211,238,0.07)",
  },
  {
    id: "Done",
    label: "COMPLETE",
    mono: "// terminated",
    color: "#10b981",
    glow: "rgba(16,185,129,0.25)",
    dim: "rgba(16,185,129,0.07)",
  },
];

export default function BoardPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [filterProject, setFilterProject] = useState<number | undefined>();
  const [aiOpen, setAiOpen] = useState(false);
  const { t } = useLanguage();

  useEffect(() => {
    Promise.all([tasksApi.getAll(), projectsApi.getAll()])
      .then(([t, p]) => {
        setTasks(t);
        setProjects(p);
      })
      .finally(() => setLoading(false));
  }, []);

  const visible = filterProject
    ? tasks.filter((t) => t.projectId === filterProject)
    : tasks;
  const byStatus = (s: TaskStatus) => visible.filter((t) => t.status === s);

  const onDragEnd = async (result: DropResult) => {
    const { draggableId, destination } = result;
    if (!destination) return;
    const newStatus = destination.droppableId as TaskStatus;
    const id = Number(draggableId);
    const task = tasks.find((t) => t.id === id);
    if (!task || task.status === newStatus) return;
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: newStatus } : t)),
    );
    try {
      await tasksApi.update(id, { status: newStatus });
    } catch {
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status: task.status } : t)),
      );
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm(t("board.deleteConfirm"))) return;
    setTasks((prev) => prev.filter((t) => t.id !== id));
    try {
      await tasksApi.delete(id);
    } catch {
      const fresh = await tasksApi.getAll();
      setTasks(fresh);
    }
  };

  const stats = {
    total: tasks.length,
    done: tasks.filter((t) => t.status === "Done").length,
    active: tasks.filter((t) => t.status === "InProgress").length,
    high: tasks.filter((t) => t.priority === "High" && t.status !== "Done")
      .length,
  };
  const completionPct =
    tasks.length > 0 ? Math.round((stats.done / tasks.length) * 100) : 0;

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
          {t("board.loading")}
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
      {/* Animated grid bg */}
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
      <NavBar onOpenAI={() => setAiOpen(true)} />

      <main
        style={{
          position: "relative",
          zIndex: 1,
          flex: 1,
          padding: "1.5rem",
          maxWidth: 1280,
          width: "100%",
          margin: "0 auto",
        }}
      >
        {/* ── STATS ROW ── */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 12,
            marginBottom: "1.5rem",
          }}
        >
          {[
            {
              label: t("board.totalMissions"),
              value: stats.total,
              color: "var(--text-primary)",
              accent: "var(--accent)",
            },
            {
              label: t("board.activeNow"),
              value: stats.active,
              color: "#22d3ee",
              accent: "#22d3ee",
            },
            {
              label: t("board.complete"),
              value: `${completionPct}%`,
              color: "#10b981",
              accent: "#10b981",
            },
            {
              label: t("board.highPriority"),
              value: stats.high,
              color: "#ef4444",
              accent: "#ef4444",
            },
          ].map((s) => (
            <div
              key={s.label}
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-md)",
                padding: "14px 16px",
                position: "relative",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontSize: 13,
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.12em",
                  color: "var(--text-muted)",
                  marginBottom: 6,
                }}
              >
                {s.label}
              </div>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 700,
                  color: s.color,
                  lineHeight: 1,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {s.value}
              </div>
              <div
                style={{
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: 2,
                  background: `linear-gradient(90deg, ${s.accent}40, transparent)`,
                }}
              />
            </div>
          ))}

          <div
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-md)",
              padding: "14px 16px",
              gridColumn: "span 2",
            }}
          >
            <div
              style={{
                fontSize: 13,
                fontFamily: "var(--font-mono)",
                letterSpacing: "0.12em",
                color: "var(--text-muted)",
                marginBottom: 10,
              }}
            >
              {t("board.missionProgress")}
            </div>
            <div
              style={{
                height: 6,
                background: "var(--bg-deep)",
                borderRadius: 99,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${completionPct}%`,
                  background: "linear-gradient(90deg, var(--accent), #10b981)",
                  borderRadius: 99,
                  transition: "width 0.6s ease",
                  boxShadow: "0 0 8px rgba(99,102,241,0.5)",
                }}
              />
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: 6,
                fontSize: 14,
                fontFamily: "var(--font-mono)",
                color: "var(--text-muted)",
              }}
            >
              <span>
                {stats.done}/{stats.total} {t("board.complete.label")}
              </span>
              <span>{completionPct}%</span>
            </div>
          </div>

          {/* Filter + New task */}
          <div
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-md)",
              padding: "10px 14px",
              display: "flex",
              flexDirection: "column",
              gap: 8,
              justifyContent: "center",
            }}
          >
            <div
              style={{
                fontSize: 13,
                fontFamily: "var(--font-mono)",
                color: "var(--text-muted)",
                letterSpacing: "0.1em",
              }}
            >
              {t("board.filter")}
            </div>
            <select
              value={filterProject ?? ""}
              onChange={(e) =>
                setFilterProject(
                  e.target.value ? Number(e.target.value) : undefined,
                )
              }
              style={{
                background: "var(--bg-deep)",
                border: "1px solid var(--border)",
                borderRadius: 6,
                color: "var(--text-secondary)",
                fontSize: 15,
                padding: "4px 8px",
                fontFamily: "var(--font-mono)",
                cursor: "pointer",
              }}
            >
              <option value="">{t("board.allProjects")}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => setShowModal(true)}
            style={{
              background: "var(--accent-dim)",
              border: "1px solid var(--border-glow)",
              borderRadius: "var(--radius-md)",
              color: "var(--accent)",
              cursor: "pointer",
              fontSize: 15,
              fontWeight: 600,
              fontFamily: "var(--font-mono)",
              letterSpacing: "0.1em",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              boxShadow: "0 0 20px var(--accent-glow)",
              transition: "all 0.2s",
              padding: "10px",
            }}
          >
            <span style={{ fontSize: 20, lineHeight: 1 }}>⊕</span>{" "}
            {t("board.newMission")}
          </button>
        </div>

        {/* ── KANBAN BOARD ── */}
        <DragDropContext onDragEnd={onDragEnd}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
              gap: "1rem",
              alignItems: "start",
            }}
          >
            {COLUMNS.map((col) => {
              const colTasks = byStatus(col.id);
              return (
                <div
                  key={col.id}
                  style={{
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-lg)",
                    overflow: "hidden",
                  }}
                >
                  {/* Column header */}
                  <div
                    style={{
                      padding: "14px 16px",
                      borderBottom: "1px solid var(--border)",
                      background: "var(--bg-elevated)",
                      position: "relative",
                    }}
                  >
                    <div
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 2,
                        background: `linear-gradient(90deg, ${col.color}, transparent)`,
                      }}
                    />
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            background: col.color,
                            boxShadow: `0 0 8px ${col.glow}`,
                            display: "inline-block",
                          }}
                        />
                        <span
                          style={{
                            fontSize: 15,
                            fontWeight: 700,
                            letterSpacing: "0.14em",
                            color: col.color,
                            fontFamily: "var(--font-mono)",
                          }}
                        >
                          {col.label}
                        </span>
                      </div>
                      <span
                        style={{
                          fontSize: 15,
                          fontWeight: 600,
                          color: col.color,
                          background: col.dim,
                          border: `1px solid ${col.glow}`,
                          padding: "2px 10px",
                          borderRadius: 20,
                          fontFamily: "var(--font-mono)",
                        }}
                      >
                        {colTasks.length.toString().padStart(2, "0")}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 14,
                        color: "var(--text-muted)",
                        fontFamily: "var(--font-mono)",
                        marginTop: 3,
                      }}
                    >
                      {col.mono}
                    </div>
                  </div>

                  {/* Droppable */}
                  <Droppable droppableId={col.id}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        style={{
                          padding: "10px 10px",
                          minHeight: 200,
                          background: snapshot.isDraggingOver
                            ? col.dim
                            : "transparent",
                          transition: "background 0.2s",
                        }}
                      >
                        {colTasks.map((task, index) => (
                          <TaskCard
                            key={task.id}
                            task={task}
                            index={index}
                            onDelete={handleDelete}
                          />
                        ))}
                        {provided.placeholder}
                        {colTasks.length === 0 && !snapshot.isDraggingOver && (
                          <div
                            style={{
                              padding: "2rem 0",
                              textAlign: "center",
                              color: "var(--text-muted)",
                              fontSize: 15,
                              fontFamily: "var(--font-mono)",
                              borderRadius: 8,
                              border: "1px dashed var(--border)",
                              margin: "4px",
                            }}
                          >
                            <div
                              style={{
                                fontSize: 20,
                                marginBottom: 6,
                                opacity: 0.3,
                              }}
                            >
                              ◻
                            </div>
                            no missions
                          </div>
                        )}
                      </div>
                    )}
                  </Droppable>
                </div>
              );
            })}
          </div>
          <AIAssistant
            tasks={tasks}
            projects={projects}
            isOpen={aiOpen}
            onClose={() => setAiOpen(false)}
          />
        </DragDropContext>
      </main>

      {showModal && (
        <AddTaskModal
          projects={projects}
          onCreated={(task) => setTasks((prev) => [task, ...prev])}
          onClose={() => setShowModal(false)}
        />
      )}
    </div>
  );
}
