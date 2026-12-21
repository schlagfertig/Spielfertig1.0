import { C, getLogo } from "./core";
import { BrandWordmark, LiveMark, SealLine } from "./ui";
import { LangToggle, useI18n } from "./i18n.jsx";

export const LEGAL = {
  name: "Thomas Schuster",
  street: "Mittleres Höfle 10",
  zip: "86916",
  city: "Kaufering",
  country: "Deutschland",
  email: "thomas-schuster83@gmx.de",
  brand: "SCHLAGFERTIG‽ Live",
  studio: "SCHLAGFERTIG‽",
  site: "https://spielfertig7.vercel.app",
};

function addressLines(t) {
  const lines = [LEGAL.name];
  if (LEGAL.street) lines.push(LEGAL.street);
  const city = [LEGAL.zip, LEGAL.city].filter(Boolean).join(" ");
  if (city) lines.push(city);
  if (LEGAL.country) lines.push(t("legal.country"));
  if (!LEGAL.street || !LEGAL.city) lines.push(t("legal.addressPending"));
  return lines;
}

const LEGAL_RETURN_KEY = "sf_legal_return";
const pageStartedAt = Date.now();

export function stageLegalReturn(bandId, tab) {
  if (bandId == null || bandId === "") return;
  try {
    sessionStorage.setItem(LEGAL_RETURN_KEY, JSON.stringify({ bandId: String(bandId), tab: tab || "", at: Date.now() }));
  } catch (_) {}
}

export function takeLegalReturn() {
  let raw = "";
  try { raw = sessionStorage.getItem(LEGAL_RETURN_KEY) || ""; } catch (_) { return null; }
  if (!raw) return null;
  let parsed = null;
  try { parsed = JSON.parse(raw); } catch (_) { parsed = { bandId: raw, tab: "" }; }
  if (!parsed || parsed.bandId == null || parsed.bandId === "") return null;
  if (parsed.at && parsed.at >= pageStartedAt) return null;
  try { sessionStorage.removeItem(LEGAL_RETURN_KEY); } catch (_) {}
  return { bandId: String(parsed.bandId), tab: parsed.tab || "" };
}

export function LegalLinks({ dim, tone, returnBandId, returnTab }) {
  const { t } = useI18n();
  let color = C.grayDim;
  if (tone === "band") color = C.bg === "#f4f4f2" ? "#5c636a" : "#9aa0a6";
  else if (dim) color = "#9aa0a6";
  const onClick = (e) => {
    if (returnBandId == null || returnBandId === "") return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    stageLegalReturn(returnBandId, returnTab);
  };
  const link = (page, label) => (
    <a href={"?legal=" + page} onClick={onClick} style={{ color, textDecoration:"none", letterSpacing:"0.08em" }}>{label}</a>
  );
  return (
    <div style={{ display:"flex", gap:14, justifyContent:"center", flexWrap:"wrap", fontSize:10, textTransform:"uppercase" }}>
      {link("impressum", t("legal.imprint"))}
      <span style={{ color }}>·</span>
      {link("datenschutz", t("legal.privacy"))}
    </div>
  );
}

function H({ children }) {
  return (
    <h2 style={{ color:C.teal, fontSize:12, fontWeight:700, letterSpacing:"0.12em", textTransform:"uppercase", margin:"22px 0 8px" }}>{children}</h2>
  );
}
function P({ children }) {
  return <p style={{ color:C.gray, fontSize:14, lineHeight:1.65, margin:"0 0 10px" }}>{children}</p>;
}

function Impressum() {
  const { t } = useI18n();
  return (
    <>
      <H>{t("legal.im.h1")}</H>
      <P>
        {addressLines(t).map((l,i)=><span key={i}>{l}<br/></span>)}
      </P>
      <H>{t("legal.contact")}</H>
      <P>
        {t("legal.email", { email: "" })}<a href={"mailto:"+LEGAL.email} style={{ color:C.teal }}>{LEGAL.email}</a>
      </P>
      <H>{t("legal.im.h2")}</H>
      <P>{LEGAL.name}, {LEGAL.studio}</P>
      <H>{t("legal.im.h3")}</H>
      <P>{t("legal.im.p3", { brand: LEGAL.brand, name: LEGAL.name, studio: LEGAL.studio })}</P>
      <H>{t("legal.im.h4")}</H>
      <P>
        {t("legal.im.p4").split("ec.europa.eu/consumers/odr")[0]}
        <a href="https://ec.europa.eu/consumers/odr" style={{ color:C.teal }} target="_blank" rel="noreferrer">ec.europa.eu/consumers/odr</a>
        {t("legal.im.p4").split("ec.europa.eu/consumers/odr")[1]}
      </P>
      <H>{t("legal.im.h5")}</H>
      <P>{t("legal.im.p5")}</P>
    </>
  );
}

function MailLine({ t }) {
  return <P>{t("legal.email", { email: "" })}<a href={"mailto:"+LEGAL.email} style={{ color:C.teal }}>{LEGAL.email}</a></P>;
}

function Datenschutz() {
  const { t } = useI18n();
  return (
    <>
      <P>{t("legal.updated")}</P>
      <H>{t("legal.pr.h1")}</H>
      <P>
        {addressLines(t).map((l,i)=><span key={i}>{l}<br/></span>)}
      </P>
      <MailLine t={t}/>
      <H>{t("legal.pr.h2")}</H>
      <P>{t("legal.pr.p2a")}</P>
      <P>{t("legal.pr.p2b")}</P>
      <P>{t("legal.pr.p2c")}</P>
      <P>{t("legal.pr.p2d")}</P>
      <H>{t("legal.pr.h3")}</H>
      <P>{t("legal.pr.p3a")}</P>
      <P>{t("legal.pr.p3b")}</P>
      <P>{t("legal.pr.p3c")}</P>
      <H>{t("legal.pr.h4")}</H>
      <P>{t("legal.pr.p4")}</P>
      <H>{t("legal.pr.h5")}</H>
      <P>{t("legal.pr.p5a", { site: LEGAL.site })}</P>
      <P>{t("legal.pr.p5b")}</P>
      <P>{t("legal.pr.p5c")}</P>
      <H>{t("legal.pr.h6")}</H>
      <P>{t("legal.pr.p6")}</P>
      <H>{t("legal.pr.h7")}</H>
      <P>{t("legal.pr.p7a", { email: LEGAL.email })}</P>
      <P>{t("legal.pr.p7b")}</P>
      <P>{t("legal.pr.p7c")}</P>
      <H>{t("legal.pr.h8")}</H>
      <P>{t("legal.pr.p8")}</P>
      <H>{t("legal.pr.h9")}</H>
      <P>{t("legal.pr.p9")}</P>
    </>
  );
}

export function LegalView({ page }) {
  const { t } = useI18n();
  const isPrivacy = page === "datenschutz";
  return (
    <div style={{ minHeight:"100vh", background:"#161a1d", color:C.white, fontFamily:"'Raleway',sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Caveat:wght@500;600;700&family=Raleway:wght@400;500;600;700;800;900&display=swap');`}</style>
      <div style={{ maxWidth:640, margin:"0 auto", padding:"28px 20px 48px" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12 }}>
          <a href="." style={{ color:C.grayDim, fontSize:12, textDecoration:"none", letterSpacing:"0.08em", textTransform:"uppercase" }}>{t("legal.back")}</a>
          <LangToggle/>
        </div>
        <div style={{ textAlign:"center", margin:"22px 0 8px" }}>
          <img src={getLogo()} alt="" style={{ width:96, height:"auto", opacity:0.95, display:"block", margin:"0 auto 8px" }}/>
          <LiveMark size={28} hero/>
        </div>
        <div style={{ color:C.white, fontFamily:"'Bebas Neue',cursive", fontSize:28, letterSpacing:"0.06em", textAlign:"center", marginBottom:6 }}>
          {isPrivacy ? t("legal.privacy") : t("legal.imprint")}
        </div>
        <SealLine/>
        {isPrivacy ? <Datenschutz/> : <Impressum/>}
        <div style={{ marginTop:28 }}><LegalLinks/></div>
      </div>
    </div>
  );
}
