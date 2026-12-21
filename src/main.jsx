import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { initNative } from './native.js'
import { I18nProvider } from './i18n.jsx'
import { detectLang, translate } from './i18n.js'

initNative()

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, info) {
    console.error("App-Fehler:", error, info);
  }
  render() {
    if (this.state.hasError) {
      const lang = detectLang();
      const t = (key) => translate(lang, key);
      return (
        <div style={{
          minHeight: "100vh", background: "#000", color: "#fff",
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          gap: 16, padding: 24, textAlign: "center", fontFamily: "sans-serif"
        }}>
          <div style={{ fontSize: 40 }}>🎸💥</div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>{t("crash.title")}</div>
          <div style={{ fontSize: 13, color: "#888", maxWidth: 320 }}>
            {t("crash.body")}
          </div>
          <button onClick={() => window.location.reload()} style={{
            background: "#5cc8b8", color: "#000", border: "none", borderRadius: 6,
            padding: "10px 20px", fontSize: 14, fontWeight: 700, cursor: "pointer"
          }}>{t("crash.reload")}</button>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <I18nProvider>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </I18nProvider>
  </React.StrictMode>
)
