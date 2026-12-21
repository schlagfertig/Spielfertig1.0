import { useState, useEffect, useCallback, useMemo } from "react";
import { C, sb } from "./core";
import { Btn, Field, SealLine, Spinner } from "./ui";
import { ROLE_OPTIONS, roleLabel } from "./roles";
import { insertInvite, inviteButtonLabel, inviteRowOk, inviteToBands, isInviteRlsBlock, manageableBands } from "./inviteBands";
import { LegalLinks } from "./legal";
import { useI18n } from "./i18n.jsx";

function MemberManager({ band, user, members, bands, canManage, canLeave, show, onRefresh }) {
  const { t, lang } = useI18n();
  const [invites, setInvites] = useState([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState(() => new Set([String(band.id)]));
  const manageable = useMemo(() => manageableBands(bands, user, members, band), [bands, user, members, band]);
  const showList = manageable.length > 1;
  const checkedCount = showList ? manageable.filter(b => picked.has(String(b.id))).length : 1;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const inv = await sb.query("invites", { select:"*", filter:"band_id=eq."+band.id, order:"created_at.asc" });
      setInvites(Array.isArray(inv) ? inv : []);
    } catch (e) { show(t("team.loadError", { detail: e.message }), "error"); }
    setLoading(false);
  }, [band.id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPicked(new Set([String(band.id)])); }, [band.id]);

  const team = (members || []).filter(m => String(m.band_id) === String(band.id));
  const isOwner = user && String(band.user_id) === String(user.id);

  const toggleBand = (id) => {
    const key = String(id);
    setPicked(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const sendInvite = async () => {
    const addr = email.trim().toLowerCase();
    if (!addr || saving) return;
    const targets = showList ? manageable.filter(b => picked.has(String(b.id))) : [band];
    if (!targets.length) return;
    setSaving(true);
    try {
      if (!showList) {
        const row = await insertInvite(sb, band.id, addr, role);
        if (!inviteRowOk(row)) throw new Error((row && (row.message || row.msg)) || t("common.failed"));
        setEmail("");
        show(t("team.inviteSent"));
        await load();
        return;
      }
      let knownMembers = Array.isArray(members) ? members : [];
      try {
        const mem = await sb.query("band_members", { select: "band_id,email" });
        if (Array.isArray(mem)) knownMembers = mem;
      } catch (_) {}
      const inv = await sb.query("invites", { select: "band_id,email" });
      if (!Array.isArray(inv)) {
        show(isInviteRlsBlock(inv)
          ? t("team.rlsCheck")
          : t("team.checkFail"), "error");
        return;
      }
      const result = await inviteToBands(sb, { targets, addr, role, members: knownMembers, invites: inv, lang });
      show(result.message, result.failed.length ? "error" : "success");
      if (result.invited.length) {
        setEmail("");
        await load();
      }
    } catch (e) { show(e.message || t("common.failed"), "error"); }
    finally { setSaving(false); }
  };

  const changeInviteRole = async (inv, next) => {
    setSaving(true);
    try {
      await sb.update("invites", { role: next }, "id=eq." + inv.id);
      await load();
    } catch (e) { show(e.message || t("common.failed"), "error"); }
    setSaving(false);
  };

  const revokeInvite = async (inv) => {
    setSaving(true);
    try {
      await sb.delete("invites", "id=eq." + inv.id);
      show(t("team.inviteGone"));
      await load();
    } catch (e) { show(e.message || t("common.failed"), "error"); }
    setSaving(false);
  };

  const changeMemberRole = async (member, next) => {
    setSaving(true);
    try {
      await sb.update("band_members", { role: next }, "id=eq." + member.id);
      if (onRefresh) await onRefresh();
    } catch (e) { show(e.message || t("common.failed"), "error"); }
    setSaving(false);
  };

  const removeMember = async (member) => {
    setSaving(true);
    try {
      await sb.delete("band_members", "id=eq." + member.id);
      show(t("team.removed"));
      if (onRefresh) await onRefresh();
    } catch (e) { show(e.message || t("common.failed"), "error"); }
    setSaving(false);
  };

  const leave = async () => {
    const mine = team.find(m => user && String(m.user_id) === String(user.id));
    if (!mine) return;
    setSaving(true);
    try {
      await sb.delete("band_members", "id=eq." + mine.id);
      show(t("team.youLeft"));
      if (onRefresh) await onRefresh();
    } catch (e) { show(e.message || t("common.failed"), "error"); }
    setSaving(false);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      <div style={{ color:C.white, fontWeight:700, fontSize:15 }}>{t("nav.team").replace(/^👥\s*/, "")}</div>
      <SealLine/>
      {canManage && (
        <div style={{ background:C.bgCard, border:"1px solid #2f383d", borderRadius:6, padding:14 }}>
          <div style={{ color:C.teal, fontSize:11, fontWeight:700, letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:10 }}>{t("team.inviteHead")}</div>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
            <div style={{ flex:"1 1 180px" }}>
              <Field value={email} onChange={setEmail} placeholder={t("team.email")}/>
            </div>
            <select value={role} onChange={e => setRole(e.target.value)} style={{ background:"#161a1d", border:"1px solid #222", color:C.white, borderRadius:4, padding:"9px 12px", fontSize:13, fontFamily:"inherit" }}>
              {ROLE_OPTIONS.map(r => <option key={r.id} value={r.id}>{roleLabel(r.id, lang)}</option>)}
            </select>
            {!showList && (
              <Btn onClick={sendInvite} disabled={!email.trim() || saving} style={{ textTransform:"none" }}>{t("team.invite")}</Btn>
            )}
          </div>
          {showList && (
            <div style={{ marginTop:12 }}>
              <div style={{ color:C.grayDim, fontSize:12, marginBottom:4 }}>{t("team.inviteThese")}</div>
              <div style={{ display:"flex", flexDirection:"column" }}>
                {manageable.map(b => (
                  <label key={b.id} style={{ display:"flex", alignItems:"center", gap:10, minHeight:44, color:C.white, fontSize:15, cursor:"pointer" }}>
                    <input
                      type="checkbox"
                      checked={picked.has(String(b.id))}
                      onChange={() => toggleBand(b.id)}
                      disabled={saving}
                      style={{ width:20, height:20, accentColor:C.teal, flexShrink:0 }}
                    />
                    <span style={{ minWidth:0, overflow:"hidden", textOverflow:"ellipsis" }}>{b.name}</span>
                  </label>
                ))}
              </div>
              <div style={{ marginTop:4 }}>
                <Btn onClick={sendInvite} disabled={!email.trim() || saving || checkedCount === 0} style={{ textTransform:"none" }}>{inviteButtonLabel(checkedCount, lang)}</Btn>
              </div>
            </div>
          )}
          <div style={{ color:C.grayDim, fontSize:12, marginTop:8, lineHeight:1.45 }}>
            {t("team.inviteHint")}
          </div>
        </div>
      )}
      <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
        <div style={{ background:C.bgCard, border:"1px solid #2f383d", borderRadius:5, padding:"12px 14px", display:"flex", justifyContent:"space-between", alignItems:"center", gap:8 }}>
          <div style={{ minWidth:0 }}>
            <div style={{ color:C.white, fontSize:14, overflow:"hidden", textOverflow:"ellipsis" }}>{isOwner ? (user.email || t("team.you")) : t("team.owner")}</div>
            <div style={{ color:C.grayDim, fontSize:11 }}>{t("team.owner")}</div>
          </div>
        </div>
        {loading ? <div style={{ textAlign:"center", padding:20 }}><Spinner/></div> : team.map(m => (
          <div key={m.id} style={{ background:C.bgCard, border:"1px solid #2f383d", borderRadius:5, padding:"12px 14px", display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, flexWrap:"wrap" }}>
            <div style={{ minWidth:0 }}>
              <div style={{ color:C.white, fontSize:14, overflow:"hidden", textOverflow:"ellipsis" }}>{m.email || t("team.member")}</div>
              {!canManage && <div style={{ color:C.grayDim, fontSize:11 }}>{roleLabel(m.role, lang)}</div>}
            </div>
            {canManage && (
              <div style={{ display:"flex", gap:6, alignItems:"center" }}>
                <select value={ROLE_OPTIONS.some(r => r.id === m.role) ? m.role : "editor"} onChange={e => changeMemberRole(m, e.target.value)} disabled={saving} style={{ background:"#161a1d", border:"1px solid #222", color:C.white, borderRadius:4, padding:"6px 8px", fontSize:13, fontFamily:"inherit" }}>
                  {ROLE_OPTIONS.map(r => <option key={r.id} value={r.id}>{roleLabel(r.id, lang)}</option>)}
                </select>
                <Btn variant="danger" size="sm" onClick={() => removeMember(m)} disabled={saving}>✕</Btn>
              </div>
            )}
          </div>
        ))}
        {canManage && invites.map(inv => (
          <div key={inv.id} style={{ background:C.bgCard, border:"1px dashed #3a454b", borderRadius:5, padding:"12px 14px", display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, flexWrap:"wrap" }}>
            <div style={{ minWidth:0 }}>
              <div style={{ color:C.white, fontSize:14 }}>{inv.email}</div>
              <div style={{ color:C.grayDim, fontSize:11 }}>{t("team.pending")}</div>
            </div>
            <div style={{ display:"flex", gap:6, alignItems:"center" }}>
              <select value={ROLE_OPTIONS.some(r => r.id === inv.role) ? inv.role : "editor"} onChange={e => changeInviteRole(inv, e.target.value)} disabled={saving} style={{ background:"#161a1d", border:"1px solid #222", color:C.white, borderRadius:4, padding:"6px 8px", fontSize:13, fontFamily:"inherit" }}>
                {ROLE_OPTIONS.map(r => <option key={r.id} value={r.id}>{roleLabel(r.id, lang)}</option>)}
              </select>
              <Btn variant="danger" size="sm" onClick={() => revokeInvite(inv)} disabled={saving}>✕</Btn>
            </div>
          </div>
        ))}
        {!loading && team.length === 0 && invites.length === 0 && (
          <div style={{ textAlign:"center", color:C.grayDim, padding:20, fontSize:13 }}>{t("team.empty")}</div>
        )}
      </div>
      {canLeave && (
        <Btn variant="ghost" onClick={leave} disabled={saving} style={{ textTransform:"none" }}>{t("team.leave")}</Btn>
      )}
      <div style={{ marginTop: 22 }}>
        <LegalLinks tone="band" returnBandId={band.id} returnTab="members"/>
      </div>
    </div>
  );
}

export { MemberManager };
