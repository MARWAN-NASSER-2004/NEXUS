import { useEffect, useState, useMemo, useRef } from "react";
import { tasksApi, projectsApi } from "../api/endpoints";
import { useLanguage } from "../context/LanguageContext";
import type { Task, Project } from "../types";
import NavBar from "../components/NavBar";

// ─── Constants ───────────────────────────────────────────────────────────────
type ZoomLevel = "week" | "month" | "quarter";

const STATUS_COLOR: Record<
  string,
  { bar: string; glow: string; dim: string; label: string }
> = {
  Todo: {
    bar: "#6366f1",
    glow: "rgba(99,102,241,0.35)",
    dim: "rgba(99,102,241,0.15)",
    label: "QUEUED",
  },
  InProgress: {
    bar: "#22d3ee",
    glow: "rgba(34,211,238,0.35)",
    dim: "rgba(34,211,238,0.15)",
    label: "ACTIVE",
  },
  Done: {
    bar: "#10b981",
    glow: "rgba(16,185,129,0.35)",
    dim: "rgba(16,185,129,0.15)",
    label: "COMPLETE",
  },
};

const PRIORITY_STRIPE: Record<string, string> = {
  Low: "none",
  Medium:
    "repeating-linear-gradient(45deg,transparent,transparent 4px,rgba(255,255,255,0.07) 4px,rgba(255,255,255,0.07) 8px)",
  High: "repeating-linear-gradient(45deg,transparent,transparent 3px,rgba(255,255,255,0.13) 3px,rgba(255,255,255,0.13) 6px)",
};

const ZOOM_DAYS: Record<ZoomLevel, number> = {
  week: 7,
  month: 30,
  quarter: 90,
};
const DAY_PX: Record<ZoomLevel, number> = { week: 64, month: 28, quarter: 12 };
const ROW_H = 44;

// ─── Helpers ─────────────────────────────────────────────────────────────────
function startOfDay(d: Date) {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}
function addDays(d: Date, n: number) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}
function diffDays(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}
function fmtDate(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}
function fmtMonth(d: Date) {
  return d.toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
}
function fmtDay(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "numeric" });
}

// ─── Types ───────────────────────────────────────────────────────────────────
interface GanttRow {
  task: Task;
  startDate: Date;
  endDate: Date;
  startPx: number;
  widthPx: number;
}

interface GanttGroup {
  project: Project | null;
  projectName: string;
  rows: GanttRow[];
}

interface Tooltip {
  row: GanttRow;
  x: number;
  y: number;
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function GanttPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [zoom, setZoom] = useState<ZoomLevel>("month");
  const [tooltip, setTooltip] = useState<Tooltip | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterProject, setFilterProject] = useState<number | "all">("all");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const scrollRef = useRef<HTMLDivElement>(null);
  const today = useMemo(() => startOfDay(new Date()), []);
  const { t, isRTL } = useLanguage();
  const statusT: Record<string, string> = {
    Todo: t("status.todo"),
    InProgress: t("status.inProgress"),
    Done: t("status.done"),
  };

  // ── Load ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    Promise.all([tasksApi.getAll(), projectsApi.getAll()])
      .then(([t, p]) => {
        setTasks(t);
        setProjects(p);
      })
      .finally(() => setLoading(false));
  }, []);

  // ── Clock ─────────────────────────────────────────────────────────────────
  useEffect(() => {
  }, []);

  // ── Compute timeline range ────────────────────────────────────────────────
  const { rangeStart, rangeEnd, totalDays, dayPx } = useMemo(() => {
    const dayPx = DAY_PX[zoom];
    const visibleDays = ZOOM_DAYS[zoom];

    // Find earliest start and latest end among tasks
    const dates: Date[] = [];
    tasks.forEach((t) => {
      dates.push(startOfDay(new Date(t.createdAt)));
      if (t.dueDate) dates.push(startOfDay(new Date(t.dueDate)));
    });
    const minDate = dates.length
      ? new Date(Math.min(...dates.map((d) => d.getTime())))
      : today;
    const maxDate = dates.length
      ? new Date(Math.max(...dates.map((d) => d.getTime())))
      : addDays(today, visibleDays);

    const rangeStart = addDays(minDate, -3);
    const rangeEnd = addDays(maxDate, 7);
    const totalDays = Math.max(diffDays(rangeStart, rangeEnd), visibleDays);

    return { rangeStart, rangeEnd, totalDays, dayPx };
  }, [tasks, zoom, today]);

  // ── Build gantt groups ────────────────────────────────────────────────────
  const groups = useMemo<GanttGroup[]>(() => {
    const projMap = new Map<number, Project>();
    projects.forEach((p) => projMap.set(p.id, p));

    // Filter tasks
    const filtered = tasks.filter((tk) => {
      if (filterStatus !== "all" && tk.status !== filterStatus) return false;
      if (filterProject !== "all" && tk.projectId !== filterProject)
        return false;
      return true;
    });

    // Group by project
    const groupMap = new Map<
      string,
      { project: Project | null; projectName: string; tasks: Task[] }
    >();
    filtered.forEach((task) => {
      const key = task.projectId != null ? String(task.projectId) : "__none__";
      if (!groupMap.has(key)) {
        groupMap.set(key, {
          project:
            task.projectId != null ? (projMap.get(task.projectId) ?? null) : null,
          projectName: task.projectName ?? t("gantt.unassigned"),
          tasks: [],
        });
      }
      groupMap.get(key)!.tasks.push(task);
    });

    // Build rows
    const result: GanttGroup[] = [];
    groupMap.forEach(({ project, projectName, tasks: groupTasks }) => {
      const rows: GanttRow[] = groupTasks.map((task) => {
        const startDate = startOfDay(new Date(task.createdAt));
        // If no dueDate, show a 5-day bar by default
        const endDate = task.dueDate
          ? startOfDay(new Date(task.dueDate))
          : addDays(startDate, 5);

        const startOff = Math.max(diffDays(rangeStart, startDate), 0);
        const dur = Math.max(diffDays(startDate, endDate), 1);

        return {
          task,
          startDate,
          endDate,
          startPx: startOff * dayPx,
          widthPx: dur * dayPx,
        };
      });
      result.push({ project, projectName, rows });
    });

    // Sort: projects first (named), then unassigned
    result.sort((a, b) => {
      if (a.projectName === t("gantt.unassigned")) return 1;
      if (b.projectName === t("gantt.unassigned")) return -1;
      return a.projectName.localeCompare(b.projectName);
    });

    return result;
  }, [tasks, projects, filterStatus, filterProject, rangeStart, dayPx, t]);

  // ── Timeline header columns ───────────────────────────────────────────────
  const headerCols = useMemo(() => {
    const cols: {
      date: Date;
      label: string;
      isMonth: boolean;
      isSunday: boolean;
    }[] = [];
    for (let i = 0; i <= totalDays; i++) {
      const d = addDays(rangeStart, i);
      const isSunday = d.getDay() === 0;
      if (zoom === "week") {
        cols.push({ date: d, label: fmtDate(d), isMonth: false, isSunday });
      } else if (zoom === "month") {
        cols.push({
          date: d,
          label: fmtDay(d),
          isMonth: d.getDate() === 1,
          isSunday,
        });
      } else {
        // quarter — only show 1st of each week / month
        cols.push({
          date: d,
          label: fmtDay(d),
          isMonth: d.getDate() === 1,
          isSunday,
        });
      }
    }
    return cols;
  }, [totalDays, rangeStart, zoom]);

  // ── Today offset ─────────────────────────────────────────────────────────
  const todayPx = diffDays(rangeStart, today) * dayPx;

  // ── Scroll to today on mount / zoom change ────────────────────────────────
  useEffect(() => {
    if (scrollRef.current) {
      const targetScroll = Math.max(todayPx - 200, 0);
      scrollRef.current.scrollLeft = isRTL ? -targetScroll : targetScroll;
    }
  }, [todayPx, loading, isRTL]);

  // ── Stats ─────────────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === "Done").length;
    const active = tasks.filter((t) => t.status === "InProgress").length;
    const overdue = tasks.filter((t) => {
      if (!t.dueDate || t.status === "Done") return false;
      return new Date(t.dueDate) < today;
    }).length;
    const noDate = tasks.filter((t) => !t.dueDate).length;
    return { total, done, active, overdue, noDate };
  }, [tasks, today]);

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
          {t("gantt.loading")}
        </div>
      </div>
    );

  const totalWidth = totalDays * dayPx;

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
        @keyframes todayPulse {
          0%,100% { opacity: 0.9; box-shadow: 0 0 6px rgba(239,68,68,0.6); }
          50%      { opacity: 1;   box-shadow: 0 0 18px rgba(239,68,68,0.9), 0 0 40px rgba(239,68,68,0.3); }
        }
        @keyframes barSlideIn {
          from { transform: scaleX(0); opacity: 0; }
          to   { transform: scaleX(1); opacity: 1; }
        }
        .gantt-bar {
          animation: barSlideIn 0.45s cubic-bezier(0.22,1,0.36,1) both;
          transform-origin: left center;
          cursor: pointer;
          transition: filter 0.15s, transform 0.15s;
        }
        .gantt-bar:hover {
          filter: brightness(1.18) saturate(1.2);
          transform: scaleY(1.08);
        }
        .gantt-row-stripe:nth-child(even) > .gantt-row-grid {
          background: rgba(255,255,255,0.013);
        }
        .zoom-btn { transition: all 0.15s; }
        .zoom-btn:hover { border-color: rgba(99,102,241,0.5) !important; }
        .zoom-btn.active {
          background: var(--accent-dim) !important;
          border-color: var(--border-glow) !important;
          color: var(--accent) !important;
        }
        .filter-sel {
          background: var(--bg-deep);
          border: 1px solid var(--border);
          border-radius: 7px;
          color: var(--text-secondary);
          font-size: 11px;
          font-family: var(--font-mono);
          padding: 5px 10px;
          cursor: pointer;
          transition: border-color 0.15s;
        }
        .filter-sel:hover { border-color: rgba(99,102,241,0.4); }
        .collapse-btn { transition: transform 0.2s; }
        .collapse-btn.open { transform: rotate(90deg); }
        .ctrl-btn { transition: all 0.15s; }
        .ctrl-btn:hover { border-color: rgba(99,102,241,0.4) !important; }

        /* ── Responsive Gantt ── */
        :root {
          --gantt-label-w: 220px;
        }
        .gantt-page-content {
          padding: 24px 24px 0;
        }
        .gantt-kpi-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 10px;
          margin-bottom: 20px;
        }
        .gantt-sidebar {
          width: var(--gantt-label-w);
          flex-shrink: 0;
          border-right: 1px solid var(--border);
          display: flex;
          flex-direction: column;
          background: var(--bg-elevated);
        }
        @media (max-width: 768px) {
          :root {
            --gantt-label-w: 110px;
          }
          .gantt-page-content {
            padding: 12px 12px 0;
          }
          .gantt-kpi-grid {
            grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
          }
        }
      `}</style>

      {/* Grid bg */}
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

      {/* ── NAVBAR ── */}
      <NavBar onOpenAI={() => {}} />

      {/* ── PAGE CONTENT ── */}
      <div
        className="gantt-page-content"
        style={{
          position: "relative",
          zIndex: 1,
          flex: 1,
          display: "flex",
          flexDirection: "column",
          maxWidth: 1400,
          width: "100%",
          margin: "0 auto",
        }}
      >
        {/* ── Header row ── */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            marginBottom: 20,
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
              {t("gantt.subtitle")}
            </div>
            <h1
              style={{
                fontSize: 26,
                fontWeight: 800,
                color: "var(--text-primary)",
                margin: 0,
                letterSpacing: "-0.02em",
              }}
            >
              {t("gantt.title")}
            </h1>
            <div
              style={{
                marginTop: 4,
                fontSize: 15,
                color: "var(--text-muted)",
                fontFamily: "var(--font-mono)",
              }}
            >
              {stats.total} tasks · {groups.length} project
              {groups.length !== 1 ? "s" : ""} · range: {fmtDate(rangeStart)} →{" "}
              {fmtDate(rangeEnd)}
            </div>
          </div>

          {/* Controls */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            {/* Filters */}
            <select
              className="filter-sel"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="all">{t("gantt.allStatus")}</option>
              <option value="Todo">{t("gantt.queued")}</option>
              <option value="InProgress">{t("gantt.activeFilter")}</option>
              <option value="Done">{t("gantt.completeFilter")}</option>
            </select>
            <select
              className="filter-sel"
              value={filterProject}
              onChange={(e) =>
                setFilterProject(
                  e.target.value === "all" ? "all" : Number(e.target.value),
                )
              }
            >
              <option value="all">{t("gantt.allProjects")}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            {/* Zoom */}
            <div style={{ display: "flex", gap: 4 }}>
              {(["week", "month", "quarter"] as ZoomLevel[]).map((z) => (
                <button
                  key={z}
                  onClick={() => setZoom(z)}
                  className={`zoom-btn${zoom === z ? " active" : ""}`}
                  style={{
                    padding: "6px 14px",
                    borderRadius: 8,
                    border: "1px solid var(--border)",
                    background: "transparent",
                    color: "var(--text-muted)",
                    fontSize: 15,
                    fontFamily: "var(--font-mono)",
                    cursor: "pointer",
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                  }}
                >
                  {z}
                </button>
              ))}
            </div>

            {/* Scroll to today */}
            <button
              onClick={() => {
                if (scrollRef.current) {
                  scrollRef.current.scrollLeft = Math.max(todayPx - 200, 0);
                }
              }}
              className="ctrl-btn"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "6px 14px",
                borderRadius: 8,
                border: "1px solid rgba(239,68,68,0.4)",
                background: "rgba(239,68,68,0.07)",
                color: "#ef4444",
                fontSize: 15,
                fontFamily: "var(--font-mono)",
                cursor: "pointer",
                fontWeight: 700,
                letterSpacing: "0.08em",
              }}
            >
              <span>◉</span> {t("gantt.today")}
            </button>
          </div>
        </div>

        {/* ── KPI strip ── */}
        <div className="gantt-kpi-grid">
          {[
            {
              label: t("gantt.total"),
              value: stats.total,
              color: "var(--text-primary)",
              accent: "var(--accent)",
            },
            {
              label: t("gantt.active"),
              value: stats.active,
              color: "#22d3ee",
              accent: "#22d3ee",
            },
            {
              label: t("gantt.complete"),
              value: stats.done,
              color: "#10b981",
              accent: "#10b981",
            },
            {
              label: t("gantt.overdue"),
              value: stats.overdue,
              color: "#ef4444",
              accent: "#ef4444",
            },
            {
              label: t("gantt.noDate"),
              value: stats.noDate,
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
                padding: "12px 16px",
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
                  marginBottom: 4,
                }}
              >
                {s.label}
              </div>
              <div
                style={{
                  fontSize: 24,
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
                  background: `linear-gradient(90deg, ${s.accent}50, transparent)`,
                }}
              />
            </div>
          ))}
        </div>

        {/* ── Legend ── */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 20,
            marginBottom: 14,
            flexWrap: "wrap",
          }}
        >
          {Object.entries(STATUS_COLOR).map(([s, m]) => (
            <div
              key={s}
              style={{ display: "flex", alignItems: "center", gap: 6 }}
            >
              <div
                style={{
                  width: 28,
                  height: 10,
                  borderRadius: 4,
                  background: m.bar,
                  boxShadow: `0 0 6px ${m.glow}`,
                }}
              />
              <span
                style={{
                  fontSize: 14,
                  fontFamily: "var(--font-mono)",
                  color: "var(--text-muted)",
                  letterSpacing: "0.1em",
                }}
              >
                {statusT[s] ?? m.label}
              </span>
            </div>
          ))}
          <div style={{ width: 1, height: 16, background: "var(--border)" }} />
          {["Low", "Medium", "High"].map((p) => (
            <div
              key={p}
              style={{ display: "flex", alignItems: "center", gap: 6 }}
            >
              <div
                style={{
                  width: 20,
                  height: 10,
                  borderRadius: 3,
                  background: "var(--accent)",
                  backgroundImage: PRIORITY_STRIPE[p],
                }}
              />
              <span
                style={{
                  fontSize: 14,
                  fontFamily: "var(--font-mono)",
                  color: "var(--text-muted)",
                }}
              >
                {p}
              </span>
            </div>
          ))}
          <div style={{ width: 1, height: 16, background: "var(--border)" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div
              style={{
                width: 2,
                height: 16,
                background: "#ef4444",
                borderRadius: 2,
                boxShadow: "0 0 8px rgba(239,68,68,0.7)",
              }}
            />
            <span
              style={{
                fontSize: 14,
                fontFamily: "var(--font-mono)",
                color: "var(--text-muted)",
              }}
            >
              {t("gantt.today")}
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div
              style={{
                width: 20,
                height: 10,
                borderRadius: 3,
                border: "1.5px dashed rgba(239,68,68,0.6)",
                background: "rgba(239,68,68,0.07)",
              }}
            />
            <span
              style={{
                fontSize: 14,
                fontFamily: "var(--font-mono)",
                color: "var(--text-muted)",
              }}
            >
              {t("gantt.overdue")}
            </span>
          </div>
        </div>

        {/* ── GANTT TABLE ── */}
        {groups.length === 0 ? (
          <div
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "column",
              gap: 12,
              color: "var(--text-muted)",
              fontFamily: "var(--font-mono)",
              paddingBottom: 60,
            }}
          >
            <div style={{ fontSize: 40 }}>▤</div>
            <div style={{ fontSize: 15 }}>{t("gantt.noTasks")}</div>
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flex: 1,
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-lg)",
              overflow: "hidden",
              background: "var(--bg-surface)",
              marginBottom: 24,
              minHeight: 400,
            }}
          >
            {/* ── Left label column (fixed) ── */}
            <div className="gantt-sidebar">
              {/* Header cell */}
              <div
                style={{
                  height: 52,
                  borderBottom: "1px solid var(--border)",
                  display: "flex",
                  alignItems: "center",
                  padding: "0 16px",
                  flexShrink: 0,
                }}
              >
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    fontFamily: "var(--font-mono)",
                    letterSpacing: "0.12em",
                    color: "var(--text-muted)",
                  }}
                >
                  {t("gantt.mission")}
                </span>
              </div>

              {/* Groups */}
              <div style={{ overflowY: "hidden", flex: 1 }}>
                {groups.map((group) => {
                  const key = group.project
                    ? String(group.project.id)
                    : "__none__";
                  const isCollapsed = collapsed.has(key);
                  return (
                    <div key={key}>
                      {/* Group header */}
                      <div
                        style={{
                          height: ROW_H,
                          display: "flex",
                          alignItems: "center",
                          padding: "0 12px",
                          gap: 8,
                          background: "var(--bg-elevated)",
                          borderBottom: "1px solid var(--border)",
                          borderTop: "1px solid rgba(99,102,241,0.1)",
                          cursor: "pointer",
                          userSelect: "none",
                        }}
                        onClick={() =>
                          setCollapsed((prev) => {
                            const next = new Set(prev);
                            if (next.has(key)) {
                              next.delete(key);
                            } else {
                              next.add(key);
                            }
                            return next;
                          })
                        }
                      >
                        <span
                          className={`collapse-btn${isCollapsed ? "" : " open"}`}
                          style={{
                            fontSize: 13,
                            color: "var(--accent)",
                            flexShrink: 0,
                          }}
                        >
                          ▶
                        </span>
                        <div
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            background: "var(--accent)",
                            boxShadow: "0 0 6px var(--accent-glow)",
                            flexShrink: 0,
                          }}
                        />
                        <span
                          style={{
                            fontSize: 15,
                            fontWeight: 700,
                            color: "var(--text-primary)",
                            fontFamily: "var(--font-mono)",
                            letterSpacing: "0.06em",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {group.projectName}
                        </span>
                        <span
                          style={{
                            marginLeft: "auto",
                            fontSize: 14,
                            color: "var(--text-muted)",
                            fontFamily: "var(--font-mono)",
                            flexShrink: 0,
                          }}
                        >
                          {group.rows.length}
                        </span>
                      </div>

                      {/* Task rows */}
                      {!isCollapsed &&
                        group.rows.map((row) => {
                          const isOverdue = !row.task.dueDate
                            ? false
                            : row.endDate < today && row.task.status !== "Done";
                          return (
                            <div
                              key={row.task.id}
                              style={{
                                height: ROW_H,
                                display: "flex",
                                alignItems: "center",
                                paddingInlineStart: 28,
                                paddingInlineEnd: 12,
                                borderBottom: "1px solid var(--border)",
                                background: isOverdue
                                  ? "rgba(239,68,68,0.03)"
                                  : "transparent",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 6,
                                  minWidth: 0,
                                }}
                              >
                                {/* Priority dot */}
                                <div
                                  style={{
                                    width: 6,
                                    height: 6,
                                    borderRadius: "50%",
                                    flexShrink: 0,
                                    background:
                                      row.task.priority === "High"
                                        ? "#ef4444"
                                        : row.task.priority === "Medium"
                                          ? "#f59e0b"
                                          : "#10b981",
                                  }}
                                />
                                <span
                                  style={{
                                    fontSize: 15,
                                    color: isOverdue
                                      ? "#ef4444"
                                      : "var(--text-secondary)",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                    fontFamily: "var(--font-mono)",
                                    letterSpacing: "0.02em",
                                  }}
                                  title={row.task.title}
                                >
                                  {row.task.title}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ── Right scrollable timeline ── */}
            <div
              ref={scrollRef}
              style={{
                flex: 1,
                overflowX: "auto",
                overflowY: "hidden",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div
                style={{
                  minWidth: totalWidth,
                  display: "flex",
                  flexDirection: "column",
                  height: "100%",
                }}
              >
                {/* ── Timeline header ── */}
                <div
                  style={{
                    height: 52,
                    borderBottom: "1px solid var(--border)",
                    background: "var(--bg-elevated)",
                    position: "sticky",
                    top: 0,
                    zIndex: 5,
                    display: "flex",
                    flexShrink: 0,
                  }}
                >
                  {/* Month labels row */}
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      right: 0,
                      height: 22,
                      display: "flex",
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    {headerCols
                      .filter((c, i) => c.isMonth || i === 0)
                      .map((c, idx, arr) => {
                        const nextIdx =
                          idx + 1 < arr.length ? arr[idx + 1] : null;
                        const startI = headerCols.findIndex(
                          (x) => x.date.getTime() === c.date.getTime(),
                        );
                        const endI = nextIdx
                          ? headerCols.findIndex(
                              (x) =>
                                x.date.getTime() === nextIdx.date.getTime(),
                            )
                          : headerCols.length;
                        const w = (endI - startI) * dayPx;
                        return (
                          <div
                            key={c.date.getTime()}
                            style={{
                              width: w,
                              flexShrink: 0,
                              display: "flex",
                              alignItems: "center",
                              padding: "0 8px",
                              borderRight: "1px solid var(--border)",
                            }}
                          >
                            <span
                              style={{
                                fontSize: 13,
                                fontWeight: 700,
                                fontFamily: "var(--font-mono)",
                                letterSpacing: "0.12em",
                                color: "var(--accent)",
                                textTransform: "uppercase",
                              }}
                            >
                              {fmtMonth(c.date)}
                            </span>
                          </div>
                        );
                      })}
                  </div>

                  {/* Day labels row */}
                  <div
                    style={{
                      position: "absolute",
                      bottom: 0,
                      left: 0,
                      right: 0,
                      height: 30,
                      display: "flex",
                    }}
                  >
                    {headerCols.map((c, i) => {
                      const isToday = c.date.getTime() === today.getTime();
                      const showLabel =
                        zoom === "week" ||
                        (zoom === "month" &&
                          (c.date.getDate() % 5 === 1 || c.isSunday)) ||
                        (zoom === "quarter" && c.date.getDate() === 1);
                      return (
                        <div
                          key={i}
                          style={{
                            width: dayPx,
                            flexShrink: 0,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            borderRight: c.isSunday
                              ? "1px solid var(--border)"
                              : "none",
                            background: isToday
                              ? "rgba(239,68,68,0.12)"
                              : "transparent",
                          }}
                        >
                          {showLabel && (
                            <span
                              style={{
                                fontSize: 13,
                                fontFamily: "var(--font-mono)",
                                color: isToday
                                  ? "#ef4444"
                                  : c.isSunday
                                    ? "var(--text-secondary)"
                                    : "var(--text-muted)",
                                fontWeight: isToday ? 700 : 400,
                                letterSpacing: "0.06em",
                                userSelect: "none",
                              }}
                            >
                              {c.label}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ── Grid + bars ── */}
                <div
                  style={{
                    flex: 1,
                    position: "relative",
                    overflowY: "auto",
                    overflowX: "hidden",
                  }}
                >
                  {/* Vertical grid lines */}
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      display: "flex",
                      pointerEvents: "none",
                    }}
                  >
                    {headerCols.map((c, i) => (
                      <div
                        key={i}
                        style={{
                          width: dayPx,
                          flexShrink: 0,
                          borderRight: c.isSunday
                            ? "1px solid var(--border)"
                            : zoom === "week"
                              ? "1px solid rgba(255,255,255,0.025)"
                              : "none",
                        }}
                      />
                    ))}
                  </div>

                  {/* Today line */}
                  {todayPx >= 0 && todayPx <= totalWidth && (
                    <div
                      style={{
                        position: "absolute",
                        ...(isRTL ? { right: todayPx } : { left: todayPx }),
                        top: 0,
                        bottom: 0,
                        left: todayPx,
                        width: 2,
                        background: "#ef4444",
                        zIndex: 4,
                        pointerEvents: "none",
                        animation: "todayPulse 2.5s ease-in-out infinite",
                      }}
                    />
                  )}

                  {/* Groups & rows */}
                  {groups.map((group) => {
                    const key = group.project
                      ? String(group.project.id)
                      : "__none__";
                    const isCollapsed = collapsed.has(key);
                    return (
                      <div key={key}>
                        {/* Group header stripe */}
                        <div
                          style={{
                            height: ROW_H,
                            display: "flex",
                            alignItems: "center",
                            background: "rgba(99,102,241,0.04)",
                            borderBottom: "1px solid var(--border)",
                            borderTop: "1px solid rgba(99,102,241,0.1)",
                          }}
                        >
                          {/* completion bar across the group header */}
                          {(() => {
                            const done = group.rows.filter(
                              (r) => r.task.status === "Done",
                            ).length;
                            const pct =
                              group.rows.length > 0
                                ? (done / group.rows.length) * 100
                                : 0;
                            return (
                              <div
                                style={{
                                  position: "absolute",
                                  [isRTL ? "right" : "left"]: 0,
                                  height: 2,
                                  bottom: 0,
                                  width: `${pct}%`,
                                  maxWidth: totalWidth,
                                  background: isRTL
                                    ? "linear-gradient(270deg, #10b981, transparent)"
                                    : "linear-gradient(90deg, #10b981, transparent)",
                                  pointerEvents: "none",
                                }}
                              />
                            );
                          })()}
                        </div>

                        {/* Task rows */}
                        {!isCollapsed &&
                          group.rows.map((row, ri) => {
                            const sc = STATUS_COLOR[row.task.status];
                            const isOverdue = !row.task.dueDate
                              ? false
                              : row.endDate < today &&
                                row.task.status !== "Done";
                            const delayMs = ri * 40;
                            return (
                              <div
                                key={row.task.id}
                                style={{
                                  height: ROW_H,
                                  position: "relative",
                                  borderBottom: "1px solid var(--border)",
                                  background: isOverdue
                                    ? "rgba(239,68,68,0.025)"
                                    : "transparent",
                                }}
                              >
                                {/* Bar */}
                                <div
                                  className="gantt-bar"
                                  onMouseEnter={(e) => {
                                    setTooltip({
                                      row,
                                      x: e.clientX,
                                      y: e.clientY,
                                    });
                                  }}
                                  onMouseMove={(e) => {
                                    setTooltip({
                                      row,
                                      x: e.clientX,
                                      y: e.clientY,
                                    });
                                  }}
                                  onMouseLeave={() => setTooltip(null)}
                                  style={{
                                    position: "absolute",
                                    top: "50%",
                                    transform: "translateY(-50%)",
                                    [isRTL ? "right" : "left"]: row.startPx,
                                    width: Math.max(row.widthPx, dayPx * 0.8),
                                    height: 22,
                                    borderRadius: 6,
                                    background: isOverdue
                                      ? "transparent"
                                      : sc.bar,
                                    backgroundImage: isOverdue
                                      ? "none"
                                      : PRIORITY_STRIPE[row.task.priority],
                                    border: isOverdue
                                      ? `1.5px dashed rgba(239,68,68,0.7)`
                                      : `1px solid ${sc.glow}`,
                                    boxShadow: isOverdue
                                      ? "none"
                                      : `0 2px 8px ${sc.glow}, inset 0 1px 0 rgba(255,255,255,0.1)`,
                                    animationDelay: `${delayMs}ms`,
                                    display: "flex",
                                    alignItems: "center",
                                    padding: "0 6px",
                                    overflow: "hidden",
                                    minWidth: 8,
                                  }}
                                >
                                  {/* Completion fill overlay for Done tasks */}
                                  {row.task.status === "Done" && (
                                    <div
                                      style={{
                                        position: "absolute",
                                        inset: 0,
                                        borderRadius: 6,
                                        background: "rgba(255,255,255,0.08)",
                                        pointerEvents: "none",
                                      }}
                                    />
                                  )}
                                  {/* Bar label */}
                                  {row.widthPx > dayPx * 1.5 && (
                                    <span
                                      style={{
                                        fontSize: 13,
                                        fontFamily: "var(--font-mono)",
                                        color: isOverdue
                                          ? "#ef4444"
                                          : "rgba(255,255,255,0.85)",
                                        whiteSpace: "nowrap",
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        letterSpacing: "0.04em",
                                        fontWeight: 600,
                                        pointerEvents: "none",
                                        position: "relative",
                                        zIndex: 1,
                                      }}
                                    >
                                      {row.task.title}
                                    </span>
                                  )}
                                </div>

                                {/* Due-date diamond marker */}
                                {row.task.dueDate && (
                                  <div
                                    style={{
                                      position: "absolute",
                                      top: "50%",
                                      [isRTL ? "right" : "left"]:
                                        row.startPx + row.widthPx - 5,
                                      width: 10,
                                      height: 10,
                                      transform:
                                        "translateY(-50%) rotate(45deg)",
                                      background: isOverdue
                                        ? "#ef4444"
                                        : sc.bar,
                                      boxShadow: isOverdue
                                        ? "0 0 8px #ef4444"
                                        : `0 0 6px ${sc.glow}`,
                                      borderRadius: 2,
                                      zIndex: 2,
                                      pointerEvents: "none",
                                    }}
                                  />
                                )}
                              </div>
                            );
                          })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── TOOLTIP ── */}
      {tooltip && (
        <div
          style={{
            position: "fixed",
            left: Math.max(
              10,
              tooltip.x + 15 + 260 > window.innerWidth
                ? tooltip.x - 275
                : tooltip.x + 15
            ),
            top: Math.max(10, Math.min(tooltip.y - 50, window.innerHeight - 180)),
            zIndex: 200,
            background: "var(--bg-elevated)",
            border: `1px solid ${STATUS_COLOR[tooltip.row.task.status].glow}`,
            borderRadius: 10,
            padding: "12px 14px",
            boxShadow: `0 12px 40px rgba(0,0,0,0.5), 0 0 0 1px ${STATUS_COLOR[tooltip.row.task.status].glow}`,
            pointerEvents: "none",
            minWidth: 220,
            maxWidth: 260,
            animation: "fadeIn 0.15s ease",
          }}
        >
          <div
            style={{
              fontSize: 13,
              fontFamily: "var(--font-mono)",
              color: STATUS_COLOR[tooltip.row.task.status].bar,
              letterSpacing: "0.12em",
              marginBottom: 4,
            }}
          >
            {statusT[tooltip.row.task.status] ??
              STATUS_COLOR[tooltip.row.task.status].label}
            {" · "}
            {tooltip.row.task.priority.toUpperCase()}
          </div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 700,
              color: "var(--text-primary)",
              marginBottom: 8,
              lineHeight: 1.3,
            }}
          >
            {tooltip.row.task.title}
          </div>
          {tooltip.row.task.description && (
            <div
              style={{
                fontSize: 15,
                color: "var(--text-muted)",
                marginBottom: 8,
                lineHeight: 1.5,
                fontFamily: "var(--font-mono)",
              }}
            >
              {tooltip.row.task.description.slice(0, 80)}
              {tooltip.row.task.description.length > 80 ? "…" : ""}
            </div>
          )}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "4px 12px",
            }}
          >
            {[
              { label: "START", value: fmtDate(tooltip.row.startDate) },
              {
                label: "DUE",
                value: tooltip.row.task.dueDate
                  ? fmtDate(tooltip.row.endDate)
                  : "—",
              },
              {
                label: "PROJECT",
                value: tooltip.row.task.projectName ?? "None",
              },
            ].map((r) => (
              <div
                key={r.label}
                style={{
                  gridColumn: r.label === "PROJECT" ? "span 2" : "span 1",
                }}
              >
                <div
                  style={{
                    fontSize: 12,
                    fontFamily: "var(--font-mono)",
                    color: "var(--text-muted)",
                    letterSpacing: "0.1em",
                  }}
                >
                  {r.label}
                </div>
                <div
                  style={{
                    fontSize: 15,
                    fontWeight: 600,
                    color: "var(--text-secondary)",
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  {r.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
