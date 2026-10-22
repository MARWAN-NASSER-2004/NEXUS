import { useState, type FormEvent, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { authApi } from "../api/endpoints";
import ThemeToggle from "../components/ThemeToggle";
import { useLanguage } from "../context/LanguageContext";
import LanguageToggle from "../components/LanguageToggle";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [isRegister, setIsRegister] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [focused, setFocused] = useState<string | null>(null);
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
  const set =
    (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));
  const { t } = useLanguage();

  // Particle canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    let raf: number;
    const W = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    W();
    window.addEventListener("resize", W);

    const particles: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      alpha: number;
      color: string;
    }[] = [];
    const COLORS = ["#6366f1", "#22d3ee", "#10b981", "#f59e0b"];
    for (let i = 0; i < 80; i++) {
      particles.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        size: Math.random() * 1.5 + 0.3,
        alpha: Math.random() * 0.5 + 0.1,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
      });
    }

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle =
          p.color +
          Math.floor(p.alpha * 255)
            .toString(16)
            .padStart(2, "0");
        ctx.fill();
      });
      // Draw connections
      particles.forEach((a, i) => {
        particles.slice(i + 1).forEach((b) => {
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < 100) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(99,102,241,${0.15 * (1 - dist / 100)})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        });
      });
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", W);
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = isRegister
        ? await authApi.register(form)
        : await authApi.login({ email: form.email, password: form.password });
      login(res.token, { fullName: res.fullName, email: res.email });
      navigate("/");
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      setError(
        axiosErr.response?.data?.message || "Connection failed. Check your server.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        overflow: "hidden",
        background: "var(--bg-void)",
      }}
    >
      {/* Theme toggle - top right */}
      <div style={{ position: "absolute", top: 20, right: 20, zIndex: 10, display: "flex", gap: 8 }}>
        <LanguageToggle />
        <ThemeToggle />
      </div>

      {/* Particle bg */}
      <canvas
        ref={canvasRef}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      />

      {/* Radial glow behind card */}
      <div
        style={{
          position: "absolute",
          width: 500,
          height: 500,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />

      {/* Card */}
      <div
        className="fade-up"
        style={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          maxWidth: 420,
          margin: "1rem",
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-xl)",
          padding: "2.5rem 2rem",
          backdropFilter: "blur(20px)",
        }}
      >
        {/* Top accent line */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: "15%",
            right: "15%",
            height: 1,
            background:
              "linear-gradient(90deg, transparent, var(--accent), transparent)",
            borderRadius: 99,
          }}
        />

        {/* Logo */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            marginBottom: "2rem",
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: "var(--accent-dim)",
              border: "1px solid var(--border-glow)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              animation: "pulse-glow 3s ease-in-out infinite",
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#6366f1"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5" />
              <line x1="12" y1="2" x2="12" y2="22" />
              <line x1="2" y1="8.5" x2="22" y2="8.5" />
              <line x1="2" y1="15.5" x2="22" y2="15.5" />
            </svg>
          </div>
          <div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 700,
                letterSpacing: "-0.5px",
                color: "var(--text-primary)",
              }}
            >
              NEXUS
            </div>
            <div
              style={{
                fontSize: 15,
                color: "var(--text-muted)",
                letterSpacing: "0.15em",
                fontFamily: "var(--font-mono)",
              }}
            >
              MISSION CONTROL
            </div>
          </div>
        </div>

        <h1
          style={{
            fontSize: 22,
            fontWeight: 600,
            color: "var(--text-primary)",
            marginBottom: 4,
            letterSpacing: "-0.3px",
          }}
        >
          {isRegister ? t('login.title.register') : t('login.title.login')}
        </h1>
        <p
          style={{
            fontSize: 15,
            color: "var(--text-secondary)",
            marginBottom: "1.75rem",
            fontFamily: "var(--font-mono)",
          }}
        >
          {isRegister ? t('login.sub.register') : t('login.sub.login')}
        </p>

        <form
          onSubmit={handleSubmit}
          style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
        >
          {isRegister && (
            <InputField
              label={t('login.fullName')}
              type="text"
              placeholder={t('login.fullName.placeholder')}
              value={form.fullName}
              onChange={set("fullName")}
              focused={focused === "name"}
              onFocus={() => setFocused("name")}
              onBlur={() => setFocused(null)}
              required
            />
          )}
          <InputField
            label={t('login.email')}
            type="email"
            placeholder="operator@nexus.io"
            value={form.email}
            onChange={set("email")}
            focused={focused === "email"}
            onFocus={() => setFocused("email")}
            onBlur={() => setFocused(null)}
            required
          />

          <div>
            <div
              style={{
                fontSize: 14,
                fontWeight: 600,
                letterSpacing: "0.12em",
                color: "var(--text-muted)",
                fontFamily: "var(--font-mono)",
                marginBottom: 6,
              }}
            >
              {t('login.password')}
            </div>
            <div style={{ position: "relative" }}>
              <input
                type={showPass ? "text" : "password"}
                placeholder="••••••••••••"
                value={form.password}
                onChange={set("password")}
                onFocus={() => setFocused("pass")}
                onBlur={() => setFocused(null)}
                required
                minLength={6}
                style={{
                  ...inputBase,
                  borderColor:
                    focused === "pass" ? "var(--accent)" : "var(--border)",
                  boxShadow:
                    focused === "pass"
                      ? "0 0 0 3px var(--accent-dim), inset 0 0 20px rgba(99,102,241,0.03)"
                      : "none",
                  paddingRight: 44,
                }}
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                style={{
                  position: "absolute",
                  right: 12,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--text-muted)",
                  fontSize: 18,
                  display: "flex",
                  lineHeight: 1,
                }}
              >
                {showPass ? "○" : "●"}
              </button>
            </div>
          </div>

          {error && (
            <div
              style={{
                padding: "10px 14px",
                background: "rgba(239,68,68,0.08)",
                border: "1px solid rgba(239,68,68,0.25)",
                borderRadius: "var(--radius-md)",
                fontSize: 15,
                color: "#f87171",
                fontFamily: "var(--font-mono)",
              }}
            >
              ⚠ {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: 4,
              padding: "13px",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--border-glow)",
              background: loading ? "var(--accent-dim)" : "var(--accent)",
              color: "#fff",
              fontSize: 16,
              fontWeight: 600,
              cursor: "pointer",
              letterSpacing: "0.05em",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              transition: "all 0.2s",
              boxShadow: loading ? "none" : "0 0 20px var(--accent-glow)",
            }}
          >
            {loading ? (
              <>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  style={{ animation: "spin 0.8s linear infinite" }}
                >
                  <path d="M21 12a9 9 0 11-6.219-8.56" />
                </svg>{" "}
                {t('login.submit.loading')}
              </>
            ) : isRegister ? (
              t('login.submit.register')
            ) : (
              t('login.submit.login')
            )}
          </button>
        </form>

        <div
          style={{
            textAlign: "center",
            marginTop: "1.5rem",
            fontSize: 15,
            color: "var(--text-muted)",
          }}
        >
          {isRegister ? t('login.switch.toLogin') + " " : t('login.switch.toRegister') + " "}
          <button
            onClick={() => {
              setIsRegister((v) => !v);
              setError("");
            }}
            style={{
              background: "none",
              border: "none",
              color: "var(--accent)",
              cursor: "pointer",
              fontWeight: 600,
              fontSize: 15,
              fontFamily: "var(--font-ui)",
            }}
          >
            {isRegister ? t('login.switch.login') : t('login.switch.register')}
          </button>
        </div>

        {/* Bottom accent */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: "25%",
            right: "25%",
            height: 1,
            background:
              "linear-gradient(90deg, transparent, rgba(99,102,241,0.3), transparent)",
          }}
        />
      </div>
    </div>
  );
}

interface InputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  focused: boolean;
}

function InputField({ label, focused, ...props }: InputFieldProps) {
  return (
    <div>
      <div
        style={{
          fontSize: 14,
          fontWeight: 600,
          letterSpacing: "0.12em",
          color: "var(--text-muted)",
          fontFamily: "var(--font-mono)",
          marginBottom: 6,
        }}
      >
        {label}
      </div>
      <input
        style={{
          ...inputBase,
          borderColor: focused ? "var(--accent)" : "var(--border)",
          boxShadow: focused
            ? "0 0 0 3px var(--accent-dim), inset 0 0 20px rgba(99,102,241,0.03)"
            : "none",
        }}
        {...props}
      />
    </div>
  );
}

const inputBase: React.CSSProperties = {
  width: "100%",
  padding: "11px 14px",
  background: "var(--bg-deep)",
  border: "1px solid",
  borderRadius: "var(--radius-md)",
  color: "var(--text-primary)",
  fontSize: 16,
  transition: "all 0.2s",
  letterSpacing: "0.01em",
};
