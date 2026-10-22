import { useEffect, useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { tasksApi, projectsApi } from "../api/endpoints";
import { useLanguage } from "../context/LanguageContext";
import NavBar from "../components/NavBar";
import type { Task, Project } from "../types";

const COLORS = ["var(--accent)", "var(--cyan)", "var(--green)"];

export default function AnalyticsPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const { t } = useLanguage();

  useEffect(() => {
    Promise.all([tasksApi.getAll(), projectsApi.getAll()])
      .then(([tasksData, projectsData]) => {
        setTasks(tasksData);
        setProjects(projectsData);
      })
      .finally(() => setLoading(false));
  }, []);

  const analytics = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === "Done").length;
    const inProgress = tasks.filter((t) => t.status === "InProgress").length;
    const todo = tasks.filter((t) => t.status === "Todo").length;
    const high = tasks.filter((t) => t.priority === "High" && t.status !== "Done").length;
    const completion = total > 0 ? Math.round((done / total) * 100) : 0;

    const statusData = [
      { name: "Todo", value: todo },
      { name: "In Progress", value: inProgress },
      { name: "Done", value: done },
    ];

    const priorityData = [
      { name: "Low", value: tasks.filter((t) => t.priority === "Low").length },
      { name: "Medium", value: tasks.filter((t) => t.priority === "Medium").length },
      { name: "High", value: tasks.filter((t) => t.priority === "High").length },
    ];

    const projectData = projects.map((project) => ({
      name: project.name,
      tasks: tasks.filter((task) => task.projectId === project.id).length,
      done: tasks.filter((task) => task.projectId === project.id && task.status === "Done").length,
    }));

    return { total, done, inProgress, todo, high, completion, statusData, priorityData, projectData };
  }, [tasks, projects]);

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
          {t('analytics.loading')}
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
      <NavBar onOpenAI={() => {}} />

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
              {t("analytics.subtitle")}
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
              {t("analytics.title")}
            </h1>
          </div>
        </div>

        {/* KPI Cards */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 16,
            marginBottom: "1.5rem",
          }}
        >
          <StatCard
            title={t("analytics.totalMissions")}
            value={analytics.total}
            color="var(--text-primary)"
            accent="var(--accent)"
          />
          <StatCard
            title={t("analytics.completed")}
            value={analytics.done}
            color="var(--green)"
            accent="var(--green)"
          />
          <StatCard
            title={t("analytics.active")}
            value={analytics.inProgress}
            color="var(--cyan)"
            accent="var(--cyan)"
          />
          <StatCard
            title={t("analytics.highPriority")}
            value={analytics.high}
            color="var(--red)"
            accent="var(--red)"
          />
          <StatCard
            title={t("analytics.completion")}
            value={`${analytics.completion}%`}
            color="var(--accent)"
            accent="var(--accent)"
          />
        </div>

        {/* Completion Progress */}
        <div style={{ ...panelStyle, marginBottom: "1.5rem" }}>
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 2,
              background: "linear-gradient(90deg, var(--accent), transparent)",
            }}
          />
          <div style={panelTitleStyle}>{t("analytics.overallCompletion")}</div>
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
                width: `${analytics.completion}%`,
                height: "100%",
                background: "linear-gradient(90deg, var(--accent), #10b981)",
                borderRadius: 99,
                transition: "width 0.6s ease",
                boxShadow: "0 0 8px rgba(99,102,241,0.5)",
              }}
            />
          </div>
          <div
            style={{
              marginTop: 10,
              display: "flex",
              justifyContent: "space-between",
              color: "var(--text-muted)",
              fontFamily: "var(--font-mono)",
              fontSize: 14,
            }}
          >
            <span>
              {analytics.done}/{analytics.total} complete
            </span>
            <span>{analytics.completion}%</span>
          </div>
        </div>

        {/* Charts */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))",
            gap: 16,
            marginTop: "1.5rem",
          }}
        >
          <div style={panelStyle}>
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
            <div style={panelTitleStyle}>{t("analytics.tasksByStatus")}</div>
            <div style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.statusData}
                    dataKey="value"
                    nameKey="name"
                    outerRadius={90}
                    label
                  >
                    {analytics.statusData.map((_, index) => (
                      <Cell key={index} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "var(--bg-surface)",
                      borderColor: "var(--border)",
                      borderRadius: 8,
                      color: "var(--text-primary)",
                      fontFamily: "var(--font-mono)",
                      fontSize: 15,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div style={panelStyle}>
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 2,
                background: "linear-gradient(90deg, var(--cyan), transparent)",
              }}
            />
            <div style={panelTitleStyle}>{t("analytics.tasksByPriority")}</div>
            <div style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.priorityData}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    stroke="var(--text-muted)"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    tickLine={false}
                  />
                  <YAxis
                    stroke="var(--text-muted)"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--bg-surface)",
                      borderColor: "var(--border)",
                      borderRadius: 8,
                      color: "var(--text-primary)",
                      fontFamily: "var(--font-mono)",
                      fontSize: 15,
                    }}
                    cursor={{ fill: "rgba(255,255,255,0.03)" }}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {analytics.priorityData.map((entry, index) => {
                      let color = "var(--accent)";
                      if (entry.name === "Low") color = "var(--green)";
                      else if (entry.name === "Medium") color = "var(--amber)";
                      else if (entry.name === "High") color = "var(--red)";
                      return <Cell key={`cell-${index}`} fill={color} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div style={{ ...panelStyle, gridColumn: "1 / -1" }}>
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 2,
                background: "linear-gradient(90deg, var(--green), transparent)",
              }}
            />
            <div style={panelTitleStyle}>
              {t("analytics.projectPerformance")}
            </div>
            <div style={{ height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.projectData}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    stroke="var(--text-muted)"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    tickLine={false}
                  />
                  <YAxis
                    stroke="var(--text-muted)"
                    fontSize={11}
                    fontFamily="var(--font-mono)"
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--bg-surface)",
                      borderColor: "var(--border)",
                      borderRadius: 8,
                      color: "var(--text-primary)",
                      fontFamily: "var(--font-mono)",
                      fontSize: 15,
                    }}
                    cursor={{ fill: "rgba(255,255,255,0.03)" }}
                  />
                  <Bar
                    dataKey="tasks"
                    name="Tasks"
                    fill="var(--cyan)"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="done"
                    name="Done"
                    fill="var(--green)"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function StatCard({
  title,
  value,
  color = "var(--text-primary)",
  accent = "var(--accent)",
}: {
  title: string;
  value: string | number;
  color?: string;
  accent?: string;
}) {
  return (
    <div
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
        {title}
      </div>
      <div
        style={{
          fontSize: 28,
          fontWeight: 700,
          color: color,
          lineHeight: 1,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value}
      </div>
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 2,
          background: `linear-gradient(90deg, ${accent}40, transparent)`,
        }}
      />
    </div>
  );
}

const panelStyle: React.CSSProperties = {
  background: "var(--bg-surface)",
  border: "1px solid var(--border)",
  borderRadius: "var(--radius-lg)",
  padding: "1.5rem",
  boxShadow: "0 20px 50px rgba(0,0,0,0.18)",
  position: "relative",
  overflow: "hidden",
};

const panelTitleStyle: React.CSSProperties = {
  fontSize: 15,
  fontWeight: 700,
  fontFamily: "var(--font-mono)",
  letterSpacing: "0.14em",
  color: "var(--text-secondary)",
  textTransform: "uppercase",
  marginBottom: 20,
};