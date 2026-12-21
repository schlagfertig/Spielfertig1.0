import { capsFor } from "./roles";

function manageableBands(bands, user, members, current) {
  const list = (bands || []).filter(b => b && capsFor(b, user, members).manage);
  if (!current || !capsFor(current, user, members).manage) return list;
  const idx = list.findIndex(b => String(b.id) === String(current.id));
  if (idx === -1) list.unshift(current);
  else if (idx > 0) {
    const [cur] = list.splice(idx, 1);
    list.unshift(cur);
  }
  return list;
}

function inviteButtonLabel(count, lang) {
  const n = Number(count) || 0;
  if (lang === "en") return "Invite to " + n + " " + (n === 1 ? "band" : "bands");
  const word = n === 1 ? "Band" : "Bands";
  return "in " + n + " " + word + " einladen";
}

function sameMail(a, b) {
  return String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
}

function partitionInviteTargets(targets, addr, members, invites) {
  const fresh = [];
  const skipped = [];
  (targets || []).forEach(band => {
    if (!band) return;
    const id = String(band.id);
    const memberHit = (members || []).some(m => String(m.band_id) === id && sameMail(m.email, addr));
    const inviteHit = (invites || []).some(i => String(i.band_id) === id && sameMail(i.email, addr));
    if (memberHit || inviteHit) skipped.push(band);
    else fresh.push(band);
  });
  return { fresh, skipped };
}

function joinNames(names, lang) {
  const list = (names || []).filter(Boolean);
  const and = lang === "en" ? " and " : " und ";
  if (list.length <= 1) return list[0] || "";
  if (list.length === 2) return list[0] + and + list[1];
  return list.slice(0, -1).join(", ") + and + list[list.length - 1];
}

function isInviteRlsBlock(row) {
  if (!row || typeof row !== "object") return false;
  const code = String(row.code || "");
  const msg = String(row.message || row.msg || "");
  if (code === "42501") return true;
  return /row-level security|permission denied/i.test(msg);
}

function inviteRowOk(row) {
  return !!(row && row.id != null);
}

function inviteResultMessage(input, lang) {
  const invitedNames = (input && input.invited) || [];
  const skippedNames = (input && input.skipped) || [];
  const failedRows = (input && input.failed) || [];
  const bits = [];
  if (lang === "en") {
    if (invitedNames.length) bits.push("invited to " + invitedNames.length + " " + (invitedNames.length === 1 ? "band" : "bands"));
    if (skippedNames.length) bits.push("already in " + joinNames(skippedNames, "en"));
    const rls = failedRows.filter(f => f && f.rls).map(f => f.name).filter(Boolean);
    const other = failedRows.filter(f => f && !f.rls).map(f => f.name).filter(Boolean);
    if (rls.length) bits.push("didn't work for " + joinNames(rls, "en") + ", sharing doesn't allow it");
    if (other.length) bits.push("didn't work for " + joinNames(other, "en"));
    if (!bits.length) return "That didn't work";
    return bits.join(", ");
  }
  if (invitedNames.length) {
    const word = invitedNames.length === 1 ? "Band" : "Bands";
    bits.push("in " + invitedNames.length + " " + word + " eingeladen");
  }
  if (skippedNames.length) bits.push("bei " + joinNames(skippedNames) + " schon dabei");
  const rls = failedRows.filter(f => f && f.rls).map(f => f.name).filter(Boolean);
  const other = failedRows.filter(f => f && !f.rls).map(f => f.name).filter(Boolean);
  if (rls.length) bits.push("bei " + joinNames(rls) + " hat's nicht geklappt, die freigabe lässt das nicht zu");
  if (other.length) bits.push("bei " + joinNames(other) + " hat's nicht geklappt");
  if (!bits.length) return "hat nicht geklappt";
  return bits.join(", ");
}

async function insertInvite(client, bandId, email, role) {
  let row = await client.insert("invites", { band_id: bandId, email, role });
  if (row && row.code === "PGRST204") row = await client.insert("invites", { band_id: bandId, email });
  return row;
}

async function inviteToBands(client, { targets, addr, role, members, invites, lang }) {
  const { fresh, skipped } = partitionInviteTargets(targets, addr, members, invites);
  const invited = [];
  const failed = [];
  for (const band of fresh) {
    const name = band.name || "Band";
    try {
      const row = await insertInvite(client, band.id, addr, role);
      if (inviteRowOk(row)) invited.push(name);
      else failed.push({ name, rls: isInviteRlsBlock(row) });
    } catch (e) {
      failed.push({ name, rls: isInviteRlsBlock(e) });
    }
  }
  const skippedNames = skipped.map(b => b.name || "Band");
  return {
    invited,
    skipped: skippedNames,
    failed,
    message: inviteResultMessage({ invited, skipped: skippedNames, failed }, lang),
  };
}

export {
  manageableBands,
  inviteButtonLabel,
  partitionInviteTargets,
  inviteResultMessage,
  isInviteRlsBlock,
  inviteRowOk,
  insertInvite,
  inviteToBands,
};
