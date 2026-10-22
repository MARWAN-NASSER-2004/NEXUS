import { useLanguage } from "../context/LanguageContext";

export default function LanguageToggle() {
  const { lang, toggle } = useLanguage();

  return (
    <button
      onClick={toggle}
      title={lang === "en" ? "Switch to Arabic" : "التبديل إلى الإنجليزية"}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        padding: "5px 10px",
        borderRadius: 8,
        border: "1px solid var(--border)",
        background: "var(--accent-dim)",
        cursor: "pointer",
        fontSize: 16,
        lineHeight: 1,
        transition: "all 0.2s",
      }}
    >
      {lang === "en" ? "🇸🇦" : "🇺🇸"}
      <span
        style={{
          fontSize: 14,
          fontWeight: 700,
          fontFamily: "var(--font-mono)",
          letterSpacing: "0.06em",
          color: "var(--accent)",
        }}
      >
        {lang === "en" ? "AR" : "EN"}
      </span>
    </button>
  );
}
