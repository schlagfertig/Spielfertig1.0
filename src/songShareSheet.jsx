import { useEffect, useState } from "react";
import { C } from "./core";
import { Btn, Field, Modal } from "./ui";
import { ChartLine, ChartStrip } from "./chart";
import {
  applyShareToForm,
  applyShareToNewSong,
  bpmFieldIsSet,
  chartHasForm,
  decodeShareInput,
  messageForShareError,
  namesNeedChoice,
} from "./songShareImport";
import { useI18n } from "./i18n.jsx";

function bpmText(value) {
  const n = parseInt(value, 10);
  if (!Number.isFinite(n) || n <= 0) return "—";
  return String(n);
}

function SongShareSheet({ chart, bpm, title, artist, mode, onClose, onApply }) {
  const { t, lang } = useI18n();
  const [text, setText] = useState("");
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [takeBpm, setTakeBpm] = useState(true);
  const [takeNames, setTakeNames] = useState(true);
  const [clipHint, setClipHint] = useState("");
  const canPaste = typeof navigator !== "undefined" && !!(navigator.clipboard && navigator.clipboard.readText);
  const isNew = mode === "new";
  const hasForm = chartHasForm(chart);
  const oldNum = parseInt(bpm, 10);
  const bpmDiffers = !!(preview && preview.bpm != null && preview.bpm !== oldNum);
  const showBpmChoice = isNew ? (bpmDiffers && bpmFieldIsSet(bpm)) : bpmDiffers;
  const showNamesChoice = isNew && namesNeedChoice(title, artist);

  useEffect(() => {
    let dead = false;
    if (!String(text || "").trim()) {
      setPreview(null);
      setError("");
      return undefined;
    }
    decodeShareInput(text).then((song) => {
      if (dead) return;
      setPreview(song);
      setError("");
    }).catch((e) => {
      if (dead) return;
      setPreview(null);
      setError(messageForShareError(e, lang));
    });
    return () => { dead = true; };
  }, [text]);

  useEffect(() => { setTakeBpm(true); }, [preview ? preview.bpm : null]);
  useEffect(() => { setTakeNames(true); }, [preview ? (preview.title + "\0" + preview.artist) : ""]);

  const paste = async () => {
    if (!canPaste) return;
    setClipHint("");
    try {
      const got = await navigator.clipboard.readText();
      if (got) setText(got);
    } catch (_) {
      setClipHint(t("share.clipFail"));
    }
  };

  const apply = () => {
    if (!preview) return;
    if (isNew) {
      onApply(applyShareToNewSong(
        { title, artist, bpm, chart },
        preview,
        showNamesChoice ? takeNames : true,
        showBpmChoice ? takeBpm : true,
      ));
      return;
    }
    onApply(applyShareToForm(chart, bpm, preview, bpmDiffers && takeBpm));
  };

  return (
    <Modal title={t("share.title")} onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ color: C.gray, fontSize: 13, lineHeight: 1.45 }}>
          {t("share.help")}
        </div>
        <Field
          value={text}
          onChange={setText}
          rows={4}
          spellCheck={false}
          placeholder="https://spielfertig-trainer.vercel.app/#sf-song=…"
          style={{ overflow: "auto", overflowWrap: "anywhere", wordBreak: "break-all" }}
        />
        {canPaste && (
          <Btn variant="outline" size="sm" onClick={paste}>{t("share.paste")}</Btn>
        )}
        {clipHint ? <div style={{ color: C.grayDim, fontSize: 12, lineHeight: 1.4 }}>{clipHint}</div> : null}
        {error ? (
          <div style={{ color: C.red, fontSize: 13, lineHeight: 1.4, background: C.redDim, border: "1px solid " + C.redBorder, borderRadius: 6, padding: "8px 10px" }}>{error}</div>
        ) : null}
        {hasForm && (
          <div style={{ color: C.red, fontSize: 13, lineHeight: 1.4, background: C.redDim, border: "1px solid " + C.redBorder, borderRadius: 6, padding: "8px 10px" }}>
            {t("share.replaceWarn")}
          </div>
        )}
        {preview && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ color: C.teal, fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>{t("share.fromLink")}</div>
            <div style={{ color: C.white, fontWeight: 700, fontSize: 15 }}>{preview.title || t("share.noTitle")}</div>
            <div style={{ color: C.gray, fontSize: 13 }}>{preview.artist || t("share.noArtist")}</div>
            {isNew ? (
              showNamesChoice ? (
                <label style={{ display: "flex", alignItems: "flex-start", gap: 10, color: C.white, fontSize: 14, lineHeight: 1.35, padding: "6px 2px", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={takeNames}
                    onChange={(e) => setTakeNames(e.target.checked)}
                    style={{ width: 18, height: 18, marginTop: 1, accentColor: C.teal, flexShrink: 0 }}
                  />
                  <span>{t("share.takeNames")}</span>
                </label>
              ) : (
                <div style={{ color: C.grayDim, fontSize: 12, lineHeight: 1.4 }}>{t("share.namesAuto")}</div>
              )
            ) : (
              <div style={{ color: C.grayDim, fontSize: 12, lineHeight: 1.4 }}>{t("share.namesStay")}</div>
            )}
            <ChartLine chart={{ form: preview.form }} style={{ marginTop: 2 }} />
            <ChartStrip chart={{ form: preview.form }} />
            {isNew && preview.bpm != null && !bpmFieldIsSet(bpm) && (
              <div style={{ color: C.white, fontSize: 14, lineHeight: 1.35 }}>{t("share.takeBpmNew", { bpm: preview.bpm })}</div>
            )}
            {showBpmChoice && (
              <label style={{ display: "flex", alignItems: "flex-start", gap: 10, color: C.white, fontSize: 14, lineHeight: 1.35, padding: "6px 2px", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={takeBpm}
                  onChange={(e) => setTakeBpm(e.target.checked)}
                  style={{ width: 18, height: 18, marginTop: 1, accentColor: C.teal, flexShrink: 0 }}
                />
                <span>{t("share.takeBpm", { from: bpmText(bpm), to: preview.bpm })}</span>
              </label>
            )}
          </div>
        )}
        <Btn full disabled={!preview} onClick={apply}>{hasForm ? t("share.replace") : t("share.apply")}</Btn>
        <Btn full variant="ghost" onClick={onClose}>{t("common.cancel")}</Btn>
      </div>
    </Modal>
  );
}

export { SongShareSheet };
