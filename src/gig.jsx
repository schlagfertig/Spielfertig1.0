import { useEffect, useRef } from "react";
import { C } from "./core";
import { useMetronome } from "./audio";
import { useI18n } from "./i18n.jsx";

function BpmBadge({ bpm, size=44 }) {
  const n = Math.max(11, Math.round(size * 0.32));
  return (
    <div title={bpm + " BPM"} style={{
      width: size, height: size, borderRadius: "50%", flexShrink: 0,
      border: "2px solid #3a454b", display: "flex", alignItems: "center", justifyContent: "center",
      color: C.grayDim, fontFamily: "'Space Mono',monospace", fontWeight: 700, fontSize: n, letterSpacing: "-0.04em",
    }}>{bpm}</div>
  );
}

function GigMetronome({ bpm, autoStart, size=44, now=false, accent, meter, onUserToggle }) {
  const { t } = useI18n();
  const { active, beat, beatIndex, accent: downbeat, toggle, start, stop } = useMetronome(bpm, meter || "4/4");
  const userMuted = useRef(false);
  const owned = useRef(false);
  useEffect(() => {
    if (autoStart) {
      if (!userMuted.current) {
        start();
        owned.current = true;
      }
    } else if (owned.current) {
      userMuted.current = false;
      stop();
      owned.current = false;
    }
  }, [autoStart]);
  useEffect(() => () => {
    if (owned.current) stop();
  }, [stop]);
  const onToggle = (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (autoStart && active) userMuted.current = true;
    if (autoStart && !active) userMuted.current = false;
    if (!active) owned.current = true;
    toggle(e);
    if (typeof onUserToggle === "function") onUserToggle();
  };
  const large = size >= 72;
  const paint = accent || C.teal;
  const fill = now
    ? (beat ? "#fff" : paint)
    : (beat ? "rgba(92,200,184,0.32)" : active ? "rgba(92,200,184,0.12)" : "transparent");
  const ring = now
    ? (beat ? "#fff" : paint)
    : (beat ? "#fff" : active ? C.teal : "#3a454b");
  const num = now
    ? (beat ? paint : "#000")
    : (beat ? "#fff" : active ? C.teal : C.grayDim);
  const labelCol = now ? (beat ? paint : "#000") : (active || beat ? C.teal : C.grayDim);
  const bpmSize = Math.max(12, Math.round(size * (large ? 0.36 : 0.34)));
  const labelSize = Math.max(8, Math.round(size * 0.11));
  return (
    <button onClick={onToggle} title={(active ? t("gig.clickOff") : t("gig.clickOn")) + " (" + bpm + " BPM)"}
      style={{
        background: fill,
        border: (large ? 3 : 2) + "px solid " + ring,
        borderRadius: "50%",
        width: size,
        height: size,
        cursor: "pointer",
        padding: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: beat
          ? "0 0 24px 7px " + (now ? paint : C.tealBorder)
          : now
            ? "0 0 16px 3px " + paint
            : active
              ? "0 0 12px 3px " + C.tealBorder
              : "none",
        transform: beat ? "scale(1.07)" : "scale(1)",
        transition: "transform .05s linear, background .05s linear, box-shadow .05s linear, border-color .05s linear",
        flexShrink: 0,
      }}>
      <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", lineHeight:1 }}>
        <div style={{
          color: num,
          fontSize: bpmSize,
          fontFamily: "'Space Mono',monospace",
          fontWeight: 700,
          letterSpacing: "-0.04em",
          lineHeight: 1,
        }}>{bpm}</div>
        {large && (
          <div style={{
            color: labelCol,
            fontSize: labelSize,
            fontWeight: 800,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            marginTop: 4,
            opacity: 0.85,
          }}>{active && beatIndex ? (downbeat ? "1" : String(beatIndex)) + " · " + (meter || "4/4") : (meter || "4/4")}</div>
        )}
      </div>
    </button>
  );
}

export { GigMetronome, BpmBadge };
