import { useTheme } from "../context/ThemeContext";
import { useRef } from "react";

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const btnRef = useRef<HTMLButtonElement>(null);
  const isDark = theme === "dark";

  const handleClick = () => {
    const btn = btnRef.current;
    if (btn) {
      btn.classList.remove("theme-pop");
      void btn.offsetWidth; // force reflow to restart animation
      btn.classList.add("theme-pop");
    }
    toggleTheme();
  };

  return (
    <button
      ref={btnRef}
      onClick={handleClick}
      title={`Switch to ${isDark ? "light" : "dark"} mode`}
      style={{
        position: "relative",
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "6px 12px 6px 8px",
        borderRadius: 99,
        border: "1px solid var(--border-glow)",
        background: "var(--accent-dim)",
        cursor: "pointer",
        overflow: "hidden",
        transition: "all 0.3s ease",
      }}
    >
      {/* Track */}
      <div
        style={{
          width: 36,
          height: 20,
          borderRadius: 99,
          background: isDark ? "rgba(99,102,241,0.3)" : "rgba(79,70,229,0.2)",
          border: "1px solid var(--border-glow)",
          position: "relative",
          flexShrink: 0,
          transition: "background 0.3s",
        }}
      >
        {/* Thumb */}
        <div
          style={{
            position: "absolute",
            top: 2,
            left: isDark ? 2 : 16,
            width: 14,
            height: 14,
            borderRadius: "50%",
            background: "var(--accent)",
            boxShadow: `0 0 8px var(--accent-glow)`,
            transition: "left 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 12,
          }}
        >
          {isDark ? "★" : "●"}
        </div>
      </div>

      {/* Icon + label */}
      <span
        style={{
          fontSize: 16,
          lineHeight: 1,
          transition: "transform 0.3s ease",
        }}
      >
        {isDark ? "🌙" : "☀️"}
      </span>

      <span
        style={{
          fontSize: 14,
          fontFamily: "var(--font-mono)",
          color: "var(--accent)",
          letterSpacing: "0.08em",
          fontWeight: 600,
        }}
      >
        {isDark ? "DARK" : "LIGHT"}
      </span>
    </button>
  );
}
