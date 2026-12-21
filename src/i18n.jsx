import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { C } from "./core";
import { applyDocumentLang, detectLang, persistLang, translate } from "./i18n.js";

const I18nContext = createContext(null);

function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const initial = detectLang();
    applyDocumentLang(initial);
    return initial;
  });

  useEffect(() => {
    persistLang(lang);
    applyDocumentLang(lang);
  }, [lang]);

  const setLang = useCallback((next) => {
    const code = next === "de" ? "de" : "en";
    persistLang(code);
    applyDocumentLang(code);
    setLangState(code);
  }, []);

  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

function useI18n() {
  const ctx = useContext(I18nContext);
  if (ctx) return ctx;
  const lang = detectLang();
  return {
    lang,
    setLang() {},
    t: (key, vars) => translate(lang, key, vars),
  };
}

function LangToggle() {
  const { lang, setLang, t } = useI18n();
  const item = (code) => ({
    background: lang === code ? C.teal : "transparent",
    color: lang === code ? "#06120f" : C.gray,
    border: "none",
    padding: "7px 8px",
    minWidth: 36,
    minHeight: 32,
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.08em",
    cursor: "pointer",
    fontFamily: "inherit",
    lineHeight: 1,
  });
  return (
    <div
      role="group"
      aria-label={t("lang.switch")}
      style={{
        display: "inline-flex",
        borderRadius: 999,
        overflow: "hidden",
        border: "1px solid rgba(255,255,255,0.22)",
        background: "rgba(92,200,184,0.12)",
        flexShrink: 0,
      }}
    >
      <button type="button" aria-pressed={lang === "de"} onClick={() => setLang("de")} style={item("de")}>DE</button>
      <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")} style={item("en")}>EN</button>
    </div>
  );
}

export { I18nProvider, useI18n, LangToggle };
