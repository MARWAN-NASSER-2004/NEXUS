import { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import LanguageToggle from "./LanguageToggle";
import ThemeToggle from "./ThemeToggle";

interface NavBarProps {
  onOpenAI: () => void;
}

const NAV_LINKS = [
  { labelKey: "nav.board", path: "/", icon: "⬡" },
  { labelKey: "nav.projects", path: "/projects", icon: "◈" },
  { labelKey: "nav.analytics", path: "/analytics", icon: "◎" },
  { labelKey: "nav.activity", path: "/activity", icon: "◉" },
  { labelKey: "nav.gantt", path: "/gantt", icon: "▤" },
];

export default function NavBar({ onOpenAI }: NavBarProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useLanguage();

  const [time, setTime] = useState(new Date());
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  // Clock
  useEffect(() => {
    tickRef.current = setInterval(() => setTime(new Date()), 1000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, []);

  // Close dropdowns when clicking outside
  const handleClickOutside = useCallback((e: MouseEvent) => {
    if (
      userMenuRef.current &&
      !userMenuRef.current.contains(e.target as Node)
    ) {
      setUserMenuOpen(false);
    }
    if (
      mobileMenuRef.current &&
      !mobileMenuRef.current.contains(e.target as Node)
    ) {
      setMobileMenuOpen(false);
    }
  }, []);

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [handleClickOutside]);

  const isActive = (path: string) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname.startsWith(path);
  };

  // User initials for avatar
  const initials = user?.fullName
    ? user.fullName
        .split(" ")
        .map((w: string) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "??";

  return (
    <>
      <style>{`
        /* ─── Animations ─── */
        @keyframes nav-ai-shimmer {
          0%   { transform: translateX(-100%); }
          50%  { transform: translateX(100%); }
          100% { transform: translateX(100%); }
        }
        @keyframes nav-ai-ring {
          0%   { transform: scale(1); opacity: 1; }
          100% { transform: scale(2.6); opacity: 0; }
        }
        @keyframes nav-dropdown-in {
          from { opacity: 0; transform: translateY(-8px) scale(0.96); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }

        .nav-ai-btn::before {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(90deg, transparent, rgba(99,102,241,0.18), transparent);
          transform: translateX(-100%);
          animation: nav-ai-shimmer 2.4s ease-in-out infinite;
        }
        .nav-ai-btn:hover .nav-ai-hex { transform: rotate(180deg) scale(1.15); }
        .nav-ai-btn:hover { border-color: #818cf8 !important; box-shadow: 0 0 20px rgba(99,102,241,0.3) !important; }

        /* ─── Nav link styling ─── */
        .nav-link {
          position: relative;
          padding: 7px 14px;
          border-radius: 8px;
          border: 1px solid transparent;
          background: transparent;
          color: var(--text-muted);
          font-size: 13px;
          font-family: var(--font-mono);
          cursor: pointer;
          letter-spacing: 0.08em;
          font-weight: 500;
          transition: all 0.2s ease;
          white-space: nowrap;
        }
        .nav-link:hover {
          color: var(--text-primary);
          background: var(--bg-hover);
          border-color: var(--border);
        }
        .nav-link.active {
          color: var(--accent);
          background: var(--accent-dim);
          border-color: var(--border-glow);
          font-weight: 700;
        }
        .nav-link.active::after {
          content: '';
          position: absolute;
          bottom: -12px;
          left: 50%;
          transform: translateX(-50%);
          width: 18px;
          height: 2px;
          border-radius: 2px;
          background: var(--accent);
          box-shadow: 0 0 8px var(--accent-glow);
        }

        /* ─── Responsive visibility ─── */
        .nav-desktop-links { display: flex; }
        .nav-hamburger-wrap { display: none; }
        .nav-toggles { display: flex; align-items: center; gap: 8px; }
        .nav-clock-wrap { display: flex; }
        .nav-sep { width: 1px; height: 20px; background: var(--border); flex-shrink: 0; }
        .nav-user-name { display: block; }

        /* ≤1100px: hide desktop links, show hamburger */
        @media (max-width: 1100px) {
          .nav-desktop-links { display: none !important; }
          .nav-hamburger-wrap { display: flex !important; }
        }
        /* ≤800px: hide clock */
        @media (max-width: 800px) {
          .nav-clock-wrap { display: none !important; }
        }
        /* ≤700px: hide toggles inline (they go in mobile menu) */
        @media (max-width: 700px) {
          .nav-toggles { display: none !important; }
          .nav-sep-toggles { display: none !important; }
        }
        /* ≤500px: hide user name + subtitle, show only avatar */
        @media (max-width: 500px) {
          .nav-user-name { display: none !important; }
          .nav-subtitle { display: none !important; }
          .nav-brand-text { display: none !important; }
        }

        /* ─── Dropdown panel ─── */
        .nav-dropdown {
          position: absolute;
          top: calc(100% + 8px);
          right: 0;
          background: var(--bg-elevated);
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 6px;
          min-width: 200px;
          z-index: 200;
          box-shadow: 0 16px 48px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.03) inset;
          animation: nav-dropdown-in 0.2s ease;
          backdrop-filter: blur(20px);
        }
        [dir="rtl"] .nav-dropdown {
          right: auto;
          left: 0;
        }
        .nav-dropdown-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 14px;
          color: var(--text-secondary);
          font-family: var(--font-mono);
          font-size: 13px;
          letter-spacing: 0.06em;
          cursor: pointer;
          background: transparent;
          border: none;
          text-align: left;
          width: 100%;
          border-radius: 8px;
          transition: all 0.15s ease;
          font-weight: 500;
        }
        .nav-dropdown-item:hover {
          background: var(--accent-dim);
          color: var(--text-primary);
        }
        .nav-dropdown-item.active {
          color: var(--accent);
          background: var(--accent-dim);
          font-weight: 700;
        }
        .nav-dropdown-item.danger {
          color: #ef4444;
        }
        .nav-dropdown-item.danger:hover {
          background: rgba(239,68,68,0.1);
          color: #f87171;
        }
        .nav-dropdown-divider {
          height: 1px;
          background: var(--border);
          margin: 4px 8px;
        }
        .nav-dropdown-section-label {
          padding: 8px 14px 4px;
          font-size: 10px;
          font-family: var(--font-mono);
          color: var(--text-muted);
          letter-spacing: 0.12em;
          font-weight: 700;
        }

        /* ─── Hamburger animation ─── */
        .nav-hamburger-line {
          display: block;
          width: 18px;
          height: 2px;
          border-radius: 2px;
          background: var(--text-secondary);
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          transform-origin: center;
        }
        .nav-hamburger-open .nav-hamburger-line:nth-child(1) {
          transform: translateY(6px) rotate(45deg);
        }
        .nav-hamburger-open .nav-hamburger-line:nth-child(2) {
          opacity: 0;
          transform: scaleX(0);
        }
        .nav-hamburger-open .nav-hamburger-line:nth-child(3) {
          transform: translateY(-6px) rotate(-45deg);
        }

        /* ─── User button ─── */
        .nav-user-btn {
          display: flex;
          align-items: center;
          gap: 10px;
          background: transparent;
          border: 1px solid transparent;
          cursor: pointer;
          padding: 4px 10px 4px 4px;
          border-radius: 10px;
          transition: all 0.2s ease;
        }
        .nav-user-btn:hover {
          background: var(--bg-hover);
          border-color: var(--border);
        }
        .nav-user-btn.open {
          background: var(--bg-hover);
          border-color: var(--border-glow);
        }
      `}</style>

      <nav
        style={{
          position: "sticky",
          top: 0,
          zIndex: 50,
          background: "var(--bg-navigation, rgba(10,11,16,0.88))",
          borderBottom: "1px solid var(--border)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 20px",
          height: 56,
          gap: 8,
        }}
      >
        {/* ─── LEFT: Brand ─── */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            flexShrink: 0,
            cursor: "pointer",
          }}
          onClick={() => navigate("/")}
        >
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: "var(--accent-dim)",
              border: "1px solid var(--border-glow)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#6366f1"
              strokeWidth="2"
            >
              <polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5" />
              <line x1="12" y1="2" x2="12" y2="22" />
              <line x1="2" y1="8.5" x2="22" y2="8.5" />
            </svg>
          </div>
          <span
            className="nav-brand-text"
            style={{
              fontSize: 17,
              fontWeight: 700,
              letterSpacing: "0.12em",
              color: "var(--text-primary)",
            }}
          >
            NEXUS
          </span>
          <span
            className="nav-subtitle"
            style={{
              fontSize: 12,
              color: "var(--text-muted)",
              fontFamily: "var(--font-mono)",
              paddingLeft: 10,
              borderLeft: "1px solid var(--border)",
              letterSpacing: "0.08em",
            }}
          >
            {t("nav.missionControl")}
          </span>
        </div>

        {/* ─── CENTER: Desktop navigation links ─── */}
        <div
          className="nav-desktop-links"
          style={{
            alignItems: "center",
            gap: 6,
            flex: "0 1 auto",
            overflow: "hidden",
          }}
        >
          {NAV_LINKS.map((nav) => (
            <button
              key={nav.path}
              onClick={() => navigate(nav.path)}
              className={`nav-link${isActive(nav.path) ? " active" : ""}`}
            >
              {t(nav.labelKey).toUpperCase()}
            </button>
          ))}
        </div>

        {/* ─── RIGHT: Controls ─── */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexShrink: 0,
          }}
        >
          {/* Live clock */}
          <div
            className="nav-clock-wrap"
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 13,
              color: "var(--text-muted)",
              letterSpacing: "0.08em",
              alignItems: "center",
              gap: 6,
              padding: "0 8px",
            }}
          >
            <span
              style={{
                width: 5,
                height: 5,
                borderRadius: "50%",
                background: "#10b981",
                display: "inline-block",
                boxShadow: "0 0 8px #10b981",
                animation: "pulse-glow 2s ease-in-out infinite",
                marginRight: 6,
              }}
            />
            {time.toLocaleTimeString("en-GB", { hour12: false })}
          </div>

          {/* Toggles (hidden on small screens, go into mobile menu) */}
          <div className="nav-toggles nav-sep-toggles">
            <div className="nav-sep" />
            <LanguageToggle />
            <ThemeToggle />
          </div>

          <div className="nav-sep" />

          {/* AI Button */}
          <button
            onClick={onOpenAI}
            className="nav-ai-btn"
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "0 14px",
              height: 34,
              borderRadius: 9,
              border: "1px solid rgba(99,102,241,0.4)",
              background: "var(--accent-dim)",
              color: "#818cf8",
              fontSize: 12,
              fontFamily: "var(--font-mono)",
              fontWeight: 700,
              letterSpacing: "0.1em",
              cursor: "pointer",
              overflow: "hidden",
              flexShrink: 0,
            }}
          >
            <span
              className="nav-ai-hex"
              style={{
                fontSize: 14,
                display: "inline-block",
                transition: "transform 0.4s ease",
              }}
            >
              ⬡
            </span>
            AI
            <span style={{ position: "relative", width: 6, height: 6 }}>
              <span
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: "50%",
                  background: "#6366f1",
                }}
              />
              <span
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: "50%",
                  border: "1.5px solid #6366f1",
                  animation: "nav-ai-ring 1.8s ease-out infinite",
                }}
              />
            </span>
          </button>

          <div className="nav-sep" />

          {/* ─── User dropdown ─── */}
          <div ref={userMenuRef} style={{ position: "relative" }}>
            <button
              onClick={() => {
                setUserMenuOpen((p) => !p);
                setMobileMenuOpen(false);
              }}
              className={`nav-user-btn${userMenuOpen ? " open" : ""}`}
            >
              {/* Avatar */}
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background:
                    "linear-gradient(135deg, #6366f1 0%, #818cf8 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#fff",
                  fontSize: 12,
                  fontWeight: 700,
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.05em",
                  flexShrink: 0,
                }}
              >
                {initials}
              </div>
              <div className="nav-user-name" style={{ textAlign: "left" }}>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: "var(--text-primary)",
                    lineHeight: 1.2,
                    whiteSpace: "nowrap",
                  }}
                >
                  {user?.fullName}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: "var(--text-muted)",
                    fontFamily: "var(--font-mono)",
                    letterSpacing: "0.08em",
                  }}
                >
                  {t("nav.operator")}
                </div>
              </div>
              <svg
                className="nav-user-name"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--text-muted)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  transform: userMenuOpen ? "rotate(180deg)" : "rotate(0deg)",
                  transition: "transform 0.25s ease",
                  flexShrink: 0,
                }}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {userMenuOpen && (
              <div className="nav-dropdown">
                {/* User info header */}
                <div
                  style={{
                    padding: "10px 14px 8px",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      background:
                        "linear-gradient(135deg, #6366f1 0%, #818cf8 100%)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#fff",
                      fontSize: 13,
                      fontWeight: 700,
                      fontFamily: "var(--font-mono)",
                      flexShrink: 0,
                    }}
                  >
                    {initials}
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: "var(--text-primary)",
                      }}
                    >
                      {user?.fullName}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: "var(--text-muted)",
                        fontFamily: "var(--font-mono)",
                      }}
                    >
                      {t("nav.operator")}
                    </div>
                  </div>
                </div>
                <div className="nav-dropdown-divider" />
                <button
                  onClick={() => {
                    logout();
                    setUserMenuOpen(false);
                  }}
                  className="nav-dropdown-item danger"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  {t("nav.logout")}
                </button>
              </div>
            )}
          </div>

          {/* ─── Mobile hamburger ─── */}
          <div
            ref={mobileMenuRef}
            className="nav-hamburger-wrap"
            style={{ position: "relative" }}
          >
            <button
              onClick={() => {
                setMobileMenuOpen((p) => !p);
                setUserMenuOpen(false);
              }}
              className={mobileMenuOpen ? "nav-hamburger-open" : ""}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
                width: 36,
                height: 36,
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: mobileMenuOpen
                  ? "var(--accent-dim)"
                  : "transparent",
                cursor: "pointer",
                padding: 0,
                transition: "all 0.2s ease",
              }}
            >
              <span className="nav-hamburger-line" />
              <span className="nav-hamburger-line" />
              <span className="nav-hamburger-line" />
            </button>

            {mobileMenuOpen && (
              <div
                className="nav-dropdown"
                style={{
                  minWidth: 240,
                }}
              >
                {/* Navigation section */}
                <div className="nav-dropdown-section-label">NAVIGATION</div>
                {NAV_LINKS.map((nav) => (
                  <button
                    key={nav.path}
                    onClick={() => {
                      navigate(nav.path);
                      setMobileMenuOpen(false);
                    }}
                    className={`nav-dropdown-item${isActive(nav.path) ? " active" : ""}`}
                  >
                    <span
                      style={{
                        fontSize: 14,
                        width: 18,
                        textAlign: "center",
                        opacity: 0.7,
                      }}
                    >
                      {nav.icon}
                    </span>
                    {t(nav.labelKey).toUpperCase()}
                  </button>
                ))}

                {/* Settings section — visible only when toggles are hidden */}
                <div className="nav-dropdown-divider" />
                <div className="nav-dropdown-section-label">SETTINGS</div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "8px 14px",
                  }}
                >
                  <LanguageToggle />
                  <ThemeToggle />
                </div>
              </div>
            )}
          </div>
        </div>
      </nav>
    </>
  );
}
