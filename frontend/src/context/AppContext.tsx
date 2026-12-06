import React, { createContext, useContext, useEffect, useState } from "react";
import { Language, translations } from "../i18n/translations";

type Theme = "light" | "dark";

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  theme: Theme;
  toggleTheme: () => void;
  isOnline: boolean;
  t: (key: string, fallback?: string) => string;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const LANG_KEY = "kisanslot_lang";
const THEME_KEY = "kisanslot_theme";

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === "hi" ? "hi" : "en";
  });

  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "dark" ? "dark" : "light";
  });

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const setLang = (next: Language) => {
    setLangState(next);
    localStorage.setItem(LANG_KEY, next);
  };

  const toggleLang = () => setLang(lang === "en" ? "hi" : "en");
  const toggleTheme = () => setTheme((prev) => (prev === "light" ? "dark" : "light"));

  const t = (key: string, fallback?: string): string => {
    return translations[lang][key] || translations.en[key] || fallback || key;
  };

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        theme,
        toggleTheme,
        isOnline,
        t,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
