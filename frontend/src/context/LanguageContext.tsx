import React, { createContext, useContext, useState } from "react";
import { Language, translations } from "../i18n/translations";

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem("kisanslot_lang");
    return saved === "hi" ? "hi" : "en";
  });

  const setLang = (next: Language) => {
    setLangState(next);
    localStorage.setItem("kisanslot_lang", next);
  };

  const toggleLang = () => setLang(lang === "en" ? "hi" : "en");

  const t = (key: string) => translations[lang][key] || translations.en[key] || key;

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}
