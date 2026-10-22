import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";
import translations, { type Lang } from "../i18n/translations";

interface LanguageContextType {
  lang: Lang;
  isRTL: boolean;
  toggle: () => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    const saved = localStorage.getItem("lang");
    return (saved === "ar" ? "ar" : "en") as Lang;
  });

  const isRTL = lang === "ar";

  // Apply dir and font on mount and when lang changes
  useEffect(() => {
    document.documentElement.dir = isRTL ? "rtl" : "ltr";
    document.documentElement.lang = lang;

    // Inject Cairo font if Arabic
    if (isRTL) {
      if (!document.getElementById("cairo-font-link")) {
        const link = document.createElement("link");
        link.id = "cairo-font-link";
        link.rel = "stylesheet";
        link.href = "https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap";
        document.head.appendChild(link);
      }
      document.documentElement.classList.add("rtl");
    } else {
      document.documentElement.classList.remove("rtl");
    }
  }, [lang, isRTL]);

  const toggle = useCallback(() => {
    setLang(prev => {
      const next = prev === "en" ? "ar" : "en";
      localStorage.setItem("lang", next);
      return next;
    });
  }, []);

  const t = useCallback(
    (key: string): string => {
      return translations[lang][key] ?? translations.en[key] ?? key;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, isRTL, toggle, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be inside LanguageProvider");
  return ctx;
}
