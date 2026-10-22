import { useEffect, useState, useCallback, useRef } from "react";
import { tasksApi, projectsApi } from "../api/endpoints";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import type { Task, Project } from "../types";
import NavBar from "../components/NavBar";

// ─── Event model ────────────────────────────────────────────────────────────
type EventKind =
  | "task_created"
  | "task_completed"
  | "task_moved"
  | "task_deleted"
  | "task_priority"
  | "project_created"
  | "project_deleted"
  | "system_online"
  | "system_poll";

interface ActivityEvent {
  id: string;
  kind: EventKind;
  title: string;
  subtitle?: string;
  timestamp: Date;
  projectName?: string;
  meta?: string;
  isNew?: boolean;
}

// ─── Helpers ────────────────────────────────────────────────────────────────
const kindMeta: Record<
  EventKind,
  { icon: string; color: string; label: string; bg: string }
> = {
  task_created: {
    icon: "⊕",
    color: "#6366f1",
    label: "CREATED",
    bg: "rgba(99,102,241,0.12)",
  },
  task_completed: {
    icon: "✓",
    color: "#10b981",
    label: "COMPLETED",
    bg: "rgba(16,185,129,0.12)",
  },
  task_moved: {
    icon: "⇄",
    color: "#22d3ee",
    label: "MOVED",
    bg: "rgba(34,211,238,0.12)",
  },
  task_deleted: {
    icon: "✕",
    color: "#ef4444",
    label: "DELETED",
    bg: "rgba(239,68,68,0.12)",
  },
  task_priority: {
    icon: "↑",
    color: "#f59e0b",
    label: "PRIORITY",
    bg: "rgba(245,158,11,0.12)",
  },
  project_created: {
    icon: "◈",
    color: "#a78bfa",
    label: "PROJECT+",
    bg: "rgba(167,139,250,0.12)",
  },
  project_deleted: {
    icon: "◉",
    color: "#f87171",
    label: "PROJECT-",
    bg: "rgba(248,113,113,0.12)",
  },
  system_online: {
    icon: "◎",
    color: "#10b981",
    label: "ONLINE",
    bg: "rgba(16,185,129,0.12)",
  },
  system_poll: {
    icon: "↻",
    color: "#72769a",
    label: "SYNC",
    bg: "rgba(114,118,154,0.08)",
  },
};

const statusLabel: Record<string, string> = {
  Todo: "QUEUED",
  InProgress: "ACTIVE",
  Done: "COMPLETE",
};

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function relTime(d: Date): string {
  const secs = Math.floor((Date.now() - d.getTime()) / 1000);
  if (secs < 5) return "just now";
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return d.toLocaleDateString();
}

/** Build seed events from a snapshot of tasks+projects (history hydration) */
function seedFromSnapshot(tasks: Task[], projects: Project[]): ActivityEvent[] {
  const events: ActivityEvent[] = [];

  // System boot
  events.push({
    id: uid(),
    kind: "system_online",
    title: "NEXUS Activity Feed online",
    subtitle: "Monitoring all mission channels",
    timestamp: new Date(Date.now() - 30_000),
  });

  // Derive events from tasks (sort by createdAt desc, show up to 30)
  const sorted = [...tasks]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .slice(0, 30);

  sorted.forEach((t, i) => {
    const base = new Date(t.createdAt).getTime();
    // creation
    events.push({
      id: uid(),
      kind: "task_created",
      title: t.title,
      subtitle: `Priority: ${t.priority}`,
      projectName: t.projectName ?? undefined,
      timestamp: new Date(base - i * 1200),
    });

    // If Done → add completion event slightly after creation
    if (t.status === "Done") {
      events.push({
        id: uid(),
        kind: "task_completed",
        title: t.title,
        subtitle: "Mission complete",
        projectName: t.projectName ?? undefined,
        timestamp: new Date(base - i * 1200 + 600),
      });
    } else if (t.status === "InProgress") {
      events.push({
        id: uid(),
        kind: "task_moved",
        title: t.title,
        subtitle: "QUEUED → ACTIVE",
        projectName: t.projectName ?? undefined,
        meta: "status change",
        timestamp: new Date(base - i * 1200 + 400),
      });
    }
  });

  // Project creation events
  projects.forEach((p, i) => {
    events.push({
      id: uid(),
      kind: "project_created",
      title: p.name,
      subtitle: p.description || "New project initialised",
      timestamp: new Date(new Date(p.createdAt).getTime() + i * 500),
    });
  });

  // Sort by timestamp desc and return
  return events.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
}

const FILTER_KINDS: { labelKey: string; kinds: EventKind[] | "all" }[] = [
  { labelKey: "activity.filterAll", kinds: "all" },
  {
    labelKey: "activity.filterTasks",
    kinds: [
      "task_created",
      "task_completed",
      "task_moved",
      "task_deleted",
      "task_priority",
    ],
  },
  {
    labelKey: "activity.filterProjects",
    kinds: ["project_created", "project_deleted"],
  },
  {
    labelKey: "activity.filterSystem",
    kinds: ["system_online", "system_poll"],
  },
];

// ─── Component ───────────────────────────────────────────────────────────────
export default function ActivityFeedPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLanguage();
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [paused, setPaused] = useState(false);
  const [filter, setFilter] = useState<number>(0);
  const [maxItems, setMaxItems] = useState(60);
  const [lastPoll, setLastPoll] = useState<Date | null>(null);
  const [pulseCount, setPulseCount] = useState(0);

  // Snapshot refs for diffing
  const prevTasksRef = useRef<Map<number, Task>>(new Map());
  const prevProjectsRef = useRef<Map<number, Project>>(new Map());

  const push = useCallback(
    (e: ActivityEvent | ActivityEvent[]) => {
      const arr = Array.isArray(e) ? e : [e];
      setEvents((prev) => {
        const merged = [...arr.map((x) => ({ ...x, isNew: true })), ...prev];
        return merged.slice(0, maxItems);
      });
      // Clear isNew flag after animation
      setTimeout(() => {
        setEvents((prev) => prev.map((ev) => ({ ...ev, isNew: false })));
      }, 700);
    },
    [maxItems],
  );

  // ── Initial load ──────────────────────────────────────────────────────────
  useEffect(() => {
    Promise.all([tasksApi.getAll(), projectsApi.getAll()])
      .then(([tasks, projects]) => {
        // Build prev maps
        tasks.forEach((t) => prevTasksRef.current.set(t.id, t));
        projects.forEach((p) => prevProjectsRef.current.set(p.id, p));

        // Seed history
        const seed = seedFromSnapshot(tasks, projects);
        setEvents(seed);
        setLastPoll(new Date());
      })
      .finally(() => setLoading(false));
  }, []);

  // ── Polling diff loop ─────────────────────────────────────────────────────
  useEffect(() => {
    if (loading) return;

    const poll = async () => {
      if (paused) return;
      try {
        const [tasks, projects] = await Promise.all([
          tasksApi.getAll(),
          projectsApi.getAll(),
        ]);
        const now = new Date();
        setLastPoll(now);
        setPulseCount((c) => c + 1);

        const newEvents: ActivityEvent[] = [];

        // ── Task diff ──
        const currTaskMap = new Map<number, Task>();
        tasks.forEach((t) => currTaskMap.set(t.id, t));

        // Deleted tasks
        prevTasksRef.current.forEach((prev, id) => {
          if (!currTaskMap.has(id)) {
            newEvents.push({
              id: uid(),
              kind: "task_deleted",
              title: prev.title,
              subtitle: "Mission terminated",
              projectName: prev.projectName ?? undefined,
              timestamp: now,
            });
          }
        });

        // New / changed tasks
        tasks.forEach((curr) => {
          const prev = prevTasksRef.current.get(curr.id);
          if (!prev) {
            // New task
            newEvents.push({
              id: uid(),
              kind: "task_created",
              title: curr.title,
              subtitle: `Priority: ${curr.priority}`,
              projectName: curr.projectName ?? undefined,
              timestamp: now,
            });
          } else {
            // Status change
            if (prev.status !== curr.status) {
              const kind: EventKind =
                curr.status === "Done" ? "task_completed" : "task_moved";
              newEvents.push({
                id: uid(),
                kind,
                title: curr.title,
                subtitle: `${statusLabel[prev.status] ?? prev.status} → ${statusLabel[curr.status] ?? curr.status}`,
                projectName: curr.projectName ?? undefined,
                meta: "status change",
                timestamp: now,
              });
            }
            // Priority change
            if (prev.priority !== curr.priority) {
              newEvents.push({
                id: uid(),
                kind: "task_priority",
                title: curr.title,
                subtitle: `${prev.priority} → ${curr.priority}`,
                projectName: curr.projectName ?? undefined,
                meta: "priority change",
                timestamp: now,
              });
            }
          }
        });
        prevTasksRef.current = currTaskMap;

        // ── Project diff ──
        const currProjMap = new Map<number, Project>();
        projects.forEach((p) => currProjMap.set(p.id, p));

        prevProjectsRef.current.forEach((prev, id) => {
          if (!currProjMap.has(id)) {
            newEvents.push({
              id: uid(),
              kind: "project_deleted",
              title: prev.name,
              subtitle: "Project decommissioned",
              timestamp: now,
            });
          }
        });

        projects.forEach((curr) => {
          if (!prevProjectsRef.current.has(curr.id)) {
            newEvents.push({
              id: uid(),
              kind: "project_created",
              title: curr.name,
              subtitle: curr.description || "New project initialised",
              timestamp: now,
            });
          }
        });
        prevProjectsRef.current = currProjMap;

        // Always add a poll sync event (subtle)
        newEvents.push({
          id: uid(),
          kind: "system_poll",
          title: "Sync complete",
          subtitle: `${tasks.length} tasks · ${projects.length} projects`,
          timestamp: now,
        });

        if (newEvents.length > 0) push(newEvents);
      } catch {
        // silent
      }
    };

    const interval = setInterval(poll, 8_000);
    return () => clearInterval(interval);
  }, [loading, paused, push]);

  // ── Clock ──────────────────────────────────────────────────────────────────
  useEffect(() => {
  }, []);

  // ── Filtered events ───────────────────────────────────────────────────────
  const filterDef = FILTER_KINDS[filter];
  const visible =
    filterDef.kinds === "all"
      ? events
      : events.filter((e) => (filterDef.kinds as EventKind[]).includes(e.kind));

  // ── Stats ─────────────────────────────────────────────────────────────────
  const countByKind = (kinds: EventKind[]) =>
    events.filter((e) => kinds.includes(e.kind)).length;
  const [now] = useState(() => Date.now());
  const recentCount = events.filter(
    (e) => now - e.timestamp.getTime() < 60_000,
  ).length;

  if (loading) {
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
          {t("activity.loading")}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--bg-void)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <style>{`
        @keyframes slideInFeed {
          from { opacity: 0; transform: translateY(-10px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0)    scale(1); }
        }
        @keyframes glowPulse {
          0%,100% { box-shadow: 0 0 0 0 rgba(99,102,241,0); }
          50%      { box-shadow: 0 0 0 4px rgba(99,102,241,0.25); }
        }
        @keyframes scanLine {
          0%   { transform: translateY(-100%); }
          100% { transform: translateY(100vh); }
        }
        @keyframes blinkDot {
          0%,100% { opacity:1; } 50% { opacity:0.2; }
        }
        .feed-entry-new {
          animation: slideInFeed 0.45s cubic-bezier(0.22,1,0.36,1) both, glowPulse 0.6s ease 0.1s both;
        }
        .feed-entry {
          transition: background 0.2s, border-color 0.2s;
        }
        .feed-entry:hover {
          background: var(--bg-hover) !important;
          border-color: rgba(99,102,241,0.2) !important;
        }
        .filter-btn {
          transition: all 0.2s;
        }
        .filter-btn:hover {
          border-color: rgba(99,102,241,0.4) !important;
          color: var(--text-primary) !important;
        }
        .ctrl-btn {
          transition: all 0.15s;
        }
        .ctrl-btn:hover {
          border-color: rgba(99,102,241,0.4) !important;
        }
      `}</style>

      {/* Grid background */}
      <div
        style={{
          position: "fixed",
          inset: 0,
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.015) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.015) 1px,transparent 1px)",
          backgroundSize: "40px 40px",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />

      {/* Scan-line decoration */}
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          height: "2px",
          background:
            "linear-gradient(90deg, transparent, rgba(99,102,241,0.3), transparent)",
          animation: "scanLine 6s linear infinite",
          pointerEvents: "none",
          zIndex: 0,
          opacity: 0.5,
        }}
      />

      {/* ── NAVBAR ── */}
      <NavBar onOpenAI={() => {}} />

      {/* ── MAIN ── */}
      <main
        style={{
          position: "relative",
          zIndex: 1,
          flex: 1,
          padding: "28px 24px",
          maxWidth: 1280,
          width: "100%",
          margin: "0 auto",
        }}
      >
        {/* ── Page header ── */}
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
              {t("activity.subtitle")}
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
              {t("activity.title")}
            </h1>
            <div
              style={{
                marginTop: 6,
                fontSize: 15,
                color: "var(--text-muted)",
                fontFamily: "var(--font-mono)",
              }}
            >
              {lastPoll
                ? `Last sync: ${lastPoll.toLocaleTimeString("en-GB", { hour12: false })} · ${events.length} events logged`
                : "Connecting..."}
            </div>
          </div>

          {/* Pause / Clear */}
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              onClick={() => setPaused((p) => !p)}
              className="ctrl-btn"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 18px",
                borderRadius: 10,
                border: `1px solid ${paused ? "rgba(239,68,68,0.4)" : "rgba(16,185,129,0.4)"}`,
                background: paused
                  ? "rgba(239,68,68,0.08)"
                  : "rgba(16,185,129,0.08)",
                color: paused ? "#ef4444" : "#10b981",
                fontSize: 15,
                fontFamily: "var(--font-mono)",
                fontWeight: 700,
                cursor: "pointer",
                letterSpacing: "0.1em",
              }}
            >
              <span style={{ fontSize: 16 }}>{paused ? "▶" : "⏸"}</span>
              {paused ? t("activity.resume") : t("activity.pause")}
            </button>
            <button
              onClick={() => setEvents([])}
              className="ctrl-btn"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 14px",
                borderRadius: 10,
                border: "1px solid var(--border)",
                background: "transparent",
                color: "var(--text-muted)",
                fontSize: 15,
                fontFamily: "var(--font-mono)",
                cursor: "pointer",
                letterSpacing: "0.1em",
              }}
            >
              ✕ {t("activity.clear")}
            </button>
          </div>
        </div>

        {/* ── KPI Strip ── */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
            gap: 12,
            marginBottom: 24,
          }}
        >
          {[
            {
              label: t("activity.totalEvents"),
              value: events.length,
              color: "var(--text-primary)",
              accent: "var(--accent)",
            },
            {
              label: t("activity.lastMinute"),
              value: recentCount,
              color: "#22d3ee",
              accent: "#22d3ee",
            },
            {
              label: t("activity.tasksCreated"),
              value: countByKind(["task_created"]),
              color: "#6366f1",
              accent: "#6366f1",
            },
            {
              label: t("activity.completed"),
              value: countByKind(["task_completed"]),
              color: "#10b981",
              accent: "#10b981",
            },
            {
              label: t("activity.syncCycles"),
              value: pulseCount,
              color: "#f59e0b",
              accent: "#f59e0b",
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
                  fontSize: 26,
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
        </div>

        {/* ── Layout: Feed + Sidebar ── */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: 20,
            alignItems: "start",
          }}
        >
          {/* ── FEED PANEL ── */}
          <div
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-lg)",
              overflow: "hidden",
              position: "relative",
            }}
          >
            {/* Top accent + header */}
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 2,
                background:
                  "linear-gradient(90deg, var(--accent), #22d3ee, transparent)",
              }}
            />

            <div
              style={{
                padding: "16px 20px",
                borderBottom: "1px solid var(--border)",
                background: "var(--bg-elevated)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    background: paused ? "#ef4444" : "#10b981",
                    boxShadow: paused ? "0 0 8px #ef4444" : "0 0 8px #10b981",
                    display: "inline-block",
                    animation: paused ? "none" : "blinkDot 1.4s ease infinite",
                  }}
                />
                <span
                  style={{
                    fontSize: 15,
                    fontWeight: 700,
                    letterSpacing: "0.14em",
                    color: "var(--text-secondary)",
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  {paused ? t("activity.feedPaused") : t("activity.liveFeed")}
                </span>
                <span
                  style={{
                    fontSize: 14,
                    color: "var(--text-muted)",
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  · {t("activity.polling")}
                </span>
              </div>
              {/* Filter tabs */}
              <div style={{ display: "flex", gap: 4 }}>
                {FILTER_KINDS.map((f, i) => (
                  <button
                    key={f.labelKey}
                    onClick={() => setFilter(i)}
                    className="filter-btn"
                    style={{
                      padding: "4px 10px",
                      borderRadius: 6,
                      fontSize: 14,
                      fontWeight: 700,
                      fontFamily: "var(--font-mono)",
                      cursor: "pointer",
                      letterSpacing: "0.1em",
                      border: `1px solid ${filter === i ? "var(--border-glow)" : "var(--border)"}`,
                      background:
                        filter === i ? "var(--accent-dim)" : "transparent",
                      color:
                        filter === i ? "var(--accent)" : "var(--text-muted)",
                    }}
                  >
                    {t(f.labelKey)}
                  </button>
                ))}
              </div>
            </div>

            {/* Feed entries */}
            <div
              style={{
                maxHeight: "calc(100vh - 380px)",
                overflowY: "auto",
                padding: "10px 12px",
              }}
            >
              {visible.length === 0 ? (
                <div
                  style={{
                    padding: "3rem 0",
                    textAlign: "center",
                    color: "var(--text-muted)",
                    fontSize: 15,
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  <div style={{ fontSize: 32, marginBottom: 12 }}>◎</div>
                  {t("activity.noEvents")}
                </div>
              ) : (
                visible.map((ev) => {
                  const meta = kindMeta[ev.kind];
                  return (
                    <div
                      key={ev.id}
                      className={`feed-entry${ev.isNew ? " feed-entry-new" : ""}`}
                      style={{
                        display: "flex",
                        gap: 12,
                        alignItems: "flex-start",
                        padding: "10px 10px",
                        marginBottom: 4,
                        borderRadius: 10,
                        border: "1px solid transparent",
                        background: ev.isNew ? meta.bg : "transparent",
                        cursor: "default",
                      }}
                    >
                      {/* Icon bubble */}
                      <div
                        style={{
                          flexShrink: 0,
                          width: 34,
                          height: 34,
                          borderRadius: 9,
                          background: meta.bg,
                          border: `1px solid ${meta.color}30`,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 16,
                          color: meta.color,
                          marginTop: 1,
                        }}
                      >
                        {meta.icon}
                      </div>

                      {/* Content */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            marginBottom: 2,
                          }}
                        >
                          {/* Kind badge */}
                          <span
                            style={{
                              fontSize: 13,
                              fontWeight: 700,
                              fontFamily: "var(--font-mono)",
                              letterSpacing: "0.12em",
                              color: meta.color,
                              background: meta.bg,
                              border: `1px solid ${meta.color}40`,
                              borderRadius: 4,
                              padding: "1px 6px",
                            }}
                          >
                            {meta.label}
                          </span>
                          {ev.projectName && (
                            <span
                              style={{
                                fontSize: 14,
                                color: "#a78bfa",
                                fontFamily: "var(--font-mono)",
                                background: "rgba(167,139,250,0.08)",
                                border: "1px solid rgba(167,139,250,0.2)",
                                borderRadius: 4,
                                padding: "1px 6px",
                              }}
                            >
                              {ev.projectName}
                            </span>
                          )}
                        </div>
                        <div
                          style={{
                            fontSize: 15,
                            fontWeight: 600,
                            color: "var(--text-primary)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {ev.title}
                        </div>
                        {ev.subtitle && (
                          <div
                            style={{
                              fontSize: 15,
                              color: "var(--text-muted)",
                              marginTop: 2,
                              fontFamily: "var(--font-mono)",
                            }}
                          >
                            {ev.subtitle}
                          </div>
                        )}
                      </div>

                      {/* Timestamp */}
                      <div
                        style={{
                          flexShrink: 0,
                          textAlign: "right",
                          paddingTop: 2,
                        }}
                      >
                        <TimeAgo timestamp={ev.timestamp} />
                        <div
                          style={{
                            fontSize: 14,
                            color: "var(--text-muted)",
                            fontFamily: "var(--font-mono)",
                            marginTop: 2,
                          }}
                        >
                          {ev.timestamp.toLocaleTimeString("en-GB", {
                            hour12: false,
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* ── SIDEBAR ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Live status panel */}
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-lg)",
                padding: "20px",
                position: "relative",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 2,
                  background: "linear-gradient(90deg, #10b981, transparent)",
                }}
              />
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.14em",
                  color: "var(--text-secondary)",
                  marginBottom: 16,
                }}
              >
                {t("activity.systemStatus")}
              </div>
              {[
                {
                  label: t("activity.feedStatus"),
                  value: paused ? t("activity.paused") : t("activity.live"),
                  color: paused ? "#ef4444" : "#10b981",
                },
                {
                  label: t("activity.pollInterval"),
                  value: t("activity.seconds"),
                  color: "var(--text-secondary)",
                },
                {
                  label: t("activity.eventsStored"),
                  value: `${events.length} / ${maxItems}`,
                  color: "var(--accent)",
                },
                {
                  label: t("activity.operator"),
                  value: user?.fullName ?? "—",
                  color: "var(--text-primary)",
                },
              ].map((row) => (
                <div
                  key={row.label}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 10,
                  }}
                >
                  <span
                    style={{
                      fontSize: 15,
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    {row.label}
                  </span>
                  <span
                    style={{
                      fontSize: 15,
                      fontWeight: 700,
                      fontFamily: "var(--font-mono)",
                      color: row.color,
                    }}
                  >
                    {row.value}
                  </span>
                </div>
              ))}

              {/* Buffer bar */}
              <div style={{ marginTop: 12 }}>
                <div
                  style={{
                    fontSize: 13,
                    color: "var(--text-muted)",
                    fontFamily: "var(--font-mono)",
                    letterSpacing: "0.1em",
                    marginBottom: 6,
                  }}
                >
                  {t("activity.bufferUsage")}
                </div>
                <div
                  style={{
                    height: 4,
                    background: "var(--bg-deep)",
                    borderRadius: 99,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: `${Math.min((events.length / maxItems) * 100, 100)}%`,
                      background:
                        "linear-gradient(90deg, var(--accent), #10b981)",
                      borderRadius: 99,
                      transition: "width 0.6s ease",
                    }}
                  />
                </div>
              </div>

              {/* Capacity selector */}
              <div style={{ marginTop: 12 }}>
                <div
                  style={{
                    fontSize: 13,
                    color: "var(--text-muted)",
                    fontFamily: "var(--font-mono)",
                    letterSpacing: "0.1em",
                    marginBottom: 6,
                  }}
                >
                  {t("activity.maxCapacity")}
                </div>
                <select
                  value={maxItems}
                  onChange={(e) => setMaxItems(Number(e.target.value))}
                  style={{
                    background: "var(--bg-deep)",
                    border: "1px solid var(--border)",
                    borderRadius: 6,
                    color: "var(--text-secondary)",
                    fontSize: 15,
                    padding: "4px 8px",
                    fontFamily: "var(--font-mono)",
                    cursor: "pointer",
                    width: "100%",
                  }}
                >
                  {[30, 60, 100, 200].map((n) => (
                    <option key={n} value={n}>
                      {n} {t("activity.events")}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Event legend */}
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-lg)",
                padding: "20px",
                position: "relative",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 2,
                  background:
                    "linear-gradient(90deg, var(--accent), transparent)",
                }}
              />
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.14em",
                  color: "var(--text-secondary)",
                  marginBottom: 14,
                }}
              >
                {t("activity.eventLegend")}
              </div>
              {(
                Object.entries(kindMeta) as [
                  EventKind,
                  (typeof kindMeta)[EventKind],
                ][]
              ).map(([kind, m]) => (
                <div
                  key={kind}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    marginBottom: 8,
                  }}
                >
                  <div
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 6,
                      background: m.bg,
                      border: `1px solid ${m.color}30`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 15,
                      color: m.color,
                      flexShrink: 0,
                    }}
                  >
                    {m.icon}
                  </div>
                  <div style={{ flex: 1 }}>
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        fontFamily: "var(--font-mono)",
                        letterSpacing: "0.1em",
                        color: m.color,
                      }}
                    >
                      {m.label}
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: 14,
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    {countByKind([kind])}
                  </span>
                </div>
              ))}
            </div>

            {/* Quick actions */}
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-lg)",
                padding: "20px",
                position: "relative",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 2,
                  background: "linear-gradient(90deg, #22d3ee, transparent)",
                }}
              />
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.14em",
                  color: "var(--text-secondary)",
                  marginBottom: 14,
                }}
              >
                {t("activity.quickActions")}
              </div>
              {[
                {
                  label: t("activity.newMission"),
                  action: () => navigate("/"),
                  color: "var(--accent)",
                },
                {
                  label: t("activity.projectsAction"),
                  action: () => navigate("/projects"),
                  color: "#a78bfa",
                },
                {
                  label: t("activity.analyticsAction"),
                  action: () => navigate("/analytics"),
                  color: "#22d3ee",
                },
                {
                  label: t("activity.ganttAction"),
                  action: () => navigate("/gantt"),
                  color: "#10b981",
                },
              ].map((btn) => (
                <button
                  key={btn.label}
                  onClick={btn.action}
                  className="ctrl-btn"
                  style={{
                    width: "100%",
                    marginBottom: 8,
                    padding: "9px 14px",
                    borderRadius: 9,
                    border: "1px solid var(--border)",
                    background: "transparent",
                    color: btn.color,
                    fontSize: 15,
                    fontFamily: "var(--font-mono)",
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

// ─── TimeAgo component (self-updating) ───────────────────────────────────────
function TimeAgo({ timestamp }: { timestamp: Date }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 10_000);
    return () => clearInterval(t);
  }, []);
  return (
    <div
      style={{
        fontSize: 15,
        fontWeight: 600,
        color: "var(--text-muted)",
        fontFamily: "var(--font-mono)",
        whiteSpace: "nowrap",
      }}
    >
      {relTime(timestamp)}
    </div>
  );
}
