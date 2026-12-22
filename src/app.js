import { PARISHES, WEEK, WEEK_EN, INSPIRATIONS, INSP_EN, PRAYERS, ROSARY_MYSTERIES, mysteriesForWeekday, EVENTS, BULLETINS, GROUPS, CLERGY, MESSAGES, CATEGORIES, SAINTS, CANTOS, NEWS, MINISTRY_ROLES, MINISTRY_SEED, FIELES_SEED, MURO_SEED, INTENCIONES_SEED, ART, DIRECTORY_SEED, GIVING_PROJECTS, REAL_EVENTS, DATED_SEEDS, BULLETIN_FALLBACK, SACRAMENT_INFO, PARISH_YT, PARISH_BULLETIN_PAGE, Content, PADRE, schedMasses, schedOverridden } from "./content.js";
import { contentMgrHTML, handleContentAction } from "./content-ui.js";
import { Sync } from "./sync.js";
window.Sync = Sync; // handle de diagnóstico (consola/tests): Sync.online, Sync.data, Sync.auth(...)
import { LANGS, setLang, getLang, t, catName, recName, dayName, localeOf, MON_, PRAY_I18N, INT_ES, INT_TYPES, intTypeName } from "./i18n.js";
import { getDayData } from "./lectionary/litcal.js";
import { dailyFor } from "./daily-citations.js";
import { rankOf, saintsForDay, saintPrayerText } from "./saints.js";
import { getWeekEvents, getRangeEvents, isRoutineMass, isSpecialMass, isGroupMeeting, fmtDay, fmtTime } from "./gcal.js";
import { fetchUsccbDay, usccbWhich, usccbUrl } from "./usccb.js";
import { ORDINARY } from "./missal.js";
import { CONFESION_EXAMS } from "./confesion.js";
import { ADVIENTO_GUIDE, REFLEX_FAMILIA, FAMILIA_ADVIENTO } from "./pastoral.js";
import { PastoralPub } from "./pastoral-pub.js";
import { Visitas } from "./visitas.js";
import { MINISTRY_SCHED, MINISTRY_SCHED_SLOTS, MINISTRY_SCHED_WEEKENDS } from "./ministry-schedule.js";

const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// Búsqueda sin acentos: "maria" encuentra "María" (teclados de celular).
const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
// Correo de la parroquia: aquí llegan las solicitudes y aprobaciones por correo.
const PARISH_MAIL = "holycross.admoffice@gmail.com";
const store = {
  get(k, f){ try{ const v = localStorage.getItem(k); return v==null? f : JSON.parse(v);}catch{ return f; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch{} }
};

const MYST_I18N = {
  es: { gozosos:"Gozosos", dolorosos:"Dolorosos", gloriosos:"Gloriosos", luminosos:"Luminosos" },
  en: { gozosos:"Joyful", dolorosos:"Sorrowful", gloriosos:"Glorious", luminosos:"Luminous" },
  pt: { gozosos:"Gozosos", dolorosos:"Dolorosos", gloriosos:"Gloriosos", luminosos:"Luminosos" },
  it: { gozosos:"Gaudiosi", dolorosos:"Dolorosi", gloriosos:"Gloriosi", luminosos:"Luminosi" },
  la: { gozosos:"Gaudiosa", dolorosos:"Dolorosa", gloriosos:"Gloriosa", luminosos:"Luminosa" },
  fr: { gozosos:"Joyeux", dolorosos:"Douloureux", gloriosos:"Glorieux", luminosos:"Lumineux" },
  zh: { gozosos:"欢喜", dolorosos:"痛苦", gloriosos:"荣福", luminosos:"光明" },
  tl: { gozosos:"Tuwa", dolorosos:"Hapis", gloriosos:"Luwalhati", luminosos:"Liwanag" },
  vi: { gozosos:"Vui", dolorosos:"Thương", gloriosos:"Mừng", luminosos:"Sáng" },
  ar: { gozosos:"الفرح", dolorosos:"الحزن", gloriosos:"المجد", luminosos:"النور" },
  ko: { gozosos:"환희", dolorosos:"고통", gloriosos:"영광", luminosos:"빛" },
};
import { WEEK_I18N, VERSE_I18N, INSP_I18N, ROSARY_I18N, SHORT_I18N, PRAY_NAME, PRAY_CATN, PRAY_TXT, GPROJ_I18N, SAINTS_PAR, SACRAMENT_I18N, TURNOS_I18N, GUIDE_I18N, NEWS_CAT, ROLE_I18N, DOWS, EXAM_T } from "./i18n-content.js";
import { GROUP_I18N, CLERGY_I18N, PARISHSTR_I18N, GPROJN_I18N } from "./i18n-parish.js";
const mystName = (k) => ((ROSARY_I18N[getLang()] || ROSARY_I18N.en || ROSARY_I18N.es || {})[k] || {}).name || (MYST_I18N[getLang()]||MYST_I18N.es)[k] || ROSARY_MYSTERIES[k].name;

const fatima = () => SHORT_I18N.fatima[getLang()] || SHORT_I18N.fatima.en || SHORT_I18N.fatima.es;
const sign = () => SHORT_I18N.sign[getLang()] || SHORT_I18N.sign.en || SHORT_I18N.sign.es;
const chapEnd = () => SHORT_I18N.chap[getLang()] || SHORT_I18N.chap.en || SHORT_I18N.chap.es;

function prayerText(id){
  const base = PRAYERS.find(p=>p.id===id)?.text || "";
  return (PRAY_TXT[getLang()]||{})[id] ?? (PRAY_I18N[id]?.[getLang()]) ?? (PRAY_I18N[id]?.es) ?? base;
}
function prayerName(id, fb){
  return (PRAY_NAME[getLang()]||{})[id] ?? (PRAY_NAME.en||{})[id] ?? (PRAY_NAME.es||{})[id] ?? fb ?? id;
}
function prayerCat(catEs){
  return (PRAY_CATN[getLang()]||{})[catEs] ?? (PRAY_CATN.en||{})[catEs] ?? catEs;
}
function weekLoc(i){
  const base = WEEK[i]; const L = getLang();
  if(L === "es") return base;
  if(L === "en"){
    const e = WEEK_EN[base.key] || {};
    return {...base, weekday:e.weekday||base.weekday, feast:e.feast||base.feast, season:e.season||base.season, rank:e.rank||base.rank, reflectionTitle:e.reflectionTitle||base.reflectionTitle, reflection:e.reflection||base.reflection};
  }
  const w = (WEEK_I18N[L] || {})[base.key];
  const v = (VERSE_I18N[L] || {})[base.key];
  if(!w && !v) return {...base, ...(WEEK_EN[base.key]||{})};
  return {...base,
    weekday:(w&&w.w)||base.weekday, feast:(w&&w.f)||base.feast, season:(w&&w.s)||base.season,
    rank:(w&&w.r)||base.rank, reflectionTitle:(w&&w.t)||base.reflectionTitle, reflection:(w&&w.x)||base.reflection,
    verse:(v?{ref:v.ref,text:v.text}:base.verse)};
}
function insp(i){
  const L = getLang();
  if(L === "es") return INSPIRATIONS[i];
  if(L === "en") return {...INSPIRATIONS[i], ...(INSP_EN[i]||{})};
  return (INSP_I18N[L]||[])[i] || {...INSPIRATIONS[i], ...(INSP_EN[i]||{})};
}
function weekDay(i){ return weekLoc(i); }
function parishSaintLoc(s, i){
  const L = getLang();
  if(L === "es") return s;
  const e = (SAINTS_PAR[L] || [])[i];
  if(!e) return s;
  return {...s, feast:e.f || s.feast, patron:e.p || s.patron, bio:e.b || s.bio};
}
function rosarySetLoc(key){
  const L = getLang();
  return (ROSARY_I18N[L]||{})[key] || ROSARY_I18N.en[key] || ROSARY_I18N.es[key] || ROSARY_MYSTERIES[key];
}

const state = {
  lang: store.get("app.lang", "es"),
  parishId: store.get("parish.id", "santa-cruz"),
  tab: "home",
  readingDate: toISO(new Date()),
  usccbTexts: {},
  readingFont: store.get("readings.font", 17),
  prayMode: "oraciones",
  prayerCat: "Todas", prayerQ: "", prayerOpen: null,
  prayerFavs: store.get("prayer.favs", ["padrenuestro","avemaria","acordaos"]),
  usccbList: null, usccbLoading: false,
  customPrayers: store.get("prayers.custom", []),
  parishPrayers: store.get("prayers.parish", []),
  cantosExtra: store.get("cantos.extra", []),
  stream: store.get("media.stream", { yt: "", label: "" }),
  famPrayed: store.get("fam.prayed", []),
  rosarySet: mysteriesForWeekday(new Date().getDay()),
  rosaryStep: 0, rosaryAuto: false,
  chapletStep: 0, chapletAuto: false,
  saintQ: "",
  saintDate: toISO(new Date()),
  userName: store.get("user.name", ""),
  joinedGroups: store.get("groups.joined", ["g2"]),
  directoryExtra: store.get("directory.extra", []),
  dirQ: "", editingId: null, dirForm: false, dirGroup: "Todas", groupCat: "Todas", groupOpen: null,
  alertHorizon: store.get("alerts.horizon", 14),
  alertsDone: store.get("alerts.done", {}),
  muroExtra: store.get("muro.extra", []),
  intencionesExtra: store.get("intenciones.extra", []),
  intencionesHidden: store.get("intenciones.hidden", []),
  directoryHidden: store.get("directory.hidden", []),
  muroHidden: store.get("muro.hidden", []),
  intencionFilter: "Todas",
  customEvents: store.get("events.custom", []),
  datedEvents: store.get("events.dated", []),
  datedHidden: store.get("events.datedHidden", []),
  bulletinLive: store.get("bulletin.live", null) || { ...BULLETIN_FALLBACK, ts: 0 },
  reminders: store.get("reminders", []),
  support: store.get("support", {}),
  bulletinsExtra: store.get("bulletins.extra", []),
  documentsExtra: store.get("documents.extra", []),
  messagesExtra: store.get("messages.extra", []),
  pastoralExtra: store.get("pastoral.extra", []),
  _pastoralForm: null, _pastoralSent: "",
  openMsg: null,
  newsFilter: "Todas", newsExtra: store.get("news.extra", []),
  newsOpen: "Parroquia",
  videosExtra: store.get("videos.extra", []),
  calView: "mes", calCursor: startMonth(new Date()), calSel: toISO(new Date()), calFilter: "Todas",
  ministry: store.get("ministry", null) || JSON.parse(JSON.stringify(MINISTRY_SEED)),
  ministryMass: "10:30 AM",
  ministryWeekend: "",
  admin: store.get("admin.auth", false),
  editors: store.get("admin.editors", []),
  _admMsg: "",
  inviteOk: store.get("invite.ok", false),
  visitor: store.get("visitor.ok", true), // la app abre directo como visita (igual en iPhone y Android); el código solo se pide al tocar "Tengo código"
  _gateMsg: "",
  _forceGate: false,
  givingAmt: 25,
  giving: store.get("giving", null) || { goals: {}, gifts: [], updates: {}, monthly: null, name: "" },
  goalOpen: null,
  _fiestaOpen: null,
  bulletinOpen: null,
  litcalEvent: null, litcalDate: "", dayData: null,
  gcal: {ready:false, events:[], live:false},
  modules: (()=>{ // Migración 1 vez (2026-11-08): la foto-encabezado (hero) vuelve a encenderse
    const defs = {hero:true, actions:true, inspire:true, events:true, bulletin:true, giving:true}; // aunque se hubiera apagado sin querer en "Personalizar inicio".
    const saved = store.get("home.modules", null) || {};
    const m = Object.assign({}, defs, saved);
    if(!store.get("home.modules.v2migrated", false)){ m.hero = true; store.set("home.modules", m); store.set("home.modules.v2migrated", true); }
    return m;
  })(),
  order: store.get("home.order", null) || ["hero","actions","inspire","events","bulletin","giving"],
  speaking: false,
  _chapelMsg: "",
  gateMode: "invite",
  _codes: {},
  _newInvite: null,
  _accMsg: "",
  _chpwMsg: "",
  fontScale: store.get("a11y.font", 1),
};
if(![1,1.15,1.3].includes(state.fontScale)) state.fontScale = 1;
if(!state.userName){ const s = store.get("account.session", ""); if(s) state.userName = s; }
// Sanea datos guardados de versiones viejas: lo que no sea arreglo/objeto se restablece.
for(const k of ["joinedGroups","directoryExtra","muroExtra","intencionesExtra","intencionesHidden","directoryHidden","muroHidden","customEvents","datedEvents","datedHidden","reminders","bulletinsExtra","documentsExtra","messagesExtra","pastoralExtra","newsExtra","videosExtra","editors","customPrayers","parishPrayers","cantosExtra","famPrayed","prayerFavs"]) if(!Array.isArray(state[k])) state[k] = [];
for(const k of ["alertsDone","support"]) if(!state[k] || typeof state[k] !== "object" || Array.isArray(state[k])) state[k] = {};
if(!state.stream || typeof state.stream !== "object" || Array.isArray(state.stream)) state.stream = { yt: "", label: "" };
if(!state.bulletinLive || typeof state.bulletinLive !== "object" || Array.isArray(state.bulletinLive)) state.bulletinLive = { ...BULLETIN_FALLBACK, ts: 0 };
if(!state.ministry || typeof state.ministry !== "object" || Array.isArray(state.ministry)) state.ministry = JSON.parse(JSON.stringify(MINISTRY_SEED));
if(!state.modules || typeof state.modules !== "object" || Array.isArray(state.modules)) state.modules = {hero:true, actions:true, inspire:true, events:true, bulletin:true, giving:true};
if(!Array.isArray(state.order)) state.order = ["hero","actions","inspire","events","bulletin","giving"];
if(!state.giving || typeof state.giving !== "object" || Array.isArray(state.giving)) state.giving = { goals: {}, gifts: [], updates: {}, monthly: null, name: "" };
if(!Array.isArray(state.giving.gifts)) state.giving.gifts = [];
if(!state.giving.goals || typeof state.giving.goals !== "object") state.giving.goals = {};
if(!state.giving.updates || typeof state.giving.updates !== "object") state.giving.updates = {};
Sync.getParish = () => state.parishId;
Sync.getUser = () => state.userName || "";
try { Sync.migrated = !!localStorage.getItem("sync.migrated.v1"); } catch(e) {}
Sync._dump = () => ({
  bulletins: state.bulletinsExtra, documents: state.documentsExtra, messages: state.messagesExtra,
  intenciones: state.intencionesExtra, directory: state.directoryExtra, news: state.newsExtra,
  parishPrayers: state.parishPrayers, cantos: state.cantosExtra, videos: state.videosExtra, muro: state.muroExtra,
  ministry: Object.entries(state.ministry).map(([mass, roles]) => ({ id: mass, roles })),
  updates: [...Object.entries(state.giving.updates).flatMap(([pid, arr]) => (arr || []).map((u, i) => ({ id: "u" + pid + i + (u.photo ? "p" : "") + (u.monthly ? "m" : ""), pid, d: u.d, t: u.t, ...(u.photo ? { photo: u.photo } : {}), ...(u.monthly ? { monthly: 1 } : {}) }))),
    ...(state.giving.monthly && state.giving.monthly.t ? [{ id: state.giving.monthly.id || "cm-local", pid: "blessed-sacrament", d: state.giving.monthly.d, t: state.giving.monthly.t, monthly: 1 }] : []),
    ...state.giving.gifts.filter(g => g.status === "received").map(g => ({ id: g.id, pid: g.pid, amt: g.amt, name: g.name, date: g.date, folio: g.folio }))],
  goals: Object.entries(state.giving.goals).map(([pid, goal]) => ({ id: pid, goal })),
  stream: (state.stream && state.stream.yt) ? { id: "stream", yt: state.stream.yt, label: state.stream.label || "" } : null,
  editors: state.editors.map(n => ({ id: n }))
});
Sync.onUpdate = () => { try { render(); renderMore(); renderCommunity(); renderHome(); renderCalendar(); renderPray(); } catch(e) {} };
// Contenidos editables (nube site_content, caché local): el editor corrige todo sin código.
Content.can = () => { try { return canEdit(); } catch(e){ return false; } };
Content.onChange = () => { try { render(); renderMore(); renderCommunity(); renderHome(); renderCalendar(); renderPray(); } catch(e) {} };
Content.load();
// Estudio pastoral (cartas programadas + fiestas de portada): lee Supabase con
// respaldo local; al llegar los datos repinta el Inicio sin tocar lo demás.
PastoralPub.onChange = () => { try { if(state.tab === "home") renderHome(); } catch(e){} };
try { PastoralPub.load(); } catch(e){}
// Visitas diarias: se registra cada apertura (local + nube) y el panel de
// Administración muestra el conteo con récords.
Visitas.onChange = () => { try { if(state.tab === "more") renderMore(); } catch(e){} };
try { Visitas.logOpen(); } catch(e){}
// Instalación PWA: guarda el evento para el botón "Instalar ahora".
try { window.addEventListener("beforeinstallprompt", (e)=>{ try{ e.preventDefault(); window._pwaInstallEv = e; }catch(_){} }); } catch(e){}
// Voces TTS: precarga la lista para que el Rosario/oraciones suenen al primer toque.
try { speechSynthesis.getVoices(); if("onvoiceschanged" in speechSynthesis) speechSynthesis.onvoiceschanged = () => { try{ speechSynthesis.getVoices(); }catch(e){} }; } catch(e){}
window.Content = Content; // diagnóstico (consola/tests)
// QR por idioma (?lang=es|en): el enlace manda y se guarda como preferencia.
try {
  const ql = new URLSearchParams(window.location.search).get("lang");
  if (ql && LANGS.some(l => l.id === ql)) { state.lang = ql; store.set("app.lang", ql); }
} catch(e){}
setLang(state.lang);
// Parroquia fija: Santa Cruz de la Cañada (el selector vive en ☰ Más).
state.parishId = "santa-cruz"; store.set("parish.id", "santa-cruz");
if (!/^\d{4}-\d{2}-\d{2}$/.test(state.readingDate)) state.readingDate = toISO(new Date());
// Migración: completar programas de Misas y roles nuevos en datos guardados
for(const [k,v] of Object.entries(MINISTRY_SEED)){ state.ministry[k]=state.ministry[k]||{}; for(const r of MINISTRY_ROLES){ if(!(r in state.ministry[k])) state.ministry[k][r]=v[r]||"Por asignar"; } }
// ---------- administración: solo admin/editores modifican la información ----------
function canEdit(){ if(Sync.online){ if(Sync.isAdmin) return true; } else if(state.admin) return true;
  const mr = myRole(); if(mr === "admin" || mr === "editor") return true;
  if(!!state.userName){ if(Sync.online) return Sync.editors.includes(state.userName); return state.editors.includes(state.userName); }
  return false; }
function delOk(legacy){ return (Sync.online && (Sync.isAdmin || myRole() === "admin")) || (!Sync.online && legacy); }
// ---------- cuentas por invitación ----------
function myAccount(){ const nm = (state.userName || "").trim().toLowerCase(); if(!nm) return null;
  return Sync.coll("users").find(u => String(u.name || "").toLowerCase() === nm) || null; }
function myRole(){ if(Sync.online ? Sync.isAdmin : state.admin) return "admin";
  const a = myAccount(); if(a && a.pass) return a.role || "member"; return null; }
function isFullAdmin(){ return (Sync.online ? Sync.isAdmin : state.admin) || myRole() === "admin"; }
function roleLabel(r){ return r === "admin" ? t("roleAdminR") : r === "editor" ? t("roleEditor") : t("roleMember"); }
async function sha256hex(s){ const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(s))); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
async function hashPw(salt, pw){ let h = salt + "::" + pw; for(let i = 0; i < 5000; i++) h = await sha256hex(h); return h; }
function newSalt(){ return [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, "0")).join(""); }
function newCode(){ const c = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; const r = crypto.getRandomValues(new Uint8Array(8)); let s = ""; for(const x of r) s += c[x % c.length]; return "SC-" + s.slice(0, 4) + "-" + s.slice(4); }
function sessionOk(){ const s = store.get("account.session", "");
  if(s && state.userName === s){ if(!Sync.online) return true; if(!Sync._configReady) return true;
    const rec = Sync.coll("users").find(u => String(u.name || "").toLowerCase() === String(s).toLowerCase());
    return !!(rec && rec.pass); }
  return !!state.inviteOk; }
function applyFont(){ try{ const c = document.querySelector("#appCol"); if(c) c.style.zoom = state.fontScale || 1; }catch{} }
// ---------- puerta: solo con invitación personal o cuenta ----------
const APP_ICON = "src/icono-parroquia.png";
const APP_ICON_URL = "https://user.uploads.dev/file/378ea399d5f8db29ad8198499000be7d.png";
function setFavicon(){ try{ let l = document.querySelector("link[rel=icon]"); if(!l){ l = document.createElement("link"); l.rel = "icon"; document.head.appendChild(l); } l.type = "image/png"; l.href = APP_ICON_URL; }catch{} }
function normCode(s){ return String(s || "").trim().toUpperCase(); }
function clearInviteTrace(){ try{ delete state.pendingInvite; history.replaceState(null, "", window.location.pathname + window.location.search); }catch{} }
function inviteCodeEff(){
  if(Sync.online && Sync.inviteCode) return Sync.inviteCode;
  if(Sync.online && !Sync._configReady) return null; // aún sincronizando: ningún código vale
  return store.get("invite.code", "") || "";
}
function renderGate(){
  const ov = $("#gateOverlay");
  if(!ov) return;
  if((sessionOk() || state.visitor) && !state.pendingInvite && !state._forceGate){ ov.hidden = true; ov.innerHTML = ""; delete ov.dataset.m; state._forceGate = false; return; }
  if(!["invite","login","admin","request"].includes(state.gateMode)) state.gateMode = "invite";
  if(!ov.hidden && ov.dataset.m === state._gateMsg && ov.dataset.l === state.lang && ov.dataset.g === state.gateMode) return;
  ov.hidden = false;
  ov.dataset.m = state._gateMsg; ov.dataset.l = state.lang; ov.dataset.g = state.gateMode;
  const m = state.gateMode;
  ov.innerHTML = `
    <div class="gateCard">
      <div class="gateMark"><img src="${APP_ICON}" alt="Santa Cruz de la Cañada"></div>
      <h2 class="serif">${t("gateTitle")}</h2>
      <p class="gateSub"><b>${esc(parish().name)}</b> · ${t("gateSub")}</p>
      ${state._gateMsg ? `<div class="notice">${esc(state._gateMsg)}</div>` : ""}
      <div class="chipRow" style="margin-bottom:4px">
        <button class="fchip ${m==="invite"?"active":""}" data-action="gate-mode" data-m="invite">${t("gateHasInvite")}</button>
        <button class="fchip ${m==="login"?"active":""}" data-action="gate-mode" data-m="login">${t("gateHasAccount")}</button>
        <button class="fchip ${m==="request"?"active":""}" data-action="gate-mode" data-m="request">${t("accessT")}</button>
      </div>
      ${m==="invite" ? `
      ${state.pendingInvite?`<div class="notice">✅ ${esc(t("invPrefilled"))}</div>`:""}
      <label><b>1.</b> ${t("yourName")}</label>
      <input id="gateName" value="${esc((state.pendingInvite&&state.pendingInvite.name)||state.userName)}" placeholder="${esc(t("namePh"))}" autocomplete="name">
      <label><b>2.</b> ${t("gateCodeL")}</label>
      <input id="gateCode" class="gateCode" value="${esc((state.pendingInvite&&state.pendingInvite.code)||"")}" autocomplete="off" autocapitalize="characters" placeholder="${esc(t("gateCodePh"))}">
      <label><b>3.</b> ${t("gatePwL")} <span class="small">(${esc(t("gatePwHint"))})</span></label>
      <input id="gatePw1" type="password" autocomplete="new-password" placeholder="${esc(t("gatePwPh"))}">
      <label><b>3.</b> ${t("gatePw2L")}</label>
      <input id="gatePw2" type="password" autocomplete="new-password" placeholder="${esc(t("gatePwPh"))}">
      <div class="btnRow"><button class="btn btnGhost" data-action="gate-showpw" style="flex:1">${esc(t("showPw"))}</button></div>
      <div class="btnRow" style="margin-top:12px"><button class="btn btnGold" data-action="gate-redeem" style="flex:1">${t("gateCreateBtn")}</button></div>` : ""}
      ${m==="login" ? `
      <label>${t("yourName")}</label>
      <input id="gateName" value="${esc(state.userName)}" placeholder="${esc(t("namePh"))}" autocomplete="username">
      <label>${t("gatePwL")}</label>
      <input id="gatePwLogin" type="password" autocomplete="current-password" placeholder="${esc(t("gatePwPh"))}">
      <div class="btnRow" style="margin-top:12px"><button class="btn btnGold" data-action="gate-login" style="flex:1">${t("gateBtn")}</button></div>` : ""}
      ${m==="admin" ? `
      <label>${t("yourName")}</label>
      <input id="gateName" value="${esc(state.userName)}" placeholder="${esc(t("namePh"))}" autocomplete="username">
      <label>${t("adminT")}</label>
      <input id="gateAdmPw" type="password" autocomplete="off" placeholder="${esc(t("gateAdminPh"))}">
      <p class="small">${t("gateAdminHint")}</p>
      <div class="btnRow" style="margin-top:12px"><button class="btn btnNavy" data-action="gate-admin" style="flex:1">${t("adminLogin")}</button></div>` : ""}
      ${m==="request" ? `
      <p class="gateSub">${t("accessSub")}</p>
      <label><b>1.</b> ${t("yourName")}</label>
      <input id="gateName" value="${esc(state.userName)}" placeholder="${esc(t("namePh"))}" autocomplete="name">
      <label><b>2.</b> ${t("accessContactL")}</label>
      <input id="gateContact" placeholder="${esc(t("accessContactPh"))}" autocomplete="email">
      <p class="small">👁️ ${esc(t("sharedNote"))}</p>
      <div class="btnRow" style="margin-top:12px"><button class="btn btnGold" data-action="access-request" style="flex:1">${t("accessSend")}</button></div>` : ""}
      <div class="btnRow"><button class="btn btnGhost" data-action="gate-mode" data-m="${m==="admin"?"invite":"admin"}">${m==="admin"?t("gateHasInvite"):t("gateIAmAdmin")}</button></div>
      ${(state.visitor && !sessionOk()) ? `<div class="btnRow"><button class="btn btnGhost" data-action="gate-back" style="flex:1">← ${esc(t("close"))}</button></div>` : ""}
      <div class="gateLangs">${LANGS.map(l => `<button class="fchip ${state.lang === l.id ? "active" : ""}" data-action="lang-set" data-l="${l.id}">${esc(l.native)}</button>`).join("")}</div>
    </div>`;
}
function srvOp(promise, renders){ if(state.visitor && !state.inviteOk){ visitorDeny(); return true; } (async()=>{ try{ await promise; renders(); }catch(e){ const m = String((e && e.message) || e || ""); alert(t(m.includes("editors") ? "srvNeedName" : m.includes("flood") ? "srvBusy" : "srvFail")); } })(); return true; }
function pubBoth(idx, rec, renders){ if(state.visitor && !state.inviteOk && idx !== 2){ visitorDeny(); return true; } if(Sync.online) return srvOp(Sync.push(idx, rec), renders); return false; }
// ---------- modo visita (entra por el boletín, sin invitación) ----------
// La visita VE todo y puede pedir a la oficina (mensajes privados, idx 2);
// publicar a la comunidad requiere código (lo pide gratis en la oficina).
let toastT = null;
function toast(msg){ try{
  let d = document.getElementById("toast");
  if(!d){ d = document.createElement("div"); d.id = "toast";
    d.setAttribute("style", "position:fixed;left:50%;bottom:76px;transform:translateX(-50%);max-width:92vw;background:#1e2a4a;color:#fff;border:1px solid #c9a227;border-radius:12px;padding:10px 16px;font-size:15px;z-index:9999;box-shadow:0 4px 18px rgba(0,0,0,.35);text-align:center;");
    document.body.appendChild(d); }
  d.textContent = String(msg || ""); d.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(()=>{ try{ d.hidden = true; }catch{} }, 3400);
}catch{} }
function visitorDeny(){ toast(t("visitorNeedCode")); }
function renderVisitorBar(){ try{
  let b = document.getElementById("visitorBar");
  const show = !!(state.visitor && !state.inviteOk);
  if(!b){
    const h = document.querySelector("#appCol .topbar") || document.querySelector(".topbar");
    if(!h) return;
    b = document.createElement("div"); b.id = "visitorBar";
    b.setAttribute("style", "background:#1e2a4a;color:#f3e6c3;border-bottom:2px solid #c9a227;padding:8px 12px;font-size:14px;text-align:center;");
    h.insertAdjacentElement("afterend", b);
  }
  b.hidden = !show;
  if(show) b.innerHTML = `👀 ${esc(t("visitorBar"))} <button class="btn btnGhost" data-action="visitor-code" style="margin-left:8px;padding:2px 10px;font-size:13px">${esc(t("visitorHasCode"))}</button> <button class="btn btnGhost" data-action="visitor-request" style="margin-left:4px;padding:2px 10px;font-size:13px">${esc(t("accessT"))}</button>`;
}catch{} }
function mix(srv, local, seeds){ const seen = new Set(), out = []; for(const r of [...srv, ...local, ...seeds]){ if(!r || !r.id || seen.has(r.id)) continue; seen.add(r.id); out.push(r); } return out; }
function streamEff(){ return (Sync.online && Sync.stream && Sync.stream.yt) ? Sync.stream : state.stream; }
function editorsEff(){ return Sync.online ? Sync.editors : state.editors; }
function lockNote(){ return `<p class="small">${t("readOnlyNote")}</p>`; }
function isDif(i){ return i.type==="Defunciones"||i.type==="Exequias"; }
function massMinistersHTML(ev){
  if(!ev.mass) return "";
  const mm = { ...(state.ministry[ev.mass] || {}), ...((Sync.online && Sync.ministrySrv[ev.mass]) || {}) };
  if(!mm) return `<div class="small">🙌 <b>${esc(t("ministersL"))}:</b> ${esc(t("incompleteL"))}</div>`;
  const enc = mm["Encargado/a de Misa"];
  const filled = MINISTRY_ROLES.filter(r=>r!=="Encargado/a de Misa" && mm[r] && mm[r]!=="Por asignar");
  if(!enc || enc==="Por asignar"){ if(!filled.length) return `<div class="small">🙌 <b>${esc(t("ministersL"))}:</b> ${esc(t("incompleteL"))}</div>`; }
  return `<div class="small">🙌 <b>${esc(t("ministersL"))}:</b>${enc&&enc!=="Por asignar"?` <b>${esc(enc)}</b> (${esc(roleLoc("Encargado/a de Misa"))})`:""}${filled.length?`<br>${filled.map(r=>`${esc(roleLoc(r))}: <b>${esc(mm[r])}</b>`).join(" · ")}`:""}</div>`;
}
function massIntentionsHTML(ev){
  if(!ev.mass) return "";
  const list = allIntenciones().filter(i=>i.massId && i.massId===ev.mass);
  const vivos = list.filter(i=>!isDif(i)), difs = list.filter(isDif);
  let h = `<div class="small">🕯️ <b>${esc(t("intentMassL"))}:</b></div>`;
  if(!list.length) return h + `<div class="small">— ${esc(t("noIntentL"))}</div>`;
  if(vivos.length) h += vivos.map(i=>`<div class="small">🙏 <b>${esc(i.names)}</b> <span>· ${esc(i.date)} — ${esc(i.text).slice(0,80)}</span></div>`).join("");
  if(difs.length) h += difs.map(i=>`<div class="small">✝ <b>${esc(i.names)}</b> <span>· ${esc(i.date)} — ${esc(i.text).slice(0,80)}</span></div>`).join("");
  return h;
}
function nextDateStr(ev){
  const n = nextOccurrence(ev); if(!n) return "";
  return n.toLocaleString(localeOf(), { weekday:"long", day:"numeric", month:"long" });
}

function startMonth(d){ return new Date(d.getFullYear(), d.getMonth(), 1); }
function toISO(d){ return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function parish(){
  const p = PARISHES.find(p=>p.id===state.parishId) || PARISHES[0];
  // Nombre oficial con "Parroquia" (la nube puede traer el nombre corto viejo).
  if(p && !/^\s*parroquia\s/i.test(p.name)) return Object.assign({}, p, { name: "Parroquia " + p.name });
  return p;
}
function catColor(c){ return { Misa:"#8a6d1f", Adoración:"#7a4fa3", Formación:"#2f6db9", Jóvenes:"#c2553a", Servicio:"#3d7a52", Comunidad:"#5b6b7f", Sacramentos:"#964b6e" }[c] || "#888"; }
const DAYKEY_IDX = { sun:0, mon:1, tue:2, wed:3, thu:4, fri:5, sat:6 };
function nextDateForDayKey(day){
  const want = DAYKEY_IDX[day] ?? new Date().getDay();
  const t = new Date();
  for(let i=0;i<8;i++){ const d = new Date(t); d.setDate(d.getDate()+i); if(d.getDay()===want) return toISO(d); }
  return toISO(t);
}
const ALL_PRAYERS = () => [...PRAYERS, ...(state.usccbList||[]), ...mix(Sync.coll("parishPrayers"), state.parishPrayers, []), ...state.customPrayers];
const ALL_CANTOS = () => [...mix(Sync.coll("cantos"), state.cantosExtra, []), ...CANTOS];
function allEvents(){ return [...EVENTS, ...REAL_EVENTS, ...DATED_SEEDS, ...state.customEvents, ...state.datedEvents].filter(e=>!state.datedHidden.includes(e.id)); }
function datedAll(){ return [...DATED_SEEDS, ...state.datedEvents].filter(e=>!state.datedHidden.includes(e.id)); }
function allBulletins(){ return mix(Sync.coll("bulletins"), state.bulletinsExtra, BULLETINS); }
function allMessages(){ return mix(Sync.coll("messages"), state.messagesExtra, MESSAGES).filter(m=>!m.priv); }
function pastoralAll(){ return [...Sync.coll("messages").filter(m=>m&&m.priv), ...state.pastoralExtra]; }
function allDocuments(){ return mix(Sync.coll("documents"), state.documentsExtra, []); }
function msgToName(to){ if(to==="ministers") return t("msgMinisters"); if(!GROUPS.find(x=>x.id===to)) return t("msgToAll"); return gname(to); }
function parishPub(){ return mix(Sync.coll("parishPrayers"), state.parishPrayers, []); }
function allNews(){
  // Orden: avisos propios (nube + manual del admin) → titulares en vivo
  // (del más reciente al más antiguo) → NEWS estático solo como respaldo
  // sin conexión ni caché guardada.
  const own = [...Sync.coll("news"), ...state.newsExtra];
  if(newsLive.length) return mix(own, newsLive, []);
  return mix(own, [], NEWS);
}
// ---------- Noticias en vivo (RSS oficiales; no toca lecturas/Biblia) ----------
// Vatican News + USCCB + Arquidiócesis de Santa Fe, con doble respaldo anti-CORS
// (rss2json → allorigins + DOMParser) y caché de 30 min en "news.live".
const NEWS_LIVE_KEY = "news.live";
const NEWS_LIVE_TTL = 1800000; // 30 min
let newsLive = [];
let newsLiveTs = 0;
let newsLiveLang = "";
let newsLiveLoading = false;
function liveFeeds(){
  const en = getLang() === "en";
  return [
    { src: "Vatican News", url: en ? "https://www.vaticannews.va/en.rss.xml" : "https://www.vaticannews.va/es.rss.xml", cat: "Iglesia" },
    { src: "USCCB", url: "https://www.usccb.org/news.rss", cat: "País", fallback: "https://www.usccb.org/news" },
    { src: "Arquidiócesis de Santa Fe", url: "https://archdiosf.org/news?format=rss", cat: "Diócesis", fallback: "https://archdiosf.org/news" },
  ];
}
function loadNewsCache(){
  try{
    const o = JSON.parse(localStorage.getItem(NEWS_LIVE_KEY) || "null");
    if(!o || !Array.isArray(o.items)) return false;
    newsLive = o.items; newsLiveTs = +o.ts || 0; newsLiveLang = o.lang || "";
    return newsLive.length > 0;
  }catch(e){ return false; }
}
function saveNewsCache(){
  try{ localStorage.setItem(NEWS_LIVE_KEY, JSON.stringify({ items: newsLive, ts: newsLiveTs, lang: newsLiveLang })); }catch(e){}
}
function newsFresh(){
  if(!newsLive.length || !newsLiveTs) return false;
  if(newsLiveLang && newsLiveLang !== getLang()) return false;
  return (Date.now() - newsLiveTs) < NEWS_LIVE_TTL;
}
function newsLiveLabel(){
  if(!newsLiveTs) return "";
  let hh = "";
  try{ hh = new Date(newsLiveTs).toLocaleTimeString(localeOf(), { hour: "numeric", minute: "2-digit" }); }catch(e){ return ""; }
  return t("updatedAt") + hh;
}
function cleanSummary(html){
  let s = String(html || "");
  try{ const ta = document.createElement("textarea"); ta.innerHTML = s; s = ta.value; }catch(e){}
  s = s.replace(/<[^>]*>/g, " ");
  return s.replace(/\s+/g, " ").trim().slice(0, 240);
}
function normLiveItem(title, link, pub, desc, f){
  const t = String(title || "").trim() || f.src || "Noticias";
  const url = String(link || "").trim() || f.fallback || f.url;
  let ts = Date.parse(pub);
  if(isNaN(ts)) ts = Date.now();
  let date = "";
  try{ date = new Date(ts).toLocaleString(localeOf(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }catch(e){}
  let h = 0; const k = t + "|" + url;
  for(let i = 0; i < k.length; i++){ h = ((h << 5) - h + k.charCodeAt(i)) | 0; }
  return { id: "live-" + (h < 0 ? -h : h).toString(36), cat: f.cat, date, title: t, body: cleanSummary(desc), url, src: f.src, live: true, ts };
}
function xmlText(item, tag){
  try{ const els = item.getElementsByTagName(tag); if(els && els[0]) return (els[0].textContent || "").trim(); }catch(e){}
  return "";
}
async function fetchLiveFeed(f){
  // 1 · rss2json (devuelve JSON ya parseado).
  try{
    const r = await fetch("https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(f.url), { cache: "no-store" });
    if(r && r.ok){
      const j = await r.json();
      if(j && j.status === "ok" && Array.isArray(j.items) && j.items.length){
        return j.items.slice(0, 10).map((it) => normLiveItem(it.title, it.link || it.url, it.pubDate, it.description || it.content || "", f));
      }
    }
  }catch(e){}
  // 2 · Respaldo allorigins + DOMParser (text/xml).
  try{
    const r2 = await fetch("https://api.allorigins.win/get?url=" + encodeURIComponent(f.url) + "&_t=" + Date.now(), { cache: "no-store" });
    if(r2 && r2.ok){
      const w = await r2.json();
      const xml = w && w.contents;
      if(xml){
        const doc = new DOMParser().parseFromString(xml, "text/xml");
        const els = [...doc.getElementsByTagName("item")].slice(0, 10);
        if(els.length) return els.map((el) => normLiveItem(xmlText(el, "title"), xmlText(el, "link"), xmlText(el, "pubDate"), xmlText(el, "description") || xmlText(el, "content:encoded"), f));
      }
    }
  }catch(e){}
  return [];
}
function refreshNewsView(){
  // Repinta siempre (aunque la pestaña esté oculta) para que al entrar en
  // Noticias y al volver al Inicio los titulares ya estén actualizados.
  try{ renderMore(); }catch(e){}
  try{ renderHome(); }catch(e){}
}
function ensureLiveNews(){
  if(newsLiveLoading) return;
  if(!newsLive.length || !newsFresh()) fetchLiveNews(false).catch(() => {});
}
async function fetchLiveNews(force = false){
  if(!force && newsFresh()) return newsLive;
  if(!force && loadNewsCache() && newsFresh()){ refreshNewsView(); return newsLive; }
  if(newsLiveLoading) return newsLive;
  newsLiveLoading = true; refreshNewsView();
  try{
    const parts = await Promise.all(liveFeeds().map(fetchLiveFeed));
    const items = parts.flat().filter(Boolean).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    if(items.length){ newsLive = items; newsLiveTs = Date.now(); newsLiveLang = getLang(); saveNewsCache(); }
  }catch(e){}
  newsLiveLoading = false; refreshNewsView();
  return newsLive;
}
try{ window.fetchLiveNews = fetchLiveNews; }catch(e){}
// Traducción automática DENTRO de la app (sin salir a Google):
// MyMemory (gratis, sin clave, permite CORS) + caché local para no repetir.
// El botón aparece en todo idioma distinto del español (el contenido del
// párroco y las fiestas se escriben en español); al pulsarlo inserta la
// traducción debajo, y al pulsarlo de nuevo la oculta.
const TR_SRC = {};
let TR_N = 0;
function translateHTML(text){
  const L = getLang();
  if(L === "es") return "";
  const id = "tr" + (++TR_N);
  TR_SRC[id] = String(text || "").slice(0, 1800);
  return `<button class="btn btnGhost" data-action="translate-inline" data-k="${id}" data-tl="${esc(L)}">${esc(t("translateBtn"))}</button>`;
}
function trHash(s){ let h = 5381; for(let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
function trCacheGet(h, tl){ try{ const c = JSON.parse(localStorage.getItem("tr.cache.v1") || "{}"); return c[h + ":" + tl] || ""; }catch{ return ""; } }
function trCacheSet(h, tl, v){ try{ const c = JSON.parse(localStorage.getItem("tr.cache.v1") || "{}"); c[h + ":" + tl] = v; const ks = Object.keys(c); while(ks.length > 200) delete c[ks.shift()]; localStorage.setItem("tr.cache.v1", JSON.stringify(c)); }catch{} }
async function myMemory(q, pair){
  const u = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(q) + "&langpair=" + encodeURIComponent(pair);
  const j = await (await fetch(u, { cache: "no-store" })).json();
  const s = String((j && j.responseData && j.responseData.translatedText) || "");
  if(!s || /MYMEMORY WARNING|INVALID EMAIL|QUERY LENGTH LIMIT|NO QUERY SPECIFIED/i.test(s)) throw new Error("tr");
  return s;
}
function trChunks(s){
  const out = [];
  for(const p of String(s).split(/\n+/)){ let t = p.trim(); if(!t) continue;
    while(t.length > 450){ let k = t.lastIndexOf(" ", 450); if(k < 200) k = 450; out.push(t.slice(0, k)); t = t.slice(k).trim(); }
    if(t) out.push(t); }
  return out.length ? out : [String(s)];
}
// ---------- fiesta siempre en inglés + opción a otros idiomas ----------
// El aviso lo escribe la oficina en español, pero el pop-up abre SIEMPRE en
// inglés. Traduce en segundo plano con MyMemory (es->en) + caché, muestra el
// inglés en cuanto llega y deja un botón para ver el original en español.
// Si el idioma de la app es otro (fr, pt…), se suma el botón 🌐 existente
// que traduce del español a ese idioma.
function fiestaEnGet(src){ try{ const s = String(src || ""); if(!s.trim()) return ""; return trCacheGet(trHash(s), "en") || ""; }catch{ return ""; } }
async function fiestaFetchEn(src){
  const s = String(src || ""); if(!s.trim()) return "";
  const h = trHash(s), old = trCacheGet(h, "en");
  if(old) return old;
  const outs = [];
  for(const p of trChunks(s)) outs.push(await myMemory(p, "es|en"));
  const txt = outs.join("\n");
  trCacheSet(h, "en", txt);
  return txt;
}
function fiestaEnsureEn(f){
  if(!f) return;
  const id = String(f.id || "");
  const jobs = [];
  if(f.titulo && !fiestaEnGet(f.titulo)) jobs.push(fiestaFetchEn(f.titulo));
  if(f.mensaje && !fiestaEnGet(f.mensaje)) jobs.push(fiestaFetchEn(f.mensaje));
  if(f.oracion_hogar && !fiestaEnGet(f.oracion_hogar)) jobs.push(fiestaFetchEn(f.oracion_hogar));
  if(!jobs.length) return;
  (async () => {
    try{ await Promise.all(jobs); }catch{}
    try{
      const tEn = fiestaEnGet(f.titulo), mEn = fiestaEnGet(f.mensaje), oEn = fiestaEnGet(f.oracion_hogar);
      const showEs = state._fiestaEsId === id;
      if(showEs) return;
      const tEl = document.querySelector(`[data-fz-t="${CSS.escape(id)}"]`);
      if(tEl && tEn) tEl.textContent = tEn;
      const mEl = document.querySelector(`[data-fz-m="${CSS.escape(id)}"]`);
      if(mEl && mEn) mEl.textContent = mEn;
      const oEl = document.querySelector(`[data-fz-o="${CSS.escape(id)}"]`);
      if(oEl && oEn) oEn && (oEl.textContent = oEn);
    }catch{}
  })();
}
// Textos estáticos del armazón (hojas/modales): las pestañas ya las traduce
// renderTop; aquí van títulos, subtítulos, botones y etiquetas aria.
function renderStatic(){
  const set = (sel, txt) => { const el = $(sel); if(el) el.textContent = txt; };
  const setBtn = (sel, txt) => { const el = $(sel); if(el) el.textContent = txt; };
  set("#parishSheetTitle", t("followParish"));
  set("#parishSheetSub", t("followParishSub"));
  try{ $("#parishSheet")?.setAttribute("aria-label", t("followParish")); }catch(e){}
  setBtn("#parishSheet [data-action='sheet-close']", t("close"));
  setBtn("#langSheet [data-action='sheet-close']", t("done"));
  setBtn("#fontSheet [data-action='sheet-close']", t("done"));
  try{ $("#fontSheet")?.setAttribute("aria-label", t("fontT")); }catch(e){}
  set("#builderSheetTitle", t("customizeHome"));
  set("#builderSheetSub", t("customizeSub"));
  try{ $("#builderSheet")?.setAttribute("aria-label", t("customizeHome")); }catch(e){}
  setBtn("#builderSheet .btnNavy[data-action='sheet-close']", t("done"));
  setBtn("#builderSheet [data-action='builder-reset']", t("reset"));
  try{ document.querySelector(".bellBtn[data-action='bell']")?.setAttribute("aria-label", t("messages")); }catch(e){}
}
function newsRowHTML(n){
  const tag = `<span class="tag ${n.cat === "Iglesia" ? "gold" : n.cat === "País" ? "green" : ""}">${esc(newsCatLoc(n.cat))}</span>`;
  const meta = `<span class="small">· ${esc(newsDateLoc(n.date))}${n.src ? ` · ${esc(n.src)}` : ""}</span>`;
  const title = n.url
    ? `<div><b><a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.title)}</a></b></div>`
    : `<div><b>${esc(n.title)}</b></div>`;
  const tr = (n.live && (n.title || n.body)) ? `<div class="btnRow">${translateHTML((n.title || "") + "\n" + (n.body || ""))}</div>` : "";
  return `<div class="eventRow"><div style="flex:1">${tag} ${meta}${title}<div class="small">${esc(n.body)}</div>${tr}</div></div>`;
}
function allIntenciones(){ return mix(Sync.coll("intenciones"), state.intencionesExtra, INTENCIONES_SEED).filter(i=>!state.intencionesHidden.includes(i.id)); }
function muroAll(){ return mix(Sync.coll("muro"), state.muroExtra, MURO_SEED).filter(m=>!state.muroHidden.includes(m.id)); }
function fieles(){ const l=[...FIELES_SEED]; if(state.userName && !l.includes(state.userName)) l.unshift(state.userName+" ("+t("youTag")+")"); return l; }

// ---------- donativos ----------
const fmt$ = (n) => "$" + Math.round(+n || 0).toLocaleString("en-US");
function saveGiving(){ store.set("giving", state.giving); }
function gGoal(p){ if(Sync.online){ const sg = Sync.goalFor(p.id); if(sg != null) return +sg; } return +state.giving.goals[p.id] || +p.goal || 10000; }
function gReceived(pid){ const srv = Sync.coll("givingUpdates").filter(u=>u.pid===pid && u.amt != null).reduce((s,u)=>s+(+u.amt||0),0); const loc = Sync.migrated ? 0 : state.giving.gifts.filter(g=>g.pid===pid && g.status==="received").reduce((s,g)=>s+(+g.amt||0), 0); return srv + loc; }
function gRaised(p){ return (+p.raised0 || 0) + gReceived(p.id); }
function gUpdates(p){ const seen = new Set(), out = [...(p.updates || [])]; for(const u of [...Sync.coll("givingUpdates").filter(u=>u.pid===p.id && u.t), ...state.giving.updates[p.id] || []]){ const k = (u.d || "") + "|" + (u.t || ""); if(seen.has(k)) continue; seen.add(k); out.push(u); } return out; }
function gprojName(pid){ const p = GIVING_PROJECTS.find(x=>x.id===pid); const e = (GPROJN_I18N[pid]||{})[getLang()]; if(e) return e; return p ? p.name : pid; }
function gprojDesc(p){ const L = getLang(); if(L==="es") return p.desc; if(L==="en") return (p.descEn || p.desc); return (GPROJ_I18N[L]||{})[p.id] ?? (p.descEn || p.desc); }
function sacrLoc(){ const L = getLang(); if(L === "es") return SACRAMENT_INFO.es; if(L === "en") return SACRAMENT_INFO.en; return SACRAMENT_I18N[L] || SACRAMENT_INFO.en; }
function guideLoc(k){ const tab = (GUIDE_I18N[getLang()] || {})[k]; if(tab) return tab; const base = k === "adv" ? ADVIENTO_GUIDE : k === "fam" ? FAMILIA_ADVIENTO : REFLEX_FAMILIA; return getLang() === "en" ? base.en : base.es; }
function turnoLabel(id){ return (TURNOS_I18N[getLang()] || TURNOS_I18N.es)[id] ?? TURNOS_I18N.en[id] ?? id; }
// Carta del párroco: override editable (Contenidos → 💌 Carta); si el párroco aún no
// escribe, se muestra el mensaje de bienvenida fijo en el idioma actual.
function padreMsg(){
  const L = getLang();
  const o = (typeof PADRE === "object" && PADRE) ? PADRE : null;
  const pick = (o && (L === "en" ? o.en : o.es)) || (o && o.es) || null;
  if(pick && pick.body) return { title: pick.title || t("padreMsgT"), body: pick.body, sign: pick.sign || t("padreSig") };
  return { title: t("padreMsgT"), body: t("padreBody"), sign: t("padreSig") };
}
// Rango litúrgico: prefiere el rango real del leccionario en vivo (dayData.rank:
// "Memorial", "memoria", "Solemnity"... según fuente e idioma); si no lo hay,
// lo deduce del nombre de la fiesta con rankOf(). Devuelve "" si es feria.
function rankFor(ddRank, feast){
  const f = String(ddRank || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if(/solemn/.test(f)) return "solemnity";
  if(/optional|opcional|facultat/.test(f)) return "optional";
  if(/memorial|memoria|memoire/.test(f)) return "memorial";
  if(/feast|fiesta|festa|fete/.test(f)) return "feast";
  if(/sunday|domingo|domenica|dimanche|lord's day/.test(f)) return "sunday";
  return rankOf(feast);
}
function newsCatLoc(c){ return (NEWS_CAT[getLang()] || {})[c] ?? c; }
function roleLoc(r){ return (ROLE_I18N[getLang()] || {})[r] ?? r; }
function giftDate(g){ try{ return new Date(g.date).toLocaleString(localeOf(), { day:"numeric", month:"short", year:"numeric" }); }catch{ return g.date || ""; } }
function thankText(g){
  return t("thankTpl")
    .replace("{parish}", parish().name)
    .replace("{name}", g.name)
    .replace("{amt}", fmt$(g.amt))
    .replace("{proj}", gprojName(g.pid))
    .replace("{date}", giftDate({ date: g.credited || g.date }))
    .replace("{folio}", g.folio);
}

// ---------- voz alta (11 idiomas; latín suena con voz it-IT, respaldo es-ES) ----------
const VOICE_LANG = { es:"es", en:"en", pt:"pt", it:"it", la:"it", fr:"fr", zh:"zh", tl:"tl", vi:"vi", ar:"ar", ko:"ko" };
const VOICE_FIND = { tl:"fil", la:"it" };
let speakToken = 0;
function speak(text, onend){
  stopSpeak();
  if(!String(text || "").trim()){ try{ onend && onend(); }catch(e){} return; }
  try{
    const u = new SpeechSynthesisUtterance(text);
    const want = VOICE_LANG[getLang()]||"es";
    u.lang = {es:"es-ES",en:"en-US",pt:"pt-BR",it:"it-IT",la:"it-IT",fr:"fr-FR",zh:"zh-CN",tl:"fil-PH",vi:"vi-VN",ar:"ar-SA",ko:"ko-KR"}[getLang()]||"es-ES";
    u.rate = 0.95;
    const find = VOICE_FIND[getLang()] || want;
    let vs = null;
    try{ vs = speechSynthesis.getVoices().find(v=>v.lang && v.lang.toLowerCase().startsWith(find)); }catch(e){}
    if(!vs && getLang() === "la"){ try{ vs = speechSynthesis.getVoices().find(v=>v.lang && v.lang.toLowerCase().startsWith("es")); }catch(e){} }
    // La asignación de voz nunca debe impedir el habla: si el objeto de voz
    // falla (p. ej. WebView sin marcas válidas), se habla igual con u.lang.
    if(vs){ try{ u.voice = vs; }catch(e){} }
    u.onend = () => { state.speaking=false; onend && onend(); };
    u.onerror = () => { state.speaking=false; };
    speechSynthesis.speak(u); state.speaking = true;
  }catch{}
}
function stopSpeak(){ speakToken++; try{ speechSynthesis.cancel(); }catch{} stopMelody(); state.speaking=false; }

// ---------- melodías ----------
let audioCtx = null;
function playNotes(notes){
  stopSpeak();
  try{
    audioCtx = audioCtx || new (window.AudioContext||window.webkitAudioContext)();
    if (audioCtx.state==="suspended") audioCtx.resume();
    let tm = audioCtx.currentTime + 0.05;
    notes.forEach((f)=>{
      const o=audioCtx.createOscillator(), g=audioCtx.createGain();
      o.type="triangle"; o.frequency.value=f;
      g.gain.setValueAtTime(0.0001,tm); g.gain.exponentialRampToValueAtTime(0.22,tm+0.03);
      g.gain.exponentialRampToValueAtTime(0.0001,tm+0.3);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(tm); o.stop(tm+0.32); tm+=0.32;
    });
  }catch{}
}
function stopMelody(){ try{ if(audioCtx){ audioCtx.close(); audioCtx=null; } }catch{} }

// ---------- rosario y coronilla ----------
function rosarySteps(setKey){
  const set = rosarySetLoc(setKey);
  const s = [{k:"✠", t: sign()},
    {k:"Credo", t: prayerText("credo-apostoles")},
    {k:"Pater", t: prayerText("padrenuestro")},
    {k:"Ave 1 · F", t: prayerText("avemaria")},
    {k:"Ave 2 · S", t: prayerText("avemaria")},
    {k:"Ave 3 · C", t: prayerText("avemaria")},
    {k:"Gloria", t: prayerText("gloria")}];
  set.items.forEach((m, i)=>{
    s.push({k:`${i+1}º · ${mystName(setKey)}`, t:`${m}. ${prayerText("padrenuestro")}`});
    for(let a=1;a<=10;a++) s.push({k:`${i+1}º · Ave ${a}/10`, t: prayerText("avemaria")});
    s.push({k:"Gloria", t:`${prayerText("gloria")} ${fatima()}`});
  });
  s.push({k:"Salve", t: prayerText("salve")});
  s.push({k:"✠", t: prayerText("salve")});
  return s;
}
function chapletSteps(){
  const s = [{k:"✠", t: sign()},
    {k:"Pater", t: prayerText("padrenuestro")},
    {k:"Ave", t: prayerText("avemaria")},
    {k:"Credo", t: prayerText("credo-apostoles")}];
  const eternal = { es:"Padre Eterno, te ofrezco el Cuerpo y la Sangre, el Alma y la Divinidad de tu amadísimo Hijo, nuestro Señor Jesucristo, como propiciación de nuestros pecados y los del mundo entero.", en:"Eternal Father, I offer you the Body and Blood, Soul and Divinity of your dearly beloved Son, our Lord Jesus Christ, in atonement for our sins and those of the whole world.", la:"Pater aeterne, offero tibi Corpus et Sanguinem, Animam et Divinitatem dilectissimi Filii tui, Domini nostri Iesu Christi, in propitiationem pro peccatis nostris et totius mundi." };
  const small = { es:"Por su dolorosa Pasión, ten misericordia de nosotros y del mundo entero.", en:"For the sake of his sorrowful Passion, have mercy on us and on the whole world.", la:"Per acerbam Passionem eius, miserere nobis et totius mundi." };
  const holy = { es:"Santo Dios, Santo Fuerte, Santo Inmortal, ten piedad de nosotros y del mundo entero. (3 veces)", en:"Holy God, Holy Mighty One, Holy Immortal One, have mercy on us and on the whole world. (3 times)", la:"Sanctus Deus, Sanctus Fortis, Sanctus Immortalis, miserere nobis et totius mundi. (ter)" };
  const E = eternal[getLang()]||eternal.en||eternal.es, S = small[getLang()]||small.en||small.es, H = holy[getLang()]||holy.en||holy.es;
  for(let d=1; d<=5; d++){
    s.push({k:`${d} · Pater Aeternal`, t:E});
    for(let a=1;a<=10;a++) s.push({k:`${d} · ${a}/10`, t:S});
  }
  s.push({k:"Sanctus (3x)", t:H});
  s.push({k:"✠", t: chapEnd()});
  return s;
}
function goStep(kind, idx){
  const steps = kind==="rosary" ? rosarySteps(state.rosarySet) : chapletSteps();
  idx = Math.max(0, Math.min(steps.length-1, idx));
  if (kind==="rosary") state.rosaryStep = idx; else state.chapletStep = idx;
  renderPray();
  const auto = kind==="rosary" ? state.rosaryAuto : state.chapletAuto;
  if (auto){
    speak(steps[idx].k + ". " + steps[idx].t, ()=>{
      const cur = kind==="rosary" ? state.rosaryStep : state.chapletStep;
      const on = kind==="rosary" ? state.rosaryAuto : state.chapletAuto;
      if (on && cur < steps.length-1 && state.prayMode===(kind==="rosary"?"rosario":"coronilla")) goStep(kind, cur+1);
    });
  }
}

// ---------- calendario ----------
function weekdayDatesInMonth(cursor, weekdayIdx){
  const y=cursor.getFullYear(), m=cursor.getMonth(), out=[], d=new Date(y,m,1);
  while(d.getMonth()===m){ if(d.getDay()===weekdayIdx) out.push(new Date(d)); d.setDate(d.getDate()+1); }
  return out;
}
function eventDates(ev, cursor){
  if(ev.date){ const d=new Date(ev.date+"T12:00:00"); if(isNaN(d)) return [];
    return (d.getFullYear()===cursor.getFullYear()&&d.getMonth()===cursor.getMonth())?[d]:[]; }
  const dates = weekdayDatesInMonth(cursor, DAYKEY_IDX[ev.day]);
  if(ev.recurring==="Semanal") return dates;
  return dates.slice(0,1);
}
function nextOccurrence(ev, from=new Date()){
  if(ev.date){ const d=new Date(ev.date+"T12:00:00"); const a=new Date(from); a.setHours(0,0,0,0);
    if(!isNaN(d)&&d>=a&&(d-a)/86400000<=14) return d; return null; }
  const a = new Date(from); a.setHours(0,0,0,0);
  // Mensual (p. ej. "primer viernes"): solo el primer día-de-semana del mes
  // (o del siguiente si ya pasó), nunca "todos los viernes". Así eventos como
  // la Adoración del primer viernes o Pizza & Prayer no marcan ¡HOY! fuera de fecha.
  if(ev.recurring==="Mensual" && ev.day && DAYKEY_IDX[ev.day]!=null){
    for(let off=0; off<2; off++){
      const first = new Date(a.getFullYear(), a.getMonth()+off, 1);
      while(first.getDay()!==DAYKEY_IDX[ev.day]) first.setDate(first.getDate()+1);
      if(first>=a && (first-a)/86400000<=14) return first;
    }
    return null;
  }
  for(let i=0;i<14;i++){ const d=new Date(from); d.setDate(d.getDate()+i);
    if(d.getDay()===DAYKEY_IDX[ev.day]) return d;
  }
  return null;
}
function daysUntil(ev){
  const n = nextOccurrence(ev); if(!n) return 99;
  const a = new Date(); a.setHours(0,0,0,0);
  return Math.round((new Date(n.getFullYear(),n.getMonth(),n.getDate())-a)/86400000);
}
function visibleEvents(filter){
  if(filter==="Todas"||filter==="All") return allEvents();
  const idx = (CATS[getLang()]||CATS.es).indexOf(filter);
  const esCat = CATEGORIES[idx] ?? filter;
  return allEvents().filter(e=>e.category===esCat);
}
function downloadICS(ev){
  const n = nextOccurrence(ev) || new Date();
  const stamp = `${n.getFullYear()}${String(n.getMonth()+1).padStart(2,"0")}${String(n.getDate()).padStart(2,"0")}`;
  const ics = ["BEGIN:VCALENDAR","VERSION:2.0","BEGIN:VEVENT",`UID:${ev.id}@parroquia-demo`,`DTSTAMP:${stamp}T120000`,`SUMMARY:${ev.title}`,`LOCATION:${ev.location||""}`,`DESCRIPTION:${(ev.desc||"").slice(0,200)}`, "END:VEVENT","END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics],{type:"text/calendar"}));
  a.download = ev.id+".ics"; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
}
function ytId(url){
  const m = String(url||"").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
  return m?m[1]:null;
}

// ---------- Lecturas por capas: Layer 1 = citas (daily-*) + en vivo (litcal) ----------

// ---------- directorio + alertas inteligentes ----------
function mdNext(md){
  const parts = String(md||"").split("-").map(Number);
  if(parts.length<2 || !parts[0] || !parts[1]) return null;
  const now = new Date();
  let dt = new Date(now.getFullYear(), parts[0]-1, parts[1]);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if(dt < today) dt = new Date(now.getFullYear()+1, parts[0]-1, parts[1]);
  return dt;
}
function daysTo(dt){
  const a = new Date(); a.setHours(0,0,0,0);
  return Math.round((new Date(dt.getFullYear(),dt.getMonth(),dt.getDate())-a)/86400000);
}
function normMD(md){
  const m = String(md||"").match(/(\d{1,2})\D(\d{1,2})/);
  if(!m) return null;
  return `${m[1].padStart(2,"0")}-${m[2].padStart(2,"0")}`;
}
function collectAlerts(h){
  const out = [];
  [...state.directoryExtra, ...DIRECTORY_SEED].forEach(m=>{
    (m.birthdays||[]).forEach(b=>{
      const dt = mdNext(b.md); if(!dt) return;
      const n = daysTo(dt);
      if(n<=h) out.push({type:"bday", mid:m.id, family:m.family, contact:m.contact, phone:m.phone, email:m.email, name:b.name, md:b.md, date:dt, in:n});
    });
    if(m.anniversary && m.anniversary.md){
      const dt = mdNext(m.anniversary.md); if(!dt) return;
      const n = daysTo(dt);
      if(n<=h) out.push({type:"anniv", mid:m.id, family:m.family, contact:m.contact, phone:m.phone, email:m.email, name:m.anniversary.couple, md:m.anniversary.md, date:dt, in:n});
    }
  });
  const year = new Date().getFullYear();
  return out.filter(a=>!state.alertsDone[`${a.mid}|${a.md}|${year}`]).sort((x,y)=>x.in-y.in);
}
function whenLabel(n){
  if(n===0) return t("todayTag");
  if(n===1) return t("tomorrowTag");
  return `${t("inDays")} ${n}${t("daysShort")}`;
}
function telHref(ph){ return "tel:" + String(ph||"").replace(/[^+\d]/g,""); }
function fireAutoAlert(){
  try{
    if(!("Notification" in window) || Notification.permission!=="granted") return;
    if(!store.get("alerts.auto", false)) return;
    const al = collectAlerts(state.alertHorizon);
    if(!al.length) return;
    new Notification("Santa Cruz de la Cañada · " + t("soonDates"), {
      body: al.slice(0,4).map(x=>`${x.name} — ${whenLabel(x.in)}`).join("\n")
    });
  }catch{}
}
function alertRow(a){
  const dstr = a.date.toLocaleString(localeOf(),{day:"numeric", month:"long"});
  const cleanPh = String(a.phone||"").replace(/[^+\d]/g,"");
  return `<div class="eventRow"><div class="avatar">${a.type==="bday"?"🎂":"💒"}</div>
    <div style="flex:1"><b>${esc(a.name)}</b> <span class="tag ${a.in===0?"red":"gold"}">${esc(whenLabel(a.in))}</span>
      <div class="small">${a.type==="bday"?t("bdayTag"):t("wedTag")} · ${esc(dstr)} · ${esc(a.family)}</div>
      <div class="btnRow">
        ${cleanPh?`<a class="btn btnGhost" href="tel:${cleanPh}">${t("callBtn")}</a><a class="btn btnGhost" href="sms:${cleanPh}">${t("kind_note")} SMS</a>`:""}
        ${a.email?`<a class="btn btnGhost" href="mailto:${esc(a.email)}?subject=${encodeURIComponent((a.type==="bday"?t("bdayTag"):t("wedTag"))+" — "+a.name)}">✉️</a>`:""}
        <button class="btn btnNavy" data-action="alert-done" data-mid="${a.mid}" data-md="${a.md}">${t("markDone")}</button>
      </div></div></div>`;
}

// ---------- calendario Google de la parroquia (semana + Misas especiales) ----------
let gcalBusy = false;
async function refreshGCal(){
  if(gcalBusy) return; gcalBusy = true;
  try {
    const { events, live } = await getWeekEvents();
    state.gcal = { ready:true, events: events || [], live: !!live };
  } catch(e) { state.gcal = { ready:true, events: [], live:false }; }
  gcalBusy = false;
  try { if(state.tab === "home") renderHome(); } catch(e) {}
}
// ---------- mes visible: Google Calendar fusionado con los eventos fijos ----------
// Los eventos en vivo (funerales, Misas especiales, reuniones) se adaptan al formato
// de eventos fijos para que mes/semana/día muestren TODO junto, sin duplicar Misas de rutina.
function calAdapter(e){ const d=new Date((e.date||"")+"T12:00:00"); const dk=["sun","mon","tue","wed","thu","fri","sat"][d.getDay()]||"sun";
  const spec=isSpecialMass(e.t); return {id:"g:"+e.date+"|"+(e.s||"")+"|"+String(e.t||"").slice(0,60), title:String(e.t||"").slice(0,140), day:dk, date:e.date, time:fmtTime(e.s||""), location:e.l||"", category:spec?"Misa":"Comunidad", recurring:"Única", live:1}; }
function liveCalEvents(){ return ((state.calLive && state.calLive.events)||[]).filter(e=>!isRoutineMass(e.t)).map(calAdapter); }
function mergedEvents(filter){ const base=visibleEvents(filter); const seen=new Set(base.map(e=>((e.date||"")+"|"+String(e.title||"").toLowerCase().slice(0,28)))); const out=base.slice();
  // "Misa de Navidad" (fija) ya cubre ese día: no repetirla con el evento del calendario.
  const xmasDates=new Set(base.filter(e=>e.date&&/navidad/i.test(e.title||"")).map(e=>e.date));
  for(const ev of liveCalEvents()){ if(filter!=="Todas"&&filter!=="All"&&ev.category!==filter) continue; if(xmasDates.has(ev.date)&&/christmas/i.test(ev.title)) continue; const k=(ev.date||"")+"|"+ev.title.toLowerCase().slice(0,28); if(seen.has(k)) continue; seen.add(k); out.push(ev); } return out; }
let calLiveBusy = false;
async function ensureCalLive(){
  if(calLiveBusy) return; calLiveBusy = true;
  try{
    const c=state.calCursor||new Date(); const key=c.getFullYear()+"-"+c.getMonth();
    if(!(state.calLive&&state.calLive.key===key)){
      const first=toISO(new Date(c.getFullYear(),c.getMonth(),1)), last=toISO(new Date(c.getFullYear(),c.getMonth()+1,0));
      const r=await getRangeEvents(first,last); state.calLive={key, events:(r&&r.events)||[]};
      try { if(state.tab==="calendar"||state.tab==="more") renderCalendar(); } catch(e) {}
    }
  }catch(e){}
  calLiveBusy = false;
}

// ---------- sheets ----------
function openSheet(id){ $("#"+id)?.classList.add("open"); }
function closeSheets(){ $$(".sheet").forEach(s=>s.classList.remove("open")); }

// ---------- render ----------
function render(){
  // Cada sección va aislada: si una falla (p. ej. un dato viejo guardado en
  // este dispositivo), las demás y el cambio de pestaña siguen funcionando.
  try{ stopSpeak(); }catch(e){}
  try{ applyFont(); }catch(e){}
  try{ renderGate(); }catch(e){}
  try{ document.documentElement.lang = getLang(); }catch(e){}
  try{ document.documentElement.dir = (LANGS.find(l=>l.id===getLang())||{}).dir || "ltr"; }catch(e){}
  try{ $("#appCol").dir = (LANGS.find(l=>l.id===getLang())||{}).dir || "ltr"; }catch(e){}
  try{ renderStatic(); }catch(e){}
  try{ renderVisitorBar(); }catch(e){}
  const sections = [renderTop, renderHome, renderReadings, renderCommunity, renderPray, renderCalendar, renderVocacion, renderMore];
  for(const f of sections){ try{ f(); }catch(e){ console.warn("[render]", f.name, String((e && e.message) || e).slice(0, 200)); } }
  try{ loadBulletinLive(); }catch(e){}
  try{ ensureLiveNews(); }catch(e){}
  $$(".tabBtn").forEach(b=>b.classList.toggle("active", b.dataset.tab===state.tab));
  $$(".view").forEach(v=>v.classList.toggle("active", v.id==="view-"+state.tab));
}
function renderTop(){
  const p = parish();
  $("#parishNameEl").textContent = p.name;
  $("#parishCityEl").textContent = p.city;
  const wdi = new Date(state.readingDate+"T12:00:00").getDay();
  const wStatic = weekDay(wdi);
  // Fiesta/rango reales del día (leccionario), no la semana fija de ejemplo:
  const ddTop = (state.litcalDate === toISO(new Date()) && state.dayData) ? state.dayData : null;
  const dlTop = dailyFor(state.readingDate);
  const feast = (ddTop && ddTop.feast) || (dlTop && dlTop.feast) || wStatic.feast;
  const season = (ddTop && ddTop.season) || wStatic.season;
  const rkTop = rankFor(ddTop && ddTop.rank, feast);
  const rank = rkTop ? saintRankLabel(rkTop) : wStatic.rank;
  $("#seasonEl").innerHTML = `<span class="pill">${esc(season)}</span><span>${esc(feast)} · ${esc(rank)}</span>`;
  $("#unreadDot").hidden = !store.get("msgs.unread", true);
  const lq = $("#langQuickBtn");
  if(lq) lq.textContent = getLang() === "es" ? "EN" : "ES";
  // tab labels
  const labels = {home:t("tab_home"),readings:t("tab_readings"),community:t("tab_community"),pray:t("tab_pray"),calendar:t("tab_calendar"),vocacion:t("tab_vocacion"),more:t("tab_more")};
  $$(".tabBtn").forEach(b=>{ const ic = b.querySelector(".ic")?.outerHTML||""; b.innerHTML = ic + labels[b.dataset.tab]; });
}

// ---------- INICIO ----------
// Helpers "Hoy en la parroquia": Misas de hoy (calendario real), lecturas, santo, ministros.
function celebFull(code){
  const c = String(code||"").trim();
  if(!c) return "";
  if(/^HC$/i.test(c)) return "Rev Father Hernando Cortes, SF";
  if(/^SL$/i.test(c)) return "Rev Father Sebastian Lee, SF";
  if(/^JP$/i.test(c)) return "Rev Father John Plans, SF";
  return c;
}
function ministryForTime(t){
  // t = "07:00" -> busca "7:00" en las claves del ministerio ("7:00 AM", "10:30 AM"...)
  const m = String(t||"").match(/^(\d{1,2}):(\d{2})/);
  if(!m) return null;
  let h = +m[1]; const mm = m[2];
  const h12 = ((h+11)%12)+1;
  const keys = Object.keys(state.ministry||{});
  const cand = keys.find(k=>k.startsWith(h12+":"+mm)) || keys.find(k=>k.startsWith(h12+":"));
  if(!cand) return null;
  const srv = (Sync.online && Sync.ministrySrv && Sync.ministrySrv[cand]) || {};
  return { mass:cand, roles:{ ...(state.ministry[cand]||{}), ...srv } };
}
// ---------- Programa de ministros por Misa (Excel de la oficina) ----------
// MINISTRY_SCHED: { "2026-12-05": { sat530:{L,E,U}, sun0700:{...}, ... }, ... }
// L = Lectores, E = Ministros de la Eucaristía, U = Ujieres. Nombres tal cual.
function schedWeekendKey(iso){
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/); if(!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  if(d.getDay() === 6) return iso;
  if(d.getDay() === 0){ d.setDate(d.getDate() - 1); return toISO(d); }
  return null;
}
function schedSlotFor(t, pl, iso){
  if(!/holy cross/i.test(String(pl || ""))) return null;
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/); if(!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  const hm = String(t || "").slice(0, 5);
  if(d.getDay() === 6 && hm === "17:30") return "sat530";
  if(d.getDay() === 0){
    if(hm === "07:00") return "sun0700";
    if(hm === "08:30") return "sun0830";
    if(hm === "10:30") return "sun1030";
    if(hm === "12:30") return "sun1230";
    if(hm === "18:00") return "sun1800";
  }
  return null;
}
function schedForMass(iso, t, pl){
  const wk = schedWeekendKey(iso), slot = schedSlotFor(t, pl, iso);
  if(!wk || !slot) return null;
  const w = MINISTRY_SCHED[wk];
  if(!w || !w[slot]) return null;
  return w[slot];
}
function schedWeekendLabel(wk){
  try{
    const p = String(wk).split("-").map(Number);
    const sat = new Date(p[0], p[1] - 1, p[2]), sun = new Date(p[0], p[1] - 1, p[2] + 1);
    const f = (d) => d.toLocaleDateString(localeOf(), { day: "numeric", month: "short" });
    return f(sat) + " – " + sun.toLocaleDateString(localeOf(), { day: "numeric", month: "short", year: "numeric" });
  }catch{ return wk; }
}
function schedCurrentWeekend(){
  try{
    const now = new Date();
    for(let k = 0; k < 10; k++){
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k);
      if(d.getDay() === 6 || d.getDay() === 0){
        const wk = schedWeekendKey(toISO(d));
        if(wk && MINISTRY_SCHED[wk]) return wk;
      }
    }
    const today = toISO(now);
    if(today < MINISTRY_SCHED_WEEKENDS[0]) return MINISTRY_SCHED_WEEKENDS[0];
  }catch{}
  return MINISTRY_SCHED_WEEKENDS[MINISTRY_SCHED_WEEKENDS.length - 1];
}
function schedWeekendHTML(wk){
  const w = MINISTRY_SCHED[wk];
  if(!w) return `<p class="small">${esc(t("schedNoData"))}</p>`;
  const line = (names, lk, em) => `<div class="small">${em} <b>${esc(t(lk))}:</b> ${(names && names.length) ? esc(names.join(" · ")) : "—"}</div>`;
  return MINISTRY_SCHED_SLOTS.map(s => {
    const e = w[s.id] || { L: [], E: [], U: [] };
    return `<div class="massToday"><div class="massPlace">⏰ ${esc(dayName(s.day))} ${esc(s.time)}</div>`
      + line(e.L, "schedLectors", "📖") + line(e.E, "schedEuch", "🍷") + line(e.U, "schedUshers", "🚪") + `</div>`;
  }).join("");
}
// ---------- Horario completo + agenda semanal (Inicio) ----------
// Hero: horario agrupado — Misas de domingo (vigilia + domingo) y entre semana.
function massFullHTML(p){
  const EN = getLang() === "en";
  const chip = (arr) => (arr || []).map(x=>`<span class="chip">✳ ${esc(x)}</span>`).join("");
  const sunLbl = EN ? "Sunday Masses:" : "Misas de domingo:";
  const wkLbl = EN ? "Weekday Masses:" : "Misas entre semana:";
  let h = `<div class="massDay"><b>${esc(sunLbl)}</b>${chip(p.massTimes.Saturday)}${chip(p.massTimes.Sunday)}</div>`;
  if(p.massTimes.Daily && p.massTimes.Daily.length)
    h += `<div class="massDay"><b>${esc(wkLbl)}</b>${chip(p.massTimes.Daily)}</div>`;
  return h;
}
// Agenda de 7 días para "Esta semana en la parroquia". No toca el Calendario.
// Solo Holy Cross (Santa Cruz): lista blanca por lugar. Fuera Sagrada
// Familia/Holy Family y Santuario de Chimayó… y fuera las filas sin lugar
// (eran de otros calendarios y se colaban como si fueran de Santa Cruz).
function isHomeMass(mm){ return /holy cross|santa cruz/.test(norm(String((mm && mm.pl) || ""))); }
// Minutos desde "07:00" o "7:00 PM" (para hallar la próxima Misa de hoy).
function toMinOf(t){ const m = String(t||"").match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i); if(!m) return -1; let h=+m[1]; const ap=(m[3]||"").toUpperCase(); if(ap==="PM"&&h<12)h+=12; if(ap==="AM"&&h===12)h=0; return h*60+(+m[2]); }
function firstMass(list){ const s=(list||[]).filter(x=>toMinOf(x.t)>=0).sort((a,b)=>toMinOf(a.t)-toMinOf(b.t)); return s[0]||null; }
// Color litúrgico (nombres en ES o EN) → color del punto en la bienvenida.
function litDotHex(c){
  const k = norm(String(c||""));
  if(/blanco|white/.test(k)) return "#EDE7D8";
  if(/verde|green/.test(k)) return "#2E7D4F";
  if(/morado|purple|violet/.test(k)) return "#6A4C93";
  if(/rojo|red/.test(k)) return "#B03A2E";
  if(/rosa|rose/.test(k)) return "#D78BA8";
  if(/azul|blue/.test(k)) return "#2F6DB9";
  if(/negro|black/.test(k)) return "#333333";
  return "#B8860B";
}
function weekAgendaHTML(){
  const EN = getLang() === "en";
  if(!state.gcal.ready) return `<p class="small">⏳ ${esc(t("loadingCal"))}</p>`;
  const gEvT = (state.gcal && state.gcal.events) || [];
  const evIcon = (s) => /funeral|difun|memorial/i.test(s || "") ? "✝️"
    : /boda|wedding|matrimonio/i.test(s || "") ? "💒"
    : /quince/i.test(s || "") ? "👑"
    : /bauti|baptism/i.test(s || "") ? "💧"
    : /unci|anoint/i.test(s || "") ? "🕊️"
    : /confes/i.test(s || "") ? "🕊️"
    : isSpecialMass(s) ? "🕯️" : (isGroupMeeting(s) ? "👥" : "📌");
  const dayL = (iso) => { try{ return new Date(iso + "T12:00:00").toLocaleDateString(localeOf(), { weekday:"long", day:"numeric", month:"short" }); }catch(e){ return iso; } };
  const mainName = parish().name;
  let h = "";
  for(let k = 0; k < 7; k++){
    const dt = new Date(); dt.setDate(dt.getDate() + k);
    const iso = toISO(dt), isSat = dt.getDay() === 6;
    const lines = [];
    try{
      for(const mm of (schedMasses(iso) || []).filter(isHomeMass)){
        // Si el calendario ya muestra esa Misa de Navidad con su nombre, no repetirla.
        if(gEvT.some(x=>x && x.date===iso && /christmas/i.test(x.t||"") && String(x.s||"").slice(11,16)===String(mm.t||"").slice(0,5))) continue;
        const mtm = String(mm.t || "").match(/(\d{1,2}):(\d{2})/);
        let hr = mtm ? +mtm[1] : 0;
        if(/PM/i.test(String(mm.t || "")) && hr < 12) hr += 12;
        const vig = isSat && hr >= 16;
        // Celebrante solo si la oficina lo editó para esa fecha: el horario
        // generado trae nombres viejos y salían equivocados.
        const cel = schedOverridden(iso) ? String(mm.ce || "").split("·").map(celebFull).filter(Boolean).join(" · ") : "";
        const nInt = (mm.int || []).length;
        lines.push(`<div class="small">⏰ <b>${esc(mm.t || "")}</b>${vig ? ` <span class="tag gold">${esc(EN ? "Vigil" : "Vigilia")}</span>` : ""} · ⛪ ${esc(mm.pl || mainName)}${cel ? ` · 🙏 ${esc(cel)}` : ""}${nInt ? ` · 🕯️ ${nInt} ${esc(EN ? "intent." : "int.")}` : ""}</div>`);
      }
    }catch(e){}
    for(const e of gEvT.filter(x => x && x.date === iso && !isRoutineMass(x.t))){
      lines.push(`<div class="small">${evIcon(e.t)} <b>${esc(e.t)}</b>${e.s && e.s.length > 10 ? ` · ${esc(fmtTime(e.s))}` : ""}${e.l ? ` · ${esc(e.l)}` : ""}</div>`);
    }
    h += `<div class="todayBlock"><h4 style="text-transform:capitalize">${esc(dayL(iso))}</h4>${lines.length ? lines.join("") : `<p class="small">—</p>`}</div>`;
  }
  const pp = parish();
  h += `<div class="small" style="margin-top:6px">🕊️ <b>${esc(t("confessionT"))}:</b> ${esc(parStr(pp.confession))} · ✨ <b>${esc(t("adorationT"))}:</b> ${esc(parStr(pp.adoration))}</div>`;
  return h;
}
// ---------- Estudio pastoral: fiesta de portada + cartas programadas ----------
// Lee de PastoralPub (Supabase con respaldo local). No sustituye la 💌 Carta
// del Párroco fija: la fiesta va PRIMERO en el Inicio y las cartas programadas
// se listan ordenadas justo antes de ella; lo pasado/futuro se oculta solo.
function fiestaThemeOf(f){ const th = String((f && f.tema_visual) || "ordinario"); return ["navidad","cuaresma","pascua","patronal","ordinario"].includes(th) ? th : "ordinario"; }
// Pop-up de entrada: abre SIEMPRE en inglés (una vez por sesión).
// La oficina lo escribe en español; aquí se muestra la traducción al inglés
// en cuanto llega (caché local) + botón para ver el original en español +
// botón 🌐 a otros idiomas cuando la app está en otro idioma.
function fiestaEntryHTML(f){
  const emo = { navidad:"🎄", cuaresma:"✝️", pascua:"🌅", patronal:"⛪", ordinario:"✠" }[fiestaThemeOf(f)];
  const full = state._fiestaFull === f.id;
  const id = String(f.id || "");
  const showEs = state._fiestaEsId === id;
  const tEn = fiestaEnGet(f.titulo);
  const mEn = fiestaEnGet(f.mensaje);
  const titleShown = showEs ? f.titulo : (tEn || f.titulo);
  const msgShown = showEs ? f.mensaje : (mEn || f.mensaje);
  const needTr = (!showEs && f.titulo && !tEn) ? `<div class="small">⏳ Translating to English…</div>` : "";
  const L = getLang();
  const otherBtn = (L !== "es" && L !== "en") ? translateHTML(((f.titulo || "") + "\n" + (f.mensaje || ""))) : "";
  const toggleBtn = showEs
    ? `<button class="btn btnGhost light" data-action="fiesta-toggle-es" data-id="${esc(id)}">🇺🇸 See in English</button>`
    : `<button class="btn btnGhost light" data-action="fiesta-toggle-es" data-id="${esc(id)}">👁 Ver original (ES)</button>`;
  return `<div class="fiestaOverlay" data-action="fiesta-dismiss" data-id="${esc(id)}">`
    + `<div class="fiestaModal fiestaEntry theme-${fiestaThemeOf(f)}" role="dialog" aria-label="${esc(titleShown)}">`
    + `<div class="fiestaEmoji big" aria-hidden="true">${emo}</div>`
    + `<h3 data-fz-t="${esc(id)}">${esc(titleShown)}</h3>`
    + needTr
    + (full && f.mensaje ? `<p class="fiestaMsg" data-fz-m="${esc(id)}">${esc(msgShown)}</p>` : "")
    + `<div class="btnRow col">`
    + (!full && f.mensaje ? `<button class="btn btnNavy" data-action="fiesta-leer" data-id="${esc(id)}">📖 Keep reading</button>` : "")
    + (full && f.oracion_hogar ? `<button class="btn btnGold bigBtn" data-action="fiesta-oracion" data-id="${esc(id)}">🙏 Prayer to pray at home</button>` : "")
    + (full ? `<button class="btn btnNavy" data-action="fiesta-escuchar" data-id="${esc(id)}">🔊 Listen</button>` : "")
    + `<button class="btn btnGhost light" data-action="fiesta-dismiss" data-id="${esc(id)}">✕ Close · Continue to the app</button>`
    + toggleBtn + otherBtn
    + `</div></div></div>`;
}function cartaPastoralHTML(c){
  const fmt = (iso) => { try { return new Date(iso + "T12:00:00").toLocaleDateString(localeOf(), { day:"numeric", month:"short" }); } catch(e){ return iso; } };
  return `<section class="card cartaProg" id="pastoral-${esc(String(c.id||""))}"><h3>💌 ${esc(c.titulo)}</h3>`
    + (c.subtitulo ? `<p class="sub">${esc(c.subtitulo)}</p>` : "")
    + `<p class="small">📅 ${esc(fmt(c.fecha_inicio))} → ${esc(fmt(c.fecha_fin))}</p>`
    + `<p style="font-size:14.5px;line-height:1.65;white-space:pre-line">${esc(c.mensaje)}</p>`
    + `<div class="btnRow">${translateHTML(((c.titulo || "") + "\n" + (c.mensaje || "")))}</div>`
    + (c.oracion_hogar ? `<details class="ordDet"><summary>🙏 ${esc(t("fiestaHomePrayer"))}</summary><div class="ordSec"><p class="prayerText">${esc(c.oracion_hogar)}</p><div class="btnRow"><button class="btn btnGhost" data-action="fiesta-escuchar" data-id="${esc(c.id)}">${esc(t("listen"))}</button></div></div></details>` : "")
    + `</section>`;
}
function fiestaModalHTML(f){
  const id = String(f.id || "");
  const showEs = state._fiestaEsId === id;
  const tEn = fiestaEnGet(f.titulo);
  const oEn = fiestaEnGet(f.oracion_hogar);
  const titleShown = showEs ? f.titulo : (tEn || f.titulo);
  const orShown = showEs ? f.oracion_hogar : (oEn || f.oracion_hogar);
  const L = getLang();
  const otherBtn = (L !== "es" && L !== "en") ? translateHTML(((f.titulo || "") + "\n" + (f.oracion_hogar || ""))) : "";
  const toggleBtn = showEs
    ? `<button class="btn btnGhost" data-action="fiesta-toggle-es" data-id="${esc(id)}">🇺🇸 See in English</button>`
    : `<button class="btn btnGhost light" data-action="fiesta-toggle-es" data-id="${esc(id)}">👁 Ver original (ES)</button>`;
  return `<div class="fiestaOverlay" data-action="fiesta-cerrar">`
    + `<div class="fiestaModal theme-${fiestaThemeOf(f)}" role="dialog" aria-label="${esc(titleShown)}">`
    + `<h3>🙏 Prayer to pray at home</h3>`
    + `<p class="small" data-fz-t="${esc(id)}">${esc(titleShown)}</p>`
    + `<p class="homePrayer" data-fz-o="${esc(id)}">${esc(orShown)}</p>`
    + `<div class="btnRow"><button class="btn btnNavy" data-action="fiesta-escuchar" data-id="${esc(id)}">🔊 Listen</button>`
    + `<button class="btn btnGold" data-action="fiesta-cerrar">Close</button></div>`
    + `<div class="btnRow">${toggleBtn}${otherBtn}</div>`
    + `</div></div>`;
}
function renderHome(){
  const p = parish();
  const w = weekDay(new Date().getDay());
  const upcoming = [...allEvents()].sort((a,b)=>daysUntil(a)-daysUntil(b)).slice(0,4);
  const doy = Math.floor((Date.now() - new Date(new Date().getFullYear(),0,0).getTime())/864e5);
  const ins = insp(doy % Math.max(1, INSPIRATIONS.length));
  const b = allBulletins()[0];
  const rems = state.reminders.map(id=>allEvents().find(e=>e.id===id)).filter(Boolean)
    .sort((a,b2)=>daysUntil(a)-daysUntil(b2)).slice(0,3);
  const nw = allNews()[0];
  const hi = state.userName ? `${esc(state.userName.split(" ")[0])}` : t("hi");
  const mt = (arr) => arr.map(x=>`<span class="chip">✳ ${esc(parStr(x))}</span>`).join("");
  const cards = [];
  // ===== ESTUDIO PASTORAL: pop-up de fiesta al entrar + cartas programadas =====
  // La fiesta NO ocupa espacio en el Inicio: saluda una vez por sesión y al
  // cerrar la app queda limpia. Sin fiesta vigente no aparece nada.
  let fiestaEntry = "";
  try {
    const fz = PastoralPub.activeFiesta();
    if(fz){
      let seen = false;
      try{ seen = sessionStorage.getItem("pastoral.fiesta.seen." + fz.id) === "1"; }catch(e3){}
      if(!seen) fiestaEntry = fiestaEntryHTML(fz);
    }
  } catch(e2){}
  const cartasProg = [];
  try { for(const cc of PastoralPub.activeCartas()) cartasProg.push({ id:"pastoral-" + cc.id, html: cartaPastoralHTML(cc) }); } catch(e2){}
  let fiestaModal = "";
  try { if(state._fiestaOpen){ const fo = PastoralPub.get(state._fiestaOpen); if(fo && fo.oracion_hogar) fiestaModal = fiestaModalHTML(fo); } } catch(e2){}
  // ===== HOY EN LA PARROQUIA: 1 Misa (lecturas+ordinario) · 2 intenciones por Misa · 3 especiales · 4 santo · 5 próxima semana =====
  let todayHtml = "";
  let welcomeHtml = "";
  try{
    const tIso = toISO(new Date());
    const tD = new Date(tIso+"T12:00:00");
    const tStr = tD.toLocaleDateString(localeOf(), {weekday:"long", day:"numeric", month:"long", year:"numeric"});
    // Solo Santa Cruz y capillas (como en el boletín y el calendario de intenciones): fuera Sagrada Familia/Holy Family y Santuario.
    const allSched = schedMasses(tIso);
    const schedList = allSched.filter(isHomeMass);
    const tDaily = dailyFor(tIso);
    const tDd = (state.dayData && state.litcalDate===tIso) ? state.dayData : null;
    const tFeast = (tDd&&tDd.feast)?tDd.feast:(tDaily?tDaily.feast:"");
    const tColor = (tDd&&tDd.color)?tDd.color:(tDaily?tDaily.color:"");
    let tCites = [];
    if(tDd&&tDd.citations&&(tDd.citations.first||tDd.citations.gospel)){
      const cc=tDd.citations;
      if(cc.first) tCites.push(cc.first);
      if(cc.psalm) tCites.push(cc.psalm);
      if(cc.second) tCites.push(cc.second);
      if(cc.gospel) tCites.push(cc.gospel);
    } else if(tDaily){ tCites = tDaily.readings.map(r=>r.citation); }
    const tSaint = saintsForDay(tFeast, tIso.slice(5), getLang())[0] || null;
    // — 0 · Bienvenida + próxima Misa (tiempo litúrgico con su color) —
    const ENh = getLang() === "en";
    const tSeason = (tDd&&tDd.season)||(tDaily&&tDaily.season)||"";
    const nowMin = new Date().getHours()*60+new Date().getMinutes();
    let nxMass = firstMass(schedList.filter(mm=>toMinOf(mm.t)>=nowMin)), nxMorrow = false, nxIso = tIso;
    if(!nxMass){ const td1 = new Date(); td1.setDate(td1.getDate()+1); nxIso = toISO(td1); try{ nxMass = firstMass(schedMasses(nxIso).filter(isHomeMass)); nxMorrow = !!nxMass; }catch(e){} }
    const nxCel = (nxMass && schedOverridden(nxIso)) ? String(nxMass.ce||"").split("·").map(s=>celebFull(s)).filter(Boolean).join(" · ") : "";
    const nxInt = nxMass ? (nxMass.int||[]).length : 0;
    let nCartas = 0; try{ nCartas = PastoralPub.activeCartas().length; }catch(e){}
    welcomeHtml = `<section class="welcomeCard">
      <span class="wkSeason"><span class="litDot" style="background:${litDotHex(tColor)}"></span>${esc(tSeason||tFeast||(ENh?"Ordinary Time":"Tiempo Ordinario"))}</span>
      <h2>${esc(tFeast||parish().name)}</h2>
      <div class="wkDate">${esc(tStr)}</div>
      ${nxMass?`<div class="nextMass"><div class="nm">${nxMorrow?(ENh?"Tomorrow · First Mass":"Mañana · Primera Misa"):(ENh?"Next Mass":"Próxima Misa")}</div>
        <div class="big">⏰ ${esc(nxMass.t||"")} · ⛪ ${esc(nxMass.pl||parish().name)}</div>
        <div class="sub">${nxCel?`🙏 ${esc(nxCel)} · `:""}🕯️ ${nxInt||"—"} ${esc(ENh?"intent.":"int.")}</div></div>`
      :`<div class="nextMass"><div class="nm">${esc(ENh?"Confessions":"Confesiones")}</div>
        <div class="sub">🕊️ ${esc(t("confessionT"))}: ${esc(parStr(p.confession))}</div></div>`}
      ${nxMass?`<div class="sub" style="margin-top:8px;opacity:.92">🕊️ ${esc(t("confessionT"))}: ${esc(parStr(p.confession))}</div>`:""}
    </section>
    <div class="quickGrid">
      <button class="quickBtn" data-action="tab" data-tab="calendar"><div class="ic">🕯️</div><div class="t">${esc(ENh?"Mass Times":"Horarios de Misa")}</div><div class="d">${esc(ENh?"Masses & events":"Misas y eventos")}</div></button>
      <button class="quickBtn" data-action="home-carta"><div class="ic">💌</div><div class="t">${esc(ENh?"Priest Letter":"Carta del Párroco")}${nCartas?`<span class="cnt">${nCartas}</span>`:""}</div><div class="d">${esc(ENh?"Programmed letters":"Cartas programadas")}</div></button>
      <button class="quickBtn" data-action="jump" data-to="sec-home-pray"><div class="ic">🙏</div><div class="t">${esc(ENh?"Prayer Request":"Pedir Oración")}</div><div class="d">${esc(ENh?"Prayer / Intention":"Oración / Intención")}</div></button>
      <button class="quickBtn" data-action="jump" data-to="sec-home-bulletin"><div class="ic">📢</div><div class="t">${esc(ENh?"Notices":"Avisos")}</div><div class="d">${esc(ENh?"Bulletin":"Boletín")}</div></button>
    </div>`;
    // — 1 · La Misa: solo citas + fiesta (el texto completo vive en la pestaña Lecturas) —
    const readHtml = tCites.length
      ? `<div class="readCite">📖 ${tCites.map(c=>esc(c)).join(" · ")}</div>
         ${tFeast?`<div class="small"><b>${esc(tFeast)}</b>${tColor?` · ${esc(litColorName(tColor))}`:""}</div>`:""}`
      : `<p class="small">${esc(t("seeReadingsTab"))}</p>`;
    // — 2 · Intenciones de cada Misa del día (celebrante + ministros) —
    const genSched = t("genSched");
    const gEvT = (state.gcal && state.gcal.events) || [];
    const massHtml = schedList.length ? schedList.map((mm)=>{
      const nInt = (mm.int||[]).length;
      // Misa especial del calendario a esta misma hora (funeral, boda...): se muestra como aparece.
      const spec = gEvT.find(e=>e && e.date===tIso && isSpecialMass(e.t) && String(e.s||"").slice(11,16)===String(mm.t||"").slice(0,5));
      const sumTail = spec ? `✝ ${esc(String(spec.t||"").slice(0,90))}` : `🕯️ ${nInt||t("noIntentShort")}`;
      const mins = ministryForTime(mm.t);
      // Programa de la oficina para esta Misa (lectores, eucaristía, ujieres del fin de semana)
      const sch = schedForMass(tIso, mm.t, mm.pl);
      const schHtml = sch ? [["L","schedLectors","📖"],["E","schedEuch","🍷"],["U","schedUshers","🚪"]]
        .map(([k, lk, em]) => (sch[k] && sch[k].length) ? `${em} ${esc(t(lk))}: <b>${esc(sch[k].join(" · "))}</b>` : "").filter(Boolean).join("<br>") : "";
      // Celebrante solo si la oficina lo puso para esa fecha (el generado está viejo).
      const cel = schedOverridden(tIso) ? String(mm.ce||"").split("·").map(s=>celebFull(s)).filter(Boolean).join(" · ") : "";
      const ints = (mm.int||[]).map(x=>`<div class="intentLine">• ${esc(x)}</div>`).join("");
      // Si hay programa de la oficina, sus Lectores mandan (el fijo suele decir "Por asignar").
      const staticRoles = (sch && sch.L && sch.L.length) ? ["Sacerdote","Diácono","Encargado/a de Misa","Coro"] : ["Sacerdote","Diácono","Encargado/a de Misa","Lectores","Coro"];
      const minList = mins ? staticRoles
        .map(r=>mins.roles[r]&&mins.roles[r]!=="Por asignar"?`${esc(roleLoc(r))}: <b>${esc(mins.roles[r])}</b>`:"").filter(Boolean).join(" · ") : "";
      return `<details class="massToday"><summary>⏰ <b>${esc(mm.t||"")}</b> · ⛪ ${esc(mm.pl||parish().name)} · ${sumTail}</summary>
        ${cel?`<div class="small">🙏 <b>${esc(t("celebrantIs"))}:</b> ${esc(cel)}${mm.de?` · ${esc(t("deaconShort"))} ${esc(mm.de)}`:""}</div>`:""}
        ${ints?`<div style="margin-top:4px">${ints}</div>`:""}
        ${mins&&minList?`<div class="small" style="margin-top:4px">🙌 <b>${esc(t("ministersL"))}:</b> ${minList}</div>`:""}
        ${schHtml?`<div class="small" style="margin-top:4px">${schHtml}</div>`:""}</details>`;
    }).join("") : `<p class="small">${esc(genSched)}</p>`;
    // (Celebraciones especiales eliminadas: ya viven en "Esta semana" de arriba.)
    // — 4 · Santo del día (bio completa, era junto al nombre) —
    const saintBio = String(tSaint && tSaint.bio || "");
    const saintHtml = tSaint
      ? `<div class="saintToday">${tSaint.image?`<img class="saintImg" src="${esc(tSaint.image)}" alt="${esc(tSaint.name)}" loading="lazy">`:`<div class="avatar" aria-hidden="true">${esc(String(tSaint.name||"?").replace(/^(San|Santa|Santo|Beato|Beata|The|A)\s*/i,"").slice(0,1))}</div>`}
          <div style="flex:1;min-width:0"><b style="font-size:17px">${esc(tSaint.name)}</b>${tSaint.era?` <span class="small">· ${esc(tSaint.era)}</span>`:""}
          ${(tSaint.patron&&tSaint.patron.length)?`<div class="small" style="margin-top:2px">🛡️ ${esc(tSaint.patron.slice(0,4).join(" · "))}</div>`:""}
          ${saintBio?`<details class="ordDet"><summary>📖 ${esc(ENh?"See more":"Ver más")}</summary><div class="ordSec"><div style="font-size:14.5px;line-height:1.55">${esc(saintBio)}</div></div></details>`:""}</div></div>`
      : `<p class="small">${esc(t("ferialNote"))}</p>`;
    // — 4b · Nos unimos en oración: intención de los Hijos (manyanet-us.org) + celebraciones del día + TODAS las intenciones de la gente —
    const SONS_INTENTION = t("sonsIntent");
    const SONS_PRAYER = t("sonsPrayer");
    const sonsHtml = `<div class="massToday"><div class="massPlace">🕊️ ${esc(t("sonsTitle"))}</div>
      <div class="intentLine">• <b>${esc(SONS_INTENTION)}</b></div>
      <div class="small">${esc(t("sonsAdvoc"))}</div>
      <details class="ordDet"><summary>📜 ${esc(t("sonsPrayerT"))}</summary>
        <div class="small" style="white-space:pre-line">${esc(SONS_PRAYER)}</div>
        <div class="btnRow"><button class="btn btnGhost" data-action="ext" data-url="https://www.manyanet-us.org/vocations-support-prayer">manyanet-us.org ↗</button></div>
      </details></div>`;
    const bdayToday = collectAlerts(0);
    const intAll = allIntenciones();
    const gEv = (state.gcal && state.gcal.events) || [];
    // Las Misas especiales ya se listan abajo en "Esta semana" (🕯️): aquí solo el resumen para no duplicar.
    const nSpec = gEv.filter(e=>isSpecialMass(e.t)).length;
    const rezHtml = sonsHtml
      + (bdayToday.length?bdayToday.map(a=>`<div class="small">${a.type==="bday"?"🎂":"💒"} <b>${esc(a.name)}</b> · ${esc(a.date.toLocaleDateString(localeOf(),{day:"numeric",month:"long"}))}</div>`).join(""):"")
      + (intAll.length?`<div class="small" style="margin-top:6px"><b>🙏 ${esc(t("intentFrom").replace("{n}", String(intAll.length)))}:</b></div>`+intAll.slice(0,2).map(intRowHTML).join("")+(intAll.length>2?`<div class="small">+${intAll.length-2} ${esc(t("moreIntent"))}</div>`:"")+ (nSpec?`<div class="small">🕯️ +${nSpec} ${esc(t("specBelow"))}</div>`:""):`<p class="small">${esc(t("noIntentFull"))}</p>`);
    // — 5 · Esta semana: resumen (5 próximos + resto en Calendario) —
    // Agenda completa de 7 días (desde hoy): Misas con celebrante e intenciones
    // (capillas incluidas, con su lugar; sábado en la tarde = Vigilia), Misas
    // especiales con todo el detalle (funerales con nombre, bodas, XV años,
    // unción, bautizos), confesiones y demás actividades. El Calendario queda igual.
    const wkHtml = weekAgendaHTML();
    todayHtml = `
    <section class="card" style="border-color:var(--terra)">
      <h3>☀️ ${esc(t("todayParish"))}<span class="sub2" style="text-transform:capitalize">${esc(tStr)}</span></h3>
      <div class="todayBlock"><h4>⛪ ${esc(t("massReadToday"))}</h4>${readHtml}
        <div class="btnRow"><button class="btn btnNavy" data-action="home-readings">${esc(t("readTodayBtn"))}</button></div></div>
      <div class="todayBlock"><h4>🕯️ ${esc(t("todayMasses"))} (${schedList.length||"—"})</h4>${massHtml}
        <div class="btnRow"><button class="btn btnGhost" data-action="tab" data-tab="calendar">${esc(t("fullCal"))}</button></div></div>
      <div class="todayBlock"><h4>✨ ${esc(t("saintDay"))}</h4>${saintHtml}
        <div class="btnRow"><button class="btn btnGhost" data-action="home-saint">${esc(t("seeSaints"))}</button></div></div>
      <div class="todayBlock"><h4>📅 ${esc(t("weekParish"))}</h4>${wkHtml}
        <div class="btnRow"><button class="btn btnGhost" data-action="tab" data-tab="calendar">${esc(t("fullCal"))}</button><button class="btn btnGhost" data-action="ext" data-url="https://www.hcccsantacruz.org/events">${esc(t("parishSite"))}</button></div></div>
      <div class="todayBlock"><h4>🙏 ${esc(t("prayIntentBlock"))}</h4>${rezHtml}
        <div class="btnRow"><button class="btn btnGhost" data-action="more-focus" data-focus="sec-intenciones">${esc(t("intentionsLbl"))}</button></div></div>
    </section>`;
    if(todayHtml) cards.push({id:"today", html: todayHtml});
  }catch(e2){}
  if(state.modules.hero!==false) cards.push({id:"hero", html:`
    <section class="hero">
      <div class="heroTop">
        <img class="heroImg" src="${esc(ART.hero)}" alt="Iglesia histórica de Santa Cruz de la Cañada">
        <img class="heroSeal" src="${APP_ICON}" alt="Sello de Santa Cruz de la Cañada">
        <div class="heroTitle"><h2>${esc(p.name)}</h2></div>
      </div>
      <div class="heroBody"><p>${esc(parStr(p.greeting))}</p>
      <div class="massRow massFull">${massFullHTML(p)}</div>
      <div class="btnRow">
        <button class="btn btnGold" data-action="tab" data-tab="readings">${t("todayReadings")}</button>
        ${p.phone?`<button class="btn btnGhost" data-action="ext" data-url="tel:${esc(p.phone.replace(/[^+\d]/g,""))}">${t("callOffice")} ${esc(p.phone)}</button>`:""}
      </div></div>
    </section>`});
  // 💌 Carta del P. Hernando (editable en Contenidos → 💌 Carta; al FINAL del Inicio).
  const pm = padreMsg();
  if(state.modules.hero!==false) cards.push({id:"padre", html:`
    <section class="card" id="sec-home-padre" style="border-color:var(--gold)"><img class="artBanner" src="${ART.retablo}" alt="Sagrada Familia" loading="lazy">
      <h3>${esc(pm.title)}</h3>
      <p style="font-size:14.5px;line-height:1.65;white-space:pre-line">${esc(pm.body)}</p>
      <p style="font-size:14px;margin:6px 0 0"><b>— ${esc(pm.sign)}</b></p>
      <div class="btnRow">${translateHTML((pm.title || "") + "\n" + (pm.body || ""))}</div>
    </section>`});
  // ✦ Inspiración diaria: va de ÚLTIMA, después de la carta (rota cada día del año).
  if(state.modules.inspire!==false) cards.push({id:"inspire", html:`
    <section class="inspire"><span class="badge">✦ ${t("inspireDaily")}</span>
      <img class="artBanner" src="${ART.desert}" alt="Nuevo México" loading="lazy">
      <h3 class="serif">${esc(ins.title)}</h3><p>${esc(ins.body)}</p>
      <div class="btnRow"><button class="btn btnNavy" data-action="tab" data-tab="readings">${t("reflectScripture")}</button></div>
    </section>`});
  // Bloque "familia parroquial" eliminado a petición: duplicaba accesos del Inicio.
  if(rems.length) cards.push({id:"rems", html:`
    <section class="card"><h3>⏰ ${t("myReminders")}</h3>
      ${rems.map(ev=>{const d=daysUntil(ev); return `<div class="eventRow"><div class="dateBox"><div class="dw">${esc(dayName(ev.day).slice(0,3).toUpperCase())}</div><div class="dn">${d===0?"¡HOY":d+"d"}</div></div>
        <div style="flex:1"><b>${esc(ev.title)}</b><div class="small">${esc(ev.time)} · ${esc(ev.location||"")}</div></div>
        <button class="btn btnGhost" data-action="rem-toggle" data-id="${ev.id}">✓</button></div>`;}).join("")}
    </section>`});
  // "Próximas actividades" se eliminó del Inicio: duplicaba "Esta semana en la parroquia" (arriba).
  // El detalle completo vive en la pestaña Calendario.
  const homeAlerts = collectAlerts(14).slice(0,3);
  if(homeAlerts.length) cards.push({id:"alerts", html:`
    <section class="card"><h3>🔔 ${t("soonDates")} <span class="tag gold">${homeAlerts.length}</span></h3>
      ${homeAlerts.map(a=>`<div class="eventRow"><div class="avatar">${a.type==="bday"?"🎂":"💒"}</div>
        <div style="flex:1"><b>${esc(a.name)}</b> <span class="tag ${a.in===0?"red":""}">${esc(whenLabel(a.in))}</span>
        <div class="small">${a.type==="bday"?t("bdayTag"):t("wedTag")} · ${esc(a.date.toLocaleString(localeOf(),{day:"numeric",month:"long"}))}</div></div></div>`).join("")}
      <div class="btnRow"><button class="btn btnGhost" data-action="more-focus" data-focus="sec-alertas">${t("viewPublish").replace("→","").trim()} →</button></div>
    </section>`});
  if(nw) cards.push({id:"news", html:`
    <section class="card"><h3>📰 ${esc(nw.title)}</h3><p class="sub">${esc(newsCatLoc(nw.cat))} · ${esc(newsDateLoc(nw.date))}</p>
      <p style="font-size:14px">${esc(nw.body.slice(0,150))}…</p>
      <div class="btnRow"><button class="btn btnGhost" data-action="more-focus" data-focus="sec-noticias">${t("viewPublish")}</button></div>
    </section>`});
  cards.push({id:"voc", html:`
    <section class="card" id="sec-home-voc" style="border-color:var(--gold)"><h3>🌱 ${esc(t("vocFeatT"))}</h3>
      <p class="sub">${esc(t("vocFeatB"))}</p>
      <div class="btnRow"><button class="btn btnNavy" data-action="tab" data-tab="vocacion">${t("tab_vocacion")} →</button>
      <button class="btn btnGold" data-action="ext" data-url="https://manyanet-us.org">🌐 Manyanet USA ↗</button></div>
    </section>`});
  if(state.modules.bulletin!==false){ const bl = state.bulletinLive||{...BULLETIN_FALLBACK, ts:0};
    cards.push({id:"bulletin", html:`
    <section class="card" id="sec-home-bulletin"><img class="artBanner" src="${ART.luminarias}" alt="Luminarias" loading="lazy"><h3>📄 ${t("bulLiveT")}</h3><p class="sub">${esc(bulletinLabel(bl))} · ${t("bulLiveSub")}</p>
      <div class="btnRow"><button class="btn btnNavy" data-action="bulletin-read">📖 ${esc(t("read"))}</button>
      ${bl.pdf?`<button class="btn btnGold" data-action="ext" data-url="${esc(bl.pdf)}">${esc(t("bulPdf"))} 📕</button>`:""}</div>
      ${bulReadHTML()}
    </section>`}); }
  if(state.modules.giving!==false) cards.push({id:"giving", html:`
    <section class="card"><h3>💛 ${t("weekendOff")}</h3><p class="sub">${t("weekendOffSub")}</p>
      <div class="btnRow">
        ${[10,25,50].map(a=>`<button class="btn ${state.givingAmt===a?"btnNavy":"btnGhost"}" data-action="giving-amount" data-amt="${a}">$${a}</button>`).join("")}
        <button class="btn btnGold" data-action="more-focus" data-focus="sec-donativos">${t("donateTo")} $${state.givingAmt}</button>
      </div></section>`});
  // — Pastoral en casa: confesión, oración y comunión (siempre visibles, en este orden) —
  const confessCard = `<section class="card" id="sec-home-confess" style="border-color:var(--gold)"><h3>🕊️ ${esc(t("confPrep"))}</h3>
    <p class="sub">⛪ ${esc(t("confessionsLbl"))}: ${esc(parStr(p.confession))}</p>
    <h4 style="margin:8px 0 2px">💜 ${esc(t("actContr"))}</h4>
    <p class="prayerText">${esc(prayerText("acto-contricion"))}</p>
    <div class="btnRow"><button class="btn btnGhost" data-action="pray-aloud" data-id="acto-contricion">${esc(t("listen"))}</button></div>
    <details class="ordDet"><summary>🔍 ${esc(t("examCount").replace("{n}", String(CONFESION_EXAMS.length)))}</summary>
    ${CONFESION_EXAMS.map(e=>`<details class="ordDet"><summary>${esc(examTitle(e))} <span class="tag">${esc(t("srcUsccb"))} · ${esc(e.lang==="es"?"ES":"EN")}</span></summary>
      <div class="ordSec"><p class="prayerText" style="font-size:15px">${esc(e.text)}</p></div></details>`).join("")}
    </details>
    <div class="btnRow"><button class="btn btnNavy" data-action="pray-mode" data-mode="confesion">${esc(t("fullGuide"))} →</button></div>
  </section>`;
  const prayCard = `<section class="card" id="sec-home-pray"><h3>🙏 ${esc(t("needPray"))}</h3>
    <p class="sub">${esc(t("prayPrivSub"))}</p>
    ${state._homePrayerSent?`<div class="notice">${esc(state._homePrayerSent)}</div>`:""}
    <label>${t("pvNamesL")}</label><textarea id="hpNames" placeholder="…"></textarea>
    <label>${t("pvKindL")}</label><select id="hpKind"><option value="enfermos">${t("pvSick")}</option><option value="difuntos">${t("pvDep")}</option></select>
    <label><input type="checkbox" id="hpPub" style="width:auto"> ${esc(t("pubPetition"))}</label>
          <p class="small">👁️ ${t("sharedNote")}</p>
<div class="btnRow"><button class="btn btnGold" data-action="home-prayer-add">${t("sendMsg")}</button></div>
  </section>`;
  const visitCard = `<section class="card" id="sec-home-visit"><h3>🏠 ${esc(t("needCommunion"))}</h3>
    <p class="sub">${esc(t("communionSub"))}</p>
    ${state._homeVisitSent?`<div class="notice">${esc(state._homeVisitSent)}</div>`:""}
    <label>${t("sickNameL")}</label><input id="hcSick" placeholder="…">
    <label>${t("addressL2")}</label><input id="hcAddr" placeholder="…">
    <div class="grid2"><div><label>${t("yourName")}</label><input id="hcContact" value="${esc(state.userName||"")}" placeholder="…"></div>
    <div><label>${t("phoneL")}</label><input id="hcPhone" inputmode="tel" placeholder="(505) …"></div></div>
    <label>${t("messageL")}</label><textarea id="hcNotes" placeholder="…"></textarea>
          <p class="small">👁️ ${t("sharedNote")}</p>
<div class="btnRow"><button class="btn btnGold bigBtn" data-action="home-visit-add">${t("sendMsg")}</button></div>
    <div class="small">✉️ <a href="mailto:holycross.admoffice@gmail.com">holycross.admoffice@gmail.com</a> · ☎ <a href="tel:+15057533345">(505) 753-3345</a></div>
  </section>`;
  const rank = Object.fromEntries(state.order.map((id,i)=>[id,i]));
  const heroCard = cards.find(c=>c.id==="hero");
  const todayCard = cards.find(c=>c.id==="today");
  const padreCard = cards.find(c=>c.id==="padre");
  const inspireCard = cards.find(c=>c.id==="inspire");
  const rest = cards.filter(c=>c.id!=="hero"&&c.id!=="today"&&c.id!=="padre"&&c.id!=="inspire");
  rest.sort((a,b2)=>(rank[a.id]??99)-(rank[b2.id]??99));
  $("#view-home").innerHTML = welcomeHtml + (heroCard?heroCard.html:"") + (todayCard?todayCard.html:"") + confessCard + prayCard + visitCard + rest.map(c=>c.html).join("") + cartasProg.map(c=>c.html).join("") + (padreCard?padreCard.html:"") + (inspireCard?inspireCard.html:"") + fiestaEntry + fiestaModal;
  // La fiesta abre en inglés: pedir la traducción en segundo plano y
  // reemplazar el título/mensaje en cuanto llegue (sin recargar).
  try{
    const fz = PastoralPub.activeFiesta();
    if(fz) fiestaEnsureEn(fz);
    if(state._fiestaOpen){ const fo = PastoralPub.get(state._fiestaOpen); if(fo) fiestaEnsureEn(fo); }
  }catch{}
}

// ---------- LECTURAS ----------
function clampReadingDate(iso){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso||"")) return toISO(new Date());
  if(iso < "2023-01-01") return "2023-01-01";
  if(iso > "2032-12-31") return "2032-12-31";
  return iso;
}
function ensureLitCal(){
  const iso = toISO(new Date());
  if(state.litcalDate === iso) return;
  state.litcalDate = iso;
  getDayData(new Date(), "US", getLang()).then(dd=>{
    if(dd){ state.dayData = dd; renderTop(); if(state.tab==="readings") renderReadings(); }
  }).catch(()=>{});
}
// Unified readings for one date: live Layer 1 when it's today, else offline daily data.
function readingDayData(){
  const iso = state.readingDate;
  const isToday = iso === toISO(new Date());
  const dd = (isToday && state.dayData) ? state.dayData : null;
  const daily = dailyFor(iso);
  let list = [];
  if(dd && dd.citations && (dd.citations.first || dd.citations.gospel)){
    const c = dd.citations;
    if(c.first) list.push({type:"first", citation:c.first});
    if(c.psalm) list.push({type:"psalm", citation:c.psalm});
    if(c.second) list.push({type:"second", citation:c.second});
    if(c.gospel) list.push({type:"gospel", citation:c.gospel});
  } else if(daily){
    const keep = {first:1, psalm:1, second:1, gospel:1, alleluia:1};
    list = daily.readings.filter(r=>keep[r.type]);
  }
  const feast = (dd && dd.feast) ? dd.feast : (daily ? daily.feast : "");
  const color = (dd && dd.color) ? dd.color : (daily ? daily.color : "");
  const rank = rankFor(dd && dd.rank, feast);
  return {iso, isToday, dd, daily, feast, color, rank, list};
}
// ---------- Lecturas: SOLO texto oficial USCCB dentro de la app ----------
// Condiciones vigentes (instalación limpia 2026-11-09):
// - Rango 2023-01-01..2032-12-31 (daily-citations 2023-2027 + daily-extra 2027-2032).
// - Sin textos de dominio público (getbible/RVR/KJV) ni botones externos: el texto
//   oficial USCCB se carga solo al abrir la pestaña y se lee/escucha in-app.
// - Citas (Layer 1) + fiesta/rango/color por rankOf(); santo único por saintsForDay().
// - Texto USCCB © USCCB, solo caché local personal/parroquial, con atribución.
// (El antiguo bloque getbible readingRowsHTML/readPassage se eliminó aquí.)
// ---------- Texto oficial USCCB dentro de la app + santos del día ----------
function usccbKey(iso){ return iso+"|"+usccbWhich(getLang()); }
function saintsDayList(R){
  const mmdd = String(R.iso||"").slice(5);
  try{ return saintsForDay(R.feast, mmdd, getLang()) || []; }catch{ return []; }
}
function saintsDayHTML(R){
  const list = saintsDayList(R);
  if(!list.length) return "";
  const card = (s)=>`
    <div class="saintCard">
      ${s.image?`<img class="saintImg" src="${esc(s.image)}" alt="${esc(String(s.name||"?").slice(0,1))}" loading="lazy">`:`<div class="avatar">${esc(String(s.name||"?").slice(0,1))}</div>`}
      <div style="flex:1;min-width:0">
        <b style="font-size:16px">${esc(s.name)}</b>
        ${s.era?`<span class="small"> · ${esc(s.era)}</span>`:""}
        ${s.bio?`<div style="font-size:14.5px;line-height:1.55;margin-top:4px">${esc(String(s.bio).slice(0,280))}${String(s.bio).length>280?"…":""}</div>`:""}
        ${(s.patron&&s.patron.length)?`<div class="small" style="margin-top:4px">🛡️ ${esc(s.patron.slice(0,4).join(" · "))}</div>`:""}
        <div class="btnRow" style="margin-top:6px">
          <button class="btn btnGhost" data-action="saint-pray" data-name="${esc(s.name)}">🙏 ${esc(t("saintsPrayer"))}</button>
          ${s.wiki?`<button class="btn btnGhost" data-action="ext" data-url="${esc(s.wiki)}">Wikipedia ↗</button>`:""}
        </div>
      </div>
    </div>`;
  const rest = list.slice(1);
  return `<div class="todayBlock"><h4>✨ ${esc(t("saintsDayT"))} (${list.length})</h4>${card(list[0])}`
    + (rest.length?`<details class="ordDet"><summary>▸ ${esc(t("moreSaints").replace("{n}", String(rest.length)))}</summary>${rest.map(card).join("")}</details>`:"")
    + `</div>`;
}
function usccbPaneHTML(R){
  const key = usccbKey(R.iso);
  const saved = state.usccbTexts[key];
  if(saved && saved.loading) return `<div class="todayBlock"><h4>📖 ${esc(t("usccbOfficial"))}</h4><p class="small">⏳ ${esc(t("usccbLoading"))}</p></div>`;
  if(saved && saved.error){
    const code = String(saved.error);
    const msg = code === "blocked" ? t("usccbErrBlocked") : code === "parse" ? t("usccbErrParse") : code === "http" ? t("usccbErrHttp") : t("usccbErrNet");
    const link = saved.url || usccbUrl(R.iso, getLang());
    return `<div class="todayBlock"><h4>📖 ${esc(t("usccbOfficial"))}</h4>
    <div class="notice">${esc(msg)}</div>
    <div class="btnRow"><button class="btn btnGold" data-action="usccb-load">↻ ${esc(t("usccbRetry"))}</button>${link?`<button class="btn btnGhost" data-action="ext" data-url="${esc(link)}">${esc(t("usccbOpenExt"))}</button>`:""}</div>
    <p class="small">${esc(t("usccbFallbackNote"))}</p></div>`;
  }
  if(saved && saved.sections){
    const secs = saved.sections.map(s=>`
      <div class="massSec"><div class="massHead">${esc(String(s.title||"").replace(/:\s*$/,""))}${s.citation?` <span class="massCite">· ${esc(s.citation)}</span>`:""}</div>
      ${String(s.text||"").split(/\n\n+/).map(p=>`<p>${esc(p)}</p>`).join("")}</div>`).join("");
    return `<div class="todayBlock"><h4>📖 ${esc(t("usccbMassText"))}</h4>
      <div class="massText" style="font-size:${state.readingFont}px">${secs}</div>
      <div class="btnRow"><button class="btn btnNavy" data-action="usccb-listen">🔊 ${esc(t("listen").replace(/^🔊\s*/,""))}</button>
      ${state.speaking?`<button class="btn btnGhost" data-action="stop-voice">${esc(t("stop"))}</button>`:""}
      <button class="btn btnGhost" data-action="font-dec" aria-label="A-">A−</button>
      <button class="btn btnGhost" data-action="font-inc" aria-label="A+">A+</button></div>
      <p class="small">© United States Conference of Catholic Bishops — ${esc(t("usccbShownFrom"))}.</p></div>`;
  }
  return `<div class="todayBlock"><h4>📖 ${esc(t("usccbMassText"))}</h4>
    <p class="small">${esc(t("usccbReadIntro"))}</p>
    <div class="btnRow"><button class="btn btnGold" data-action="usccb-load">📖 ${esc(t("usccbReadBtn"))}</button></div></div>`;
}
async function loadUsccbDay(){
  const iso = state.readingDate, key = usccbKey(iso);
  if(state.usccbTexts[key] && (state.usccbTexts[key].sections || state.usccbTexts[key].loading)) { if(state.tab==="readings") renderReadings(); return; }
  state.usccbTexts[key] = {loading:true};
  if(state.tab==="readings") renderReadings();
  const r = await fetchUsccbDay(iso, getLang());
  state.usccbTexts[key] = r.data ? {sections:r.data.sections, feast:r.data.title, url:r.data.url} : {error:r.error||"net", url:usccbUrl(iso, getLang())};
  if(state.tab==="readings" && state.readingDate===iso) renderReadings();
}
function speakUsccb(){
  const saved = state.usccbTexts[usccbKey(state.readingDate)];
  if(!saved || !saved.sections) return;
  const text = saved.sections.map(s=>`${s.title}. ${s.citation}. ${s.text}`).join("\n\n");
  speak(text);
  if(state.tab==="readings") renderReadings();
}
function renderReadings(){
  if(state.tab==="readings") ensureLitCal();
  state.readingDate = clampReadingDate(state.readingDate);
  // El texto oficial USCCB carga solo, dentro de la app (sin botón previo).
  if(state.tab==="readings"){
    const uk = usccbKey(state.readingDate);
    if(!state.usccbTexts[uk]){ loadUsccbDay(); return; }
  }
  const R = readingDayData();
  const d = new Date(R.iso+"T12:00:00");
  const dateStr = d.toLocaleDateString(localeOf(), { weekday:"long", day:"numeric", month:"long", year:"numeric" });
  const prevD = new Date(d); prevD.setDate(prevD.getDate()-1);
  const nextD = new Date(d); nextD.setDate(nextD.getDate()+1);
  const prevISO = toISO(prevD), nextISO = toISO(nextD);
  $("#view-readings").innerHTML = `
    <h2 class="serif" style="margin:4px 0">${t("readingsTitle")}</h2>
    <p class="small">${t("readingsSub")} · ${esc(t("readingsRange"))}</p>
    <section class="card">
      <div class="btnRow" style="margin:0 0 8px">
        <button class="btn btnGhost" data-action="reading-move" data-iso="${prevISO}" ${prevISO<"2023-01-01"?"disabled":""}>${esc(t("prev"))}</button>
        <button class="btn btnGhost" data-action="reading-today">${esc(t("today"))}</button>
        <button class="btn btnGhost" data-action="reading-move" data-iso="${nextISO}" ${nextISO>"2032-12-31"?"disabled":""}>${esc(t("next"))}</button>
      </div>
      <input type="date" id="readingDate" value="${R.iso}" min="2023-01-01" max="2032-12-31" aria-label="${esc(t("readingsTitle"))}" style="width:100%">
      ${R.feast ? `
      <div class="small" style="margin-top:8px;text-transform:capitalize">${esc(dateStr)}</div>
      <h3 class="serif" style="margin:4px 0">${esc(R.feast)}</h3>
      <div class="chipRow"><span class="tag ${R.rank==="solemnity"||R.rank==="sunday"?"gold":""}">${esc(saintRankLabel(R.rank))}</span>
        ${R.color?`<span class="tag"><span class="catDot" style="background:${LIT_DOT[String(R.color).toLowerCase()]||"#888"}"></span>${esc(litColorName(R.color))}</span>`:""}
        ${R.isToday&&R.dd?`<span class="tag">🟢 ${esc(R.dd.source==="cpbjr"?"USCCB":"live")}</span>`:""}
        ${R.daily&&R.daily.lectionary?`<span class="tag">#${R.daily.lectionary}</span>`:""}</div>
      ${R.list.length?`<div class="readCite" style="margin-top:8px">📖 ${R.list.map(r=>esc(r.citation)).join(" · ")}</div>`:""}
      ${usccbPaneHTML(R)}
      ${saintsDayHTML(R)}
      ${R.list.length?`
      ${(R.isToday&&R.dd&&R.dd.quote)?`<div class="verseBox">“${esc(R.dd.quote)}”<br><span class="small">— ${esc(R.feast)}</span></div>`:""}`
      :`<p class="small">${esc(t("noResults"))}</p>`}`
      :`<p class="small">${esc(t("readingsRange"))}</p>`}
    </section>`;
  $("#readingDate")?.addEventListener("change", e=>{ state.readingDate = clampReadingDate(e.target.value); renderReadings(); });
}
// (Instalación limpia: sin ruta getbible/dominio público. Solo USCCB vía fetchUsccbDay + speakUsccb.)

// ---------- ORACIÓN ----------
function renderPray(){
  if(!state.usccbList && !state.usccbLoading){ state.usccbLoading = true;
    import("./usccb-prayers.js").then(m=>{ state.usccbList = m.USCCB_PRAYERS.map(p=>({...p, usccb:true})); state.usccbLoading=false; if(state.tab==="pray") renderPray(); }).catch(()=>{ state.usccbLoading=false; }); }
  const modes = [["confesion",t("m_confesion")],["oraciones",t("m_oraciones")],["rosario",t("m_rosario")],["coronilla",t("m_coronilla")],["vocaciones",t("m_vocaciones")],["santos",t("m_santos")],["familia",t("m_familia")],["mias",t("m_mias")]];
  const ENp = getLang() === "en";
  let body = `<h2 class="serif" style="margin:4px 0">${t("prayTitle")}</h2>
    <div class="quickGrid">
      <button class="quickBtn" data-action="pray-mode" data-mode="rosario"><div class="ic">📿</div><div class="t">${t("m_rosario")}</div><div class="d">🔊 ${esc(ENp?"with audio & voice":"con audio y voz")}</div></button>
      <button class="quickBtn" data-action="pray-mode" data-mode="coronilla"><div class="ic">✝️</div><div class="t">${t("m_coronilla")}</div><div class="d">${esc(ENp?"step by step":"paso a paso")}</div></button>
      <button class="quickBtn" data-action="pray-mode" data-mode="oraciones"><div class="ic">📖</div><div class="t">${t("m_oraciones")}</div><div class="d">${esc(ENp?"full list":"lista completa")}</div></button>
      <button class="quickBtn" data-action="pray-mode" data-mode="familia"><div class="ic">🏠</div><div class="t">${t("m_familia")}</div><div class="d">${esc(ENp?"at home":"en el hogar")}</div></button>
    </div>
    <div class="subnav">${modes.map(([m,l])=>`<button class="${state.prayMode===m?"active":""}" data-action="pray-mode" data-mode="${m}">${l}</button>`).join("")}</div>`;
  if (state.prayMode==="oraciones") body += prayListHTML();
  else if (state.prayMode==="confesion") body += confessionHTML();
  else if (state.prayMode==="vocaciones") body += vocacionesHTML();
  else if (state.prayMode==="familia") body += familiaHTML();
  else if (state.prayMode==="mias") body += myPrayersHTML();
  else if (state.prayMode==="rosario") body += rosaryHTML();
  else if (state.prayMode==="coronilla") body += chapletHTML();
  else if (state.prayMode==="santos") body += saintsHTML();
  $("#view-pray").innerHTML = body;
  const qi = $("#prayerQ");
  qi?.addEventListener("input", e=>{ state.prayerQ = e.target.value; const pos=e.target.selectionStart; renderPray(); const n=$("#prayerQ"); n?.focus(); n?.setSelectionRange(pos,pos); });
  const sq = $("#saintQ");
  sq?.addEventListener("input", e=>{ state.saintQ = e.target.value; const pos=e.target.selectionStart; renderPray(); const n=$("#saintQ"); n?.focus(); n?.setSelectionRange(pos,pos); });
  const sd = $("#saintDate");
  sd?.addEventListener("change", e=>{ state.saintDate = clampSaintDate(e.target.value); renderPray(); });
}
function prayCats(){
  const base = ["Todas","Favoritas","Esenciales","María","Santos","Credos","Liturgia","Coronillas","Diaria","Misericordia","Vocaciones","Sagrada Familia","USCCB"];
  return base;
}
function prayListHTML(){
  const q = norm(state.prayerQ);
  if(state.prayerOpen){
    const pr = ALL_PRAYERS().find(p=>p.id===state.prayerOpen);
    if(!pr){ state.prayerOpen=null; }
    else {
      const fav = state.prayerFavs.includes(pr.id);
      return `<button class="backLink" data-action="prayer-back">${t("back")}</button>
      <h2 class="serif" style="margin:0">${esc(prayerName(pr.id, pr.name))} ${fav?"★":""}</h2>
      <p class="small">${esc(prayerCat(pr.category))}${pr.latin?` · ${esc(pr.latin)}`:""} · ${t("latinTraditional")}</p>
      <section class="card"><p class="prayerText">${esc(prayerText(pr.id)||pr.text)}</p>
        ${pr.usccb&&pr.src?`<p class="small">${esc(t("srcUsccb"))}</p><div class="btnRow"><button class="btn btnGhost" data-action="ext" data-url="${esc(pr.src)}">USCCB ↗</button></div>`:""}
        <div class="btnRow">
          <button class="btn ${fav?"btnGhost":"btnGold"}" data-action="prayer-fav" data-id="${pr.id}">${fav?t("savedFav"):t("saveFav")}</button>
          <button class="btn btnNavy" data-action="pray-aloud" data-id="${pr.id}">${t("voiceOff")}</button>
          ${state.speaking?`<button class="btn btnGhost" data-action="stop-voice">${t("stopVoice")}</button>`:""}
          <button class="btn btnGhost" data-action="prayer-back">${t("backAll")}</button>
        </div>
        <p class="small">${t("prayerLangNote")}</p></section>`;
    }
  }
  const list = ALL_PRAYERS().filter(p =>
    (state.prayerCat==="Todas" || (state.prayerCat==="Favoritas" ? state.prayerFavs.includes(p.id) : state.prayerCat==="USCCB" ? p.usccb : p.category===state.prayerCat)) &&
    (!q || norm(prayerName(p.id, p.name)+" "+(prayerText(p.id)||p.text)).includes(q)));
  if(!state.usccbList) return `
    <p class="small">${ALL_PRAYERS().length} ${t("prayersCount")}</p>
    <div class="searchRow"><input id="prayerQ" placeholder="${esc(t("searchPrayers"))}" value="${esc(state.prayerQ)}"></div>
    <div class="notice">⏳ ${esc(t("usccbPrayLoading"))}</div>
    <section class="card" style="margin-top:10px">
      ${list.length? list.map(p=>`<div class="prayerItem"><div><div><b>${esc(prayerName(p.id, p.name))}</b></div><div class="small">${esc(prayerCat(p.category))} · ${esc((prayerText(p.id)||p.text).slice(0,60))}…</div></div>
        <button class="starBtn" data-action="prayer-fav" data-id="${p.id}" aria-label="${esc(t("favStar"))}">${state.prayerFavs.includes(p.id)?"★":"☆"}</button>
        <button class="btn btnGhost" data-action="prayer-open" data-id="${p.id}">${t("open")}</button></div>`).join("")
      : `<p>${t("noResults")}</p><div class="btnRow"><button class="btn btnGhost" data-action="prayer-clear">${esc(t("clearSearch"))}</button></div>`}
    </section>`;
  return `
    <p class="small">${ALL_PRAYERS().length} ${t("prayersCount")}</p>
    <div class="searchRow"><input id="prayerQ" placeholder="${esc(t("searchPrayers"))}" value="${esc(state.prayerQ)}"></div>
    <div class="chipRow">${prayCats().map(c=>`<button class="fchip ${state.prayerCat===c?"active":""}" data-action="prayer-cat" data-cat="${c}">${c==="Favoritas"?`★ (${state.prayerFavs.length})`:c==="Todas"?t("backAll"):esc(prayerCat(c))}</button>`).join("")}</div>
    <section class="card" style="margin-top:10px">
      ${list.length? list.map(p=>`<div class="prayerItem"><div><div><b>${esc(prayerName(p.id, p.name))}</b></div><div class="small">${esc(prayerCat(p.category))} · ${esc((prayerText(p.id)||p.text).slice(0,60))}…</div></div>
        <button class="starBtn" data-action="prayer-fav" data-id="${p.id}" aria-label="${esc(t("favStar"))}">${state.prayerFavs.includes(p.id)?"★":"☆"}</button>
        <button class="btn btnGhost" data-action="prayer-open" data-id="${p.id}">${t("open")}</button></div>`).join("")
      : `<p>${t("noResults")}</p><div class="btnRow"><button class="btn btnGhost" data-action="prayer-clear">${esc(t("clearSearch"))}</button></div>`}
    </section>
    ${canEdit()?parishPublishHTML():""}`;
}
function familiaHTML(){
  const cong = PRAYERS.find(p=>p.id==="oracion-congregacion");
  const voc = PRAYERS.find(p=>p.id==="oracion-vocaciones");
  const today = toISO(new Date());
  const prayed = state.famPrayed.includes(today);
  return `
  <section class="card"><img class="artBanner" src="${ART.retablo}" alt="Retablo" loading="lazy">
    <h3 class="serif">${esc(t("famTitle"))}</h3><p>${esc(t("famAbout"))}</p></section>
  <section class="card"><h3>🙏 ${esc(t("prayForUsT"))}</h3><p class="sub">${esc(t("prayForUsSub"))}</p>
    ${cong?`<div class="verseBox">“${esc((prayerText(cong.id)||cong.text).slice(0,220))}…”</div>
    <div class="btnRow"><button class="btn btnGhost" data-action="prayer-open" data-id="${cong.id}">${t("open")}</button>
    <button class="btn btnNavy" data-action="pray-aloud" data-id="${cong.id}">${t("voiceBtn")}</button></div>`:""}
    <p class="small">📿 ${esc(t("prayedDays"))}: <b>${state.famPrayed.length}</b></p>
    <div class="btnRow"><button class="btn ${prayed?"btnGhost":"btnGold"}" data-action="fam-prayed" ${prayed?"disabled":""}>${prayed?esc(t("prayedThanks")):esc(t("prayedBtn"))}</button></div></section>
  <section class="card"><h3>🕊️ ${esc(t("vocT"))}</h3><p class="sub">${esc(t("vocSub"))}</p>
    ${voc?`<div class="verseBox">“${esc((prayerText(voc.id)||voc.text).slice(0,220))}…”</div>
    <div class="btnRow"><button class="btn btnGhost" data-action="prayer-open" data-id="${voc.id}">${t("open")}</button>
    <button class="btn btnNavy" data-action="pray-aloud" data-id="${voc.id}">${t("voiceBtn")}</button></div>`:""}
    <div class="btnRow"><button class="btn btnGold" data-action="more-focus" data-focus="sec-donativos">${t("supportT")} 💛</button></div></section>
  <section class="card"><h3>${t("rinconT")}</h3><p class="sub">${t("rinconSub")}</p>
    <p style="font-size:14.5px;line-height:1.6">${esc(guideLoc("reflex").split("\n").slice(0,3).join(" "))}…</p>
    <div class="btnRow"><button class="btn btnNavy bigBtn" data-action="pray-aloud" data-id="avemaria">${t("aveBtn")}</button>
      <button class="btn btnNavy bigBtn" data-action="pray-aloud" data-id="padrenuestro">${t("patBtn")}</button></div>
    <div class="btnRow"><button class="btn btnGold" data-action="more-focus" data-focus="sec-pastoral">${t("rinconBtn")} →</button></div></section>`;
}
function parishPublishHTML(){
  const cats = prayCats().filter(c=>!["Todas","Favoritas"].includes(c));
  return `<section class="card"><h3>📢 ${esc(t("publishPrayer"))}</h3>
    <label>${t("npTitle")}</label><input id="ppTitle" placeholder="${esc(t("npTitlePh"))}">
    <label>${t("npText")}</label><textarea id="ppText" placeholder="${esc(t("npTextPh"))}"></textarea>
    <label>${t("sectionL")}</label><select id="ppCat">${cats.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("")}</select>
    <div class="btnRow"><button class="btn btnNavy" data-action="pp-add">${t("publish")}</button></div>
    <h4 style="margin:10px 0 2px">${esc(t("bulkT"))}</h4>
    <textarea id="ppBulk" placeholder="${esc(t("bulkPh"))}"></textarea>
    <div class="btnRow"><button class="btn btnGhost" data-action="pp-bulk">${t("publish")}</button></div>
    ${parishPub().length?parishPub().map(p=>`<div class="prayerItem"><div style="flex:1"><b>${esc(p.name)}</b><div class="small">${esc((p.text||"").slice(0,70))}…</div></div>
      ${delOk(true)?`<button class="btn btnGhost" data-action="pp-del" data-id="${p.id}">${t("delete")}</button>`:""}</div>`).join(""):""}
  </section>`;
}
function myPrayersHTML(){
  return `
    <p class="small">${t("prayerLangNote")}</p>
    <section class="card"><h3>${t("newPrayer")}</h3>
      <label>${t("npTitle")}</label><input id="npTitle" placeholder="${esc(t("npTitlePh"))}">
      <label>${t("npText")}</label><textarea id="npText" placeholder="${esc(t("npTextPh"))}"></textarea>
      <div class="btnRow"><button class="btn btnGold" data-action="custom-prayer-add">${t("saveMyPrayer")}</button></div>
    </section>
    <section class="card"><h3>${t("myPrayers")} (${state.customPrayers.length})</h3>
      ${state.customPrayers.length? state.customPrayers.map(p=>`<div class="prayerItem"><div style="flex:1"><b>${esc(p.name)}</b><div class="small">${esc(p.text.slice(0,70))}…</div></div>
        <button class="btn btnGhost" data-action="prayer-open" data-id="${p.id}">${t("open")}</button>
        <button class="btn btnGhost" data-action="custom-prayer-del" data-id="${p.id}">${t("delete")}</button></div>`).join("")
      : `<p class="small">${t("noneYet")}</p>`}
    </section>`;
}
const MANYANET_IMG = {
  crest: "https://user.uploads.dev/file/153eccefd096f7c77d9af9b44d2e3106.png",
  holyFam: "https://user.uploads.dev/file/1bd8fde7c2dda083420acf95a7b00f15.png",
  founder: "https://user.uploads.dev/file/be4cfe0b9f4150254e7daa18ae664f29.png",
  community: "https://user.uploads.dev/file/1683593db883eac2a3cf9b6691af73bb.jpg"
};
function examTitle(e){
  const k = "examT_" + String(e.id||"").replace(/-/g, "_");
  const v = t(k);
  if(v && v !== k) return v;
  const L = getLang();
  if(L === "es") return e.tes;
  if(L === "en") return e.ten;
  return (EXAM_T[L] || {})[e.id] ?? e.ten ?? e.tes;
}
function confessionHTML(){
  const steps = [
    [t("confS1T"), t("confS1D")],
    [t("confS2T"), t("confS2D")],
    [t("confS3T"), t("confS3D")],
    [t("confS4T"), t("confS4D")]
  ];
  const p = parish();
  const actUS = (state.usccbList||[]).find(x=>/act of contrition/i.test(x.name||""));
  return `
  <section class="card"><h3>🕊️ ${esc(t("confSchedGuide"))}</h3>
    <div class="kv"><span>⛪ ${esc(t("confessionsLbl"))}</span><b>${esc(parStr(p.confession))}</b></div>
    ${steps.map(([h,d])=>`<div class="ordSec"><b>${esc(h)}</b><div class="ordLine">${esc(d)}</div></div>`).join("")}
    <p class="small">${esc(t("examLinkNote"))}</p></section>
  <section class="card"><h3>💜 ${esc(t("actContrPart"))}</h3>
    <p class="prayerText">${esc(prayerText("acto-contricion"))}</p>
    ${actUS?`<p class="prayerText" style="margin-top:8px">${esc(actUS.text)}</p>
    <div class="btnRow"><button class="btn btnGhost" data-action="prayer-open" data-id="${actUS.id}">${t("open")} · EN</button>
    <button class="btn btnNavy" data-action="pray-aloud" data-id="${actUS.id}">${t("voiceBtn")}</button></div>`:""}
  </section>
  <section class="card"><h3>🔍 ${esc(t("examTitleUSCCB"))}</h3>
    ${CONFESION_EXAMS.map(e=>`<details class="ordDet"><summary>${esc(examTitle(e))} <span class="tag">${esc(t("srcUsccb"))} · ${esc(e.lang==="es"?"ES":"EN")}</span></summary>
      <div class="ordSec"><p class="prayerText" style="font-size:15px">${esc(e.text)}</p>
      <p class="small">USCCB · https://www.usccb.org/prayer-and-worship/sacraments-and-sacramentals/penance/examinations-of-conscience</p></div></details>`).join("")}
  </section>`;
}
function vocacionesHTML(){
  const vocPrayer = (state.usccbList||[]).find(x=>/short prayer for vocations/i.test(x.name||""));
  const cong = PRAYERS.find(x=>x.id==="oracion-vocaciones");
  return `
  <section class="card" style="border-color:var(--gold)"><img class="artBanner" src="${MANYANET_IMG.crest}" alt="Hijos de la Sagrada Familia" loading="lazy" style="object-fit:contain;background:#fff">
    <h3>🌱 ${esc(t("vocFeatT"))}</h3>
    <p class="sub">${esc(t("vocFeatB"))}</p>
    <div class="eventRow"><div style="flex:1"><b>${esc(t("vocYoungT"))}</b><div class="small">${esc(t("vocYoungB"))}</div></div></div>
    <div class="eventRow"><div style="flex:1"><b>${esc(t("vocAllT"))}</b><div class="small">${esc(t("vocAllB"))}</div></div></div>
    <div class="eventRow"><div style="flex:1"><b>${esc(t("vocGiveT"))}</b><div class="small">${esc(t("vocGiveB"))}</div></div></div>
    <div class="btnRow"><button class="btn btnGold bigBtn" data-action="ext" data-url="https://manyanet-us.org">${esc(t("vocVisitBtn"))} ↗</button></div></section>
  <section class="card"><img class="artBanner" src="${MANYANET_IMG.holyFam}" alt="Sagrada Familia" loading="lazy">
    <h3>🙏 ${esc(t("vocPrayerLbl"))}</h3>
    ${vocPrayer?`<p class="prayerText">${esc(vocPrayer.text)}</p>
    <div class="btnRow"><button class="btn btnNavy" data-action="pray-aloud" data-id="${vocPrayer.id}">${t("voiceBtn")}</button></div>`:""}
    ${cong?`<div class="verseBox">“${esc(String(prayerText(cong.id)||cong.text).slice(0,220))}…”</div>
    <div class="btnRow"><button class="btn btnGhost" data-action="prayer-open" data-id="${cong.id}">${t("open")}</button>
    <button class="btn btnNavy" data-action="pray-aloud" data-id="${cong.id}">${t("voiceBtn")}</button></div>`:""}
    <div class="notice">“${esc(t("manyanetQuote"))}” — ${esc(t("manyanetJP2"))}</div></section>
  <section class="card"><img class="artBanner" src="${MANYANET_IMG.founder}" alt="San José Manyanet" loading="lazy"><h3>✨ ${esc(t("founderCall"))}</h3>
    <p style="font-size:14.5px;line-height:1.6">${esc(t("founderBody"))}</p>
    <img class="artBanner" src="${MANYANET_IMG.community}" alt="Hijos de la Sagrada Familia" loading="lazy">
    <div class="btnRow"><button class="btn btnGold" data-action="ext" data-url="https://www.manyanet-us.org/">🌱 ${esc(t("discernVoc"))} ↗</button></div></section>
  <section class="card"><h3>💛 ${esc(t("supportSons"))}</h3>
    <p class="sub">${esc(t("supportBody"))}</p>
    <div class="btnRow"><button class="btn btnGold" data-action="ext" data-url="${SF_DONATE_URL}">💛 ${esc(t("donateManyanet"))} ↗</button></div></section>`;
}
function playerHTML(kind, steps, idx, auto){
  const s = steps[idx];
  const pct = Math.round(((idx+1)/steps.length)*100);
  return `
    <div class="beads">${steps.map((_,i)=>`<span class="bead ${i<idx?"done":i===idx?"now":""}"></span>`).join("")}</div>
    <div class="progress"><div style="width:${pct}%"></div></div>
    <p class="small">${t("stepOf")} ${idx+1} ${t("ofTotal")} ${steps.length}</p>
    <div class="stepBox"><div class="k">${esc(s.k).toUpperCase()}</div><div class="t serif">${esc(s.t)}</div></div>
    <div class="btnRow">
      <button class="btn btnGhost bigBtn" data-action="${kind}-go" data-i="${idx-1}" ${idx===0?"disabled":""}>←</button>
      <button class="btn btnNavy bigBtn" data-action="${kind}-go" data-i="${idx+1}" ${idx===steps.length-1?"disabled":""}>${t("next")}</button>
    </div>
    <div class="btnRow">
      <button class="btn ${auto?"btnGold":"btnGhost"}" data-action="${kind}-auto">${auto?t("voiceOn"):t("voiceOff")}</button>
      ${state.speaking?`<button class="btn btnGhost" data-action="stop-voice">${t("stopVoice")}</button>`:""}
      <button class="btn btnGhost" data-action="${kind}-reset">${t("restart")}</button>
    </div>
    <label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" style="width:auto" data-action-check="${kind}-autoadv" ${auto?"checked":""}> ${t("autoAdvance")}</label>`;
}
function rosaryHTML(){
  const steps = rosarySteps(state.rosarySet);
  const set = rosarySetLoc(state.rosarySet);
  if(state.rosaryStep>steps.length-1) state.rosaryStep=0;
  const todaySet = mysteriesForWeekday(new Date().getDay());
  return `
    <p class="small">${t("todayMysteries")} <b>${mystName(todaySet)}</b>. ${t("canChange")}</p>
    <div class="subnav">${Object.keys(ROSARY_MYSTERIES).map(k=>`<button class="${state.rosarySet===k?"active":""}" data-action="rosary-set" data-set="${k}">${mystName(k)}</button>`).join("")}</div>
    <section class="card"><div class="artRow"><img class="artThumb" src="${ART.retablo}" alt="Retablo" loading="lazy"><div><h3 class="serif" style="margin:0">📿 Rosario · ${t("m_rosario").replace("📿 ","")} ${mystName(state.rosarySet)}</h3>
      <p class="small" style="margin:4px 0 0">${set.items.map((m,i)=>`${i+1}. ${m}`).join(" · ")}</p></div></div>
      ${playerHTML("rosary", steps, state.rosaryStep, state.rosaryAuto)}
    </section>
    <p class="small">${t("rosaryIdeal")}</p>`;
}
function chapletHTML(){
  const steps = chapletSteps();
  if(state.chapletStep>steps.length-1) state.chapletStep=0;
  return `
    <p class="small">${t("chapletIdeal")}</p>
    <section class="card"><h3 class="serif">${t("m_coronilla")}</h3>
      ${playerHTML("chaplet", steps, state.chapletStep, state.chapletAuto)}
    </section>`;
}
const RANK_LABEL = { solemnity:"rankSolemnity", feast:"rankFeast", memorial:"rankMemorial", optional:"rankOptional", sunday:"rankSunday" };
function saintRankLabel(r){ return t(RANK_LABEL[r] || "rankFerial"); }
const LIT_DOT = { white:"#e8e4d8", green:"#3d7a52", red:"#a33", violet:"#7a4fa3", purple:"#7a4fa3", rose:"#d8a", blue:"#2f6db9", black:"#333", gold:"#c9a227" };
const LIT_COLOR_W = {
  white:{es:"blanco",en:"white",pt:"branco",it:"bianco",la:"albus",fr:"blanc",zh:"白色",tl:"puti",vi:"trắng",ar:"أبيض",ko:"백색"},
  green:{es:"verde",en:"green",pt:"verde",it:"verde",la:"viridis",fr:"vert",zh:"绿色",tl:"berde",vi:"xanh lá",ar:"أخضر",ko:"녹색"},
  red:{es:"rojo",en:"red",pt:"vermelho",it:"rosso",la:"ruber",fr:"rouge",zh:"红色",tl:"pula",vi:"đỏ",ar:"أحمر",ko:"적색"},
  violet:{es:"morado",en:"violet",pt:"roxo",it:"viola",la:"violaceus",fr:"violet",zh:"紫色",tl:"lila",vi:"tím",ar:"بنفسجي",ko:"자색"},
  purple:{es:"morado",en:"purple",pt:"roxo",it:"viola",la:"purpureus",fr:"violet",zh:"紫色",tl:"lila",vi:"tím",ar:"بنفسجي",ko:"자색"},
  rose:{es:"rosa",en:"rose",pt:"rosa",it:"rosa",la:"roseus",fr:"rose",zh:"粉色",tl:"rosas",vi:"hồng",ar:"وردي",ko:"장미색"},
  blue:{es:"azul",en:"blue",pt:"azul",it:"azzurro",la:"caeruleus",fr:"bleu",zh:"蓝色",tl:"asul",vi:"xanh dương",ar:"أزرق",ko:"청색"},
  black:{es:"negro",en:"black",pt:"preto",it:"nero",la:"niger",fr:"noir",zh:"黑色",tl:"itim",vi:"đen",ar:"أسود",ko:"흑색"},
  gold:{es:"dorado",en:"gold",pt:"dourado",it:"oro",la:"aureus",fr:"or",zh:"金色",tl:"ginto",vi:"vàng",ar:"ذهبي",ko:"금색"},
};
function litColorName(c){
  const m = LIT_COLOR_W[String(c||"").toLowerCase()];
  if(!m) return c || "—";
  return m[getLang()] || m.en || m.es;
}
function clampSaintDate(iso){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso||"")) return toISO(new Date());
  if(iso < "2023-01-01") return "2023-01-01";
  if(iso > "2032-12-31") return "2032-12-31";
  return iso;
}
function saintDayHTML(){
  state.saintDate = clampSaintDate(state.saintDate);
  const iso = state.saintDate;
  const d = new Date(iso+"T12:00:00");
  const isToday = iso === toISO(new Date());
  const dd = (isToday && state.dayData) ? state.dayData : null;
  const daily = dailyFor(iso);
  const feast = (dd && dd.feast) ? dd.feast : (daily ? daily.feast : "");
  const color = (dd && dd.color) ? dd.color : (daily ? daily.color : "");
  const rank = rankFor(dd && dd.rank, feast);
  const saint = saintsForDay(feast, iso.slice(5), getLang())[0] || null;
  let cites = [];
  if(dd && dd.citations && (dd.citations.first || dd.citations.gospel)){
    const c = dd.citations;
    if(c.first) cites.push([t("first"), c.first]);
    if(c.psalm) cites.push([t("psalm"), c.psalm]);
    if(c.second) cites.push([t("second"), c.second]);
    if(c.gospel) cites.push([t("gospel"), c.gospel]);
  } else if(daily){
    const lab = { first:t("first"), psalm:t("psalm"), second:t("second"), gospel:t("gospel") };
    for(const r of daily.readings){ if(lab[r.type]) cites.push([lab[r.type], r.citation]); }
  }
  const dateStr = d.toLocaleDateString(localeOf(), { weekday:"long", day:"numeric", month:"long", year:"numeric" });
  const prevD = new Date(d); prevD.setDate(prevD.getDate()-1);
  const nextD = new Date(d); nextD.setDate(nextD.getDate()+1);
  const prevISO = toISO(prevD), nextISO = toISO(nextD);
  const sImg = saint && saint.image ? `<img src="${esc(saint.image)}" alt="" loading="lazy" style="flex:none;width:52px;height:52px;border-radius:50%;object-fit:cover">`
    : `<div class="avatar">${esc((saint?saint.name:feast).replace(/^(San|Santa|Santo|Beato|Beata|The|A)\s*/i,"").slice(0,1))}</div>`;
  return `
    <section class="card">
      <div class="small">${esc(t("saintDay"))} · ${esc(t("santoralRange"))}</div>
      <div class="btnRow" style="margin:8px 0">
        <button class="btn btnGhost" data-action="saint-move" data-iso="${prevISO}" ${prevISO<"2023-01-01"?"disabled":""}>${esc(t("prev"))}</button>
        <button class="btn btnGhost" data-action="saint-today">${esc(t("today"))}</button>
        <button class="btn btnGhost" data-action="saint-move" data-iso="${nextISO}" ${nextISO>"2032-12-31"?"disabled":""}>${esc(t("next"))}</button>
      </div>
      <input type="date" id="saintDate" value="${iso}" min="2023-01-01" max="2032-12-31" aria-label="${esc(t("saintDay"))}" style="width:100%">
      ${feast ? `
      <div class="small" style="text-transform:capitalize">${esc(dateStr)}</div>
      <h3 class="serif" style="margin:4px 0">${esc(feast)}</h3>
      <div class="chipRow"><span class="tag ${rank==="solemnity"||rank==="sunday"?"gold":""}">${esc(saintRankLabel(rank))}</span>
        ${color?`<span class="tag"><span class="catDot" style="background:${LIT_DOT[String(color).toLowerCase()]||"#888"}"></span>${esc(litColorName(color))}</span>`:""}
        ${daily&&daily.lectionary?`<span class="tag">#${daily.lectionary}</span>`:""}</div>
      ${saint ? `
      <div class="eventRow"><div style="flex:1;display:flex;gap:10px;align-items:flex-start">${sImg}
        <div style="flex:1"><b>${esc(saint.name)}</b>${saint.era?` <span class="small">· ${esc(saint.era)}</span>`:""}
        ${saint.patron&&saint.patron.length?`<div class="small">${esc(t("patronage"))}: ${esc(saint.patron.join(", "))}</div>`:""}
        <div>${esc(saint.bio)}</div>
        ${saint.wiki?`<div class="btnRow" style="margin-top:6px"><button class="btn btnGhost" data-action="ext" data-url="${esc(saint.wiki)}">Wikipedia ↗</button></div>`:""}</div></div></div>`
      : `<p class="small" style="margin:8px 0">${esc(t("ferialNote"))}</p>`}
      ${cites.length?`<div class="citeGrid"><div class="small" style="margin-bottom:4px"><b>${esc(t("properReadings"))}</b></div>
        ${cites.map(([l,c2])=>`<div><b>${esc(l)}:</b> ${esc(c2)}</div>`).join("")}</div>`:""}
      ${(dd&&dd.quote)?`<div class="verseBox">“${esc(dd.quote)}”<br><span class="small">— ${esc(feast)}</span></div>`:""}`
      : `<p class="small">${esc(t("santoralRange"))}</p>`}
    </section>`;
}
function saintsHTML(){
  const q = norm(state.saintQ);
  const loc = SAINTS.map((s,i)=>parishSaintLoc(s,i));
  const list = loc.filter(s=>!q || norm(s.name+" "+s.patron+" "+s.bio).includes(q));
  return saintDayHTML() + `
    <p class="small" style="margin-top:12px">${SAINTS.length} ${t("saintsCount")} · ${t("saintsSub")}</p>
    <div class="searchRow"><input id="saintQ" placeholder="${esc(t("searchSaints"))}" value="${esc(state.saintQ)}"></div>
    <section class="card">
      ${list.map(s=>`<div class="eventRow"><div class="avatar">${esc(s.name.replace(/^(San|Santa|Santo|Beato|Beata|Nuestra Señora)\s*/,"").slice(0,1))}</div>
        <div style="flex:1"><b>${esc(s.name)}</b> <span class="tag gold">${esc(s.feast)}</span>
        <div class="small">${t("patronage")}: ${esc(s.patron)}</div><div class="small">${esc(s.bio)}</div></div></div>`).join("") || `<p>${t("noSaint")}</p>`}
    </section>`;
}

// ---------- CALENDARIO ----------
function bulletinLabel(b){ if(!b||!b.y) return "";
  const L = getLang(), months = MON_[L] || MON_.en;
  // La semana del boletín a veces cruza de mes (ej. 29 nov – 5 dic).
  if(b.mo2 && +b.mo2 !== +b.mo) return t("bulletinWeek2").replace("{d1}", b.d1).replace("{m1}", months[b.mo]||"").replace("{d2}", b.d2).replace("{m2}", months[b.mo2]||"").replace("{y}", b.y);
  return t("bulletinWeek").replace("{d1}", b.d1).replace("{d2}", b.d2).replace("{m}", months[b.mo]||"").replace("{y}", b.y); }
async function fetchTxtTo(url, ms){
  const c = new AbortController(); const to = setTimeout(()=>{ try{ c.abort(); }catch(e){} }, ms);
  try{ const r = await fetch(url, { signal:c.signal, cache:"no-store" }); clearTimeout(to); if(r&&r.ok) return await r.text(); }catch(e){ clearTimeout(to); }
  return "";
}
function bulKey(b){ return b&&b.y ? (+b.y)*10000+(+b.mo)*100+(+b.d1) : 0; }
async function loadBulletinLive(){
  try{
    const c = state.bulletinLive;
    // Si el respaldo empaquetado es más nuevo que lo guardado, manda el respaldo
    // (así un teléfono con la semana vieja se actualiza aunque falle la descarga).
    if(bulKey(BULLETIN_FALLBACK) > bulKey(c)) state.bulletinLive = { ...BULLETIN_FALLBACK, ts: 0 };
    const cNow = state.bulletinLive;
    const okCache = cNow && cNow.ts && /\/hccc_santa-cruz-catholic-church_bulletin_\d{4}_/i.test(cNow.pdf||"") && Date.now()-cNow.ts < 24*3600*1000;
    if(okCache) return;
    let html = "";
    // 1 · Perchance superFetch (solo existe en el preview).
    try{ if(typeof root!=="undefined"&&root.superFetch) html = await Promise.race([root.superFetch(PARISH_BULLETIN_PAGE).then(r=>r.text()), new Promise(res=>setTimeout(()=>res(""), 15000))]); }catch(e){}
    // 2 · Fetch directo (si la página parroquial permite CORS). Con tiempo límite.
    if(!html) html = await fetchTxtTo(PARISH_BULLETIN_PAGE, 12000);
    // 3 · Respaldo allorigins (el mismo que ya usan las noticias en vivo).
    if(!html){ try{
      const jsTxt = await fetchTxtTo("https://api.allorigins.win/get?url="+encodeURIComponent(PARISH_BULLETIN_PAGE)+"&_t="+Date.now(), 15000);
      if(jsTxt){ const w = JSON.parse(jsTxt); html = (w&&w.contents)||""; }
    }catch(e){} }
    if(!html){ try{ renderHome(); }catch(e){} return; }
    const pdfs = [...html.matchAll(/https:\/\/irp\.cdn-website\.com\/ba39fac3\/files\/uploaded\/hccc_santa-cruz-catholic-church_bulletin_[^"'\s<>]+\.pdf/gi)].map(m=>m[0]);
    const first = pdfs[0];
    if(!first){ try{ renderHome(); }catch(e){} return; }
    const views = [...html.matchAll(/https?:\/\/(?:www\.)?bulletins\.jcpress\.com\/books\/[^"'\s<>#]+/gi)].map(m=>m[0]);
    let nb = null, dm;
    // Cruce de mes: bulletin_2026_11_29-12-05 (29 nov – 5 dic).
    dm = first.match(/bulletin_(\d{4})_(\d{2})_(\d{2})-(\d{2})-(\d{2})/);
    if(dm) nb = { ts: Date.now(), y:+dm[1], mo:+dm[2], d1:+dm[3], mo2:+dm[4], d2:+dm[5], pdf:first, view:views[0]||"" };
    // Mismo mes: bulletin_2026_11_01-07.
    if(!nb){ dm = first.match(/bulletin_(\d{4})_(\d{2})_(\d{2})[_-](\d{2})/);
      if(dm) nb = { ts: Date.now(), y:+dm[1], mo:+dm[2], d1:+dm[3], d2:+dm[4], pdf:first, view:views[0]||"" }; }
    if(!nb){ const t=new Date(), s=new Date(t); s.setDate(t.getDate()-t.getDay());
      const e=new Date(s); e.setDate(s.getDate()+6);
      nb = { ts: Date.now(), y:s.getFullYear(), mo:s.getMonth()+1, d1:s.getDate(), d2:e.getDate(), pdf:first, view:views[0]||"" }; }
    state.bulletinLive = nb; store.set("bulletin.live", nb); renderHome();
  }catch(e){}
}
// ---------- Lector del boletín dentro de la app (texto limpio + traducción) ----------
// El botón «Descargar PDF» abre el PDF limpio; además «Leer» extrae el texto del
// PDF (PDF.js) y lo muestra aquí mismo, traducido al idioma de la app (MyMemory,
// igual que el resto de la app; el original siempre queda a un toque).
let bulRead = { open:false, loading:false, trLoading:false, trErr:"", err:"", pages:[], page:0, trPages:{}, trLang:"", showEs:false, url:"" };
let _pdfjsLib = null;
async function bulPdfLib(){
  if(_pdfjsLib) return _pdfjsLib;
  const m = await import("https://esm.sh/pdfjs-dist@4.4.168/build/pdf.min.mjs");
  try{ m.GlobalWorkerOptions.workerSrc = "https://esm.sh/pdfjs-dist@4.4.168/build/pdf.worker.min.mjs"; }catch(e){}
  _pdfjsLib = m; return m;
}
async function bulPdfBytes(url){
  try{ if(typeof root!=="undefined"&&root.superFetch){ const b = await root.superFetch(url).then(r=>r.arrayBuffer()); if(b && b.byteLength > 1000) return b; } }catch(e){}
  try{ const r = await fetch(url, { cache:"no-store" }); if(r&&r.ok){ const b = await r.arrayBuffer(); if(b.byteLength > 1000) return b; } }catch(e){}
  try{ const r2 = await fetch("https://api.allorigins.win/raw?url="+encodeURIComponent(url)+"&_t="+Date.now(), { cache:"no-store" });
    if(r2&&r2.ok){ const b = await r2.arrayBuffer(); if(b.byteLength > 1000) return b; } }catch(e){}
  return null;
}
async function bulExtract(url){
  const data = await bulPdfBytes(url);
  if(!data) throw new Error("net");
  const pdfjs = await bulPdfLib();
  const doc = await pdfjs.getDocument({ data, useSystemFonts:true }).promise;
  const pages = [];
  const n = Math.min(doc.numPages || 0, 12);
  for(let p = 1; p <= n; p++){
    const pg = await doc.getPage(p);
    const tc = await pg.getTextContent();
    let tx = "", prevY = null;
    for(const it of (tc.items || [])){
      const s = String((it && it.str) || "");
      if(!s.trim()) continue;
      const y = (it.transform && typeof it.transform[5] === "number") ? it.transform[5] : null;
      if(tx && (it.hasEOL || (y !== null && prevY !== null && Math.abs(y - prevY) > 2))) tx += "\n";
      else if(tx && !/\s$/.test(tx)) tx += " ";
      tx += s.trim(); prevY = y;
    }
    tx = tx.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").replace(/[\u0000-\u0008\u000B-\u001F]/g, "").trim();
    if(tx) pages.push(tx);
    try{ pg.cleanup(); }catch(e){}
  }
  try{ await doc.destroy(); }catch(e){}
  return pages;
}
function bulTrKey(url, lang, idx){ return url + "|" + lang + "#" + idx; }
function bulTrGetPage(url, lang, idx){ try{ const c = JSON.parse(localStorage.getItem("bulletin.tr.v1") || "{}"); const v = c[bulTrKey(url, lang, idx)]; return (typeof v === "string" && v) ? v : ""; }catch(e){ return ""; } }
function bulTrSetPage(url, lang, idx, v){ try{ const c = JSON.parse(localStorage.getItem("bulletin.tr.v1") || "{}"); c[bulTrKey(url, lang, idx)] = v;
  const ks = Object.keys(c); while(ks.length > 40) delete c[ks.shift()];
  localStorage.setItem("bulletin.tr.v1", JSON.stringify(c)); }catch(e){} }
// Si el usuario cambia el idioma con el lector abierto, se descarta la
// traducción en memoria (la guardada por idioma queda en caché).
function bulSyncLang(){
  const L = getLang();
  if(bulRead.trLang !== L){ bulRead.trLang = L; bulRead.trPages = {}; bulRead.showEs = false; bulRead.trErr = ""; }
}
// Si un fragmento falla, se deja el original: nunca se queda colgado.
// El texto extraído trae un salto por línea visual: para traducir se
// reagrupa en párrafos de ~450 caracteres (pocos pedidos, rápido).
function bulTrChunksPage(text){
  const flat = String(text).replace(/\s+/g, " ").trim();
  const out = [];
  let t = flat;
  while(t.length > 450){ let k = t.lastIndexOf(" ", 450); if(k < 200) k = 450; out.push(t.slice(0, k)); t = t.slice(k).trim(); }
  if(t) out.push(t);
  return out.length ? out : [String(text)];
}
async function bulTranslatePage(url, lang, idx, text){
  const parts = [];
  const chs = bulTrChunksPage(text);
  for(const ch of chs){
    try{ parts.push(await myMemory(ch, "es|" + lang)); }
    catch(e){ parts.push(ch); }
  }
  const txt = parts.join("\n");
  bulTrSetPage(url, lang, idx, txt);
  return txt;
}
function bulEnsureTrPage(){
  bulSyncLang();
  const L = getLang();
  if(L === "es" || bulRead.showEs || !bulRead.open || !bulRead.pages.length) return;
  const idx = bulRead.page, url = bulRead.url;
  if(bulRead.trPages[idx] || bulRead.trLoading) return;
  const cached = bulTrGetPage(url, L, idx);
  if(cached){ bulRead.trPages[idx] = cached; try{ renderHome(); }catch(e){} return; }
  bulRead.trLoading = true; try{ renderHome(); }catch(e){}
  (async () => {
    try{ const txt = await bulTranslatePage(url, L, idx, bulRead.pages[idx] || "");
      if(bulRead.open && bulRead.url === url && getLang() === L){ bulRead.trPages[idx] = txt; bulRead.trErr = ""; }
    }catch(e){ if(bulRead.open && bulRead.url === url){ bulRead.trPages[idx] = false; bulRead.trErr = String((e && e.message) || e).slice(0, 140); } }
    bulRead.trLoading = false;
    // Si el usuario cambió de página mientras traducía, arranca la actual.
    try{ if(bulRead.open && bulRead.url === url){ renderHome(); bulEnsureTrPage(); } }catch(e){}
  })();
}
function bulStartRead(){
  const bl = state.bulletinLive || {};
  const url = bl.pdf || "";
  if(!url) return;
  bulSyncLang();
  if(bulRead.open && bulRead.url === url && (bulRead.pages.length || bulRead.loading)) { try{ renderHome(); }catch(e){} bulEnsureTrPage(); return; }
  bulRead = { open:true, loading:true, trLoading:false, trErr:"", err:"", pages:[], page:0, trPages:{}, trLang:getLang(), showEs:false, url };
  try{ renderHome(); }catch(e){}
  setTimeout(()=>{ try{ const s = document.querySelector("#sec-home-bulletin"); if(s) s.scrollIntoView({ behavior:"smooth", block:"start" }); }catch(e){} }, 150);
  (async () => {
    try{
      const pages = await bulExtract(url);
      if(!pages.length) throw new Error("empty");
      if(bulRead.url !== url) return;
      bulRead.pages = pages; bulRead.page = 0; bulRead.loading = false;
      try{ renderHome(); }catch(e){}
      bulEnsureTrPage();
    }catch(e){
      if(bulRead.url !== url) return;
      bulRead.loading = false; bulRead.err = "x";
      try{ renderHome(); }catch(e){}
    }
  })();
}
function bulReadHTML(){
  if(!bulRead.open) return "";
  bulSyncLang();
  const bl = state.bulletinLive || {};
  const L = getLang();
  let body = "";
  if(bulRead.loading) body = `<p class="small">… ${esc(t("bulReading"))}</p>`;
  else if(bulRead.err) body = `<div class="notice">${esc(t("bulReadErr"))}</div>`;
  else{
    const n = bulRead.pages.length, i = Math.min(Math.max(bulRead.page || 0, 0), Math.max(n - 1, 0));
    const orig = bulRead.pages[i] || "";
    let txt = orig, waiting = false;
    if(L !== "es" && !bulRead.showEs){
      const tr = bulRead.trPages[i];
      if(typeof tr === "string" && tr) txt = tr;
      else if(bulRead.trLoading) waiting = true;
    }
    // Mientras traduce se muestra el original: la persona ya puede ir leyendo.
    body = (waiting ? `<p class="small">… ${esc(t("translating"))}</p>` : "")
      + `<div class="prayerText" style="white-space:pre-line;max-height:50vh;overflow:auto">${esc(txt)}</div>`;
    // Una página a la vez, con números (sin palabras: sirve en todo idioma).
    if(n > 1) body += `<div class="btnRow" style="justify-content:space-between;align-items:center;margin-top:6px">`
      + `<button class="btn btnGhost" data-action="bulletin-page" data-d="-1"${i === 0 ? " disabled" : ""}>‹</button>`
      + `<span class="small">${i + 1}/${n}</span>`
      + `<button class="btn btnGhost" data-action="bulletin-page" data-d="1"${i >= n - 1 ? " disabled" : ""}>›</button></div>`;
  }
  const hasTr = (typeof bulRead.trPages[bulRead.page] === "string" && bulRead.trPages[bulRead.page]);
  return `<div class="ordSec" style="margin-top:8px">${body}
    ${bulRead.trErr && !bulRead.trLoading ? `<p class="small">⚠️ ${esc(bulRead.trErr)}</p>` : ""}
    <div class="btnRow" style="margin-top:8px">`
    + (L !== "es" && !bulRead.loading && !bulRead.err
      ? `<button class="btn btnGhost" data-action="bulletin-tr">${(!bulRead.showEs && hasTr) ? "👁 " + esc(t("showOriginal")) + " (ES)" : esc(t("translateBtn"))}</button>` : "")
    + (bl.pdf ? `<button class="btn btnGhost" data-action="ext" data-url="${esc(bl.pdf)}">${esc(t("bulPdf"))} 📕</button>` : "")
    + (bl.view ? `<button class="btn btnGhost" data-action="ext" data-url="${esc(bl.view)}">${esc(t("bulView"))}</button>` : "")
    + `<button class="btn btnGhost" data-action="bulletin-read-close">${esc(t("close"))} ✕</button></div></div>`;
}
function renderCalendar(){
  if (!$("#view-calendar")) return; // el shell publicado puede no traer calendario
  ensureCalLive(); // carga el mes en vivo y repinta al llegar
  const cur = state.calCursor;
  const ED = canEdit();
  const monthName = cur.toLocaleString(localeOf(),{month:"long", year:"numeric"});
  const allF = "Todas";
  const views = [["mes",t("v_month")],["semana",t("v_week")],["dia",t("v_day")]];
  let cal = `<h2 class="serif" style="margin:4px 0">${t("calTitle")}</h2>
    <p class="small">${esc(parish().name)} · ${t("calSub")}</p>
    <div class="subnav">${views.map(([v,l])=>`<button class="${state.calView===v?"active":""}" data-action="cal-view" data-v="${v}">${l}</button>`).join("")}</div>
    <div class="chipRow"><button class="fchip ${state.calFilter==="Todas"?"active":""}" data-action="cal-filter" data-cat="Todas">${t("allCats")}</button>
      ${CATEGORIES.map(c=>`<button class="fchip ${state.calFilter===c?"active":""}" data-action="cal-filter" data-cat="${c}"><span class="catDot" style="background:${catColor(c)}"></span>${catName(c)}</button>`).join("")}</div>`;
  cal += `<section class="card"><h3>${t("specialT")}</h3><p class="sub">${t("specialSub")}</p>
    ${allEvents().filter(e=>e.special).map(ev=>`<div class="eventRow"><div class="dateBox"><div class="dw">⭐</div><div class="dn">✦</div></div>
      <div style="flex:1"><div><span class="catDot" style="background:${catColor(ev.category)}"></span><b>${esc(ev.title)}</b></div>
      <div class="small">${esc(nextDateStr(ev))} · ${esc(ev.time)} · ${esc(ev.location||"")}</div>
      <div class="small">${esc(ev.desc||"")}</div></div>
      <button class="btn ${state.reminders.includes(ev.id)?"btnNavy":"btnGhost"}" data-action="rem-toggle" data-id="${ev.id}">${state.reminders.includes(ev.id)?t("reminderOn"):t("remindMe")}</button></div>`).join("")}
  </section>`;
  if(state.calView==="mes") cal += monthHTML(cur, monthName);
  else if(state.calView==="semana") cal += weekHTML();
  else cal += dayHTML();
  cal += `<section class="card"><h3>📋 ${state.calFilter==="Todas"?t("allEventsT"):t("eventsCat")+": "+catName(state.calFilter)}</h3>${eventListHTML(mergedEvents(state.calFilter))}</section>`;
  cal += `<section class="card"><h3>${t("sacrT")}</h3><p class="sub">${t("sacrSub")}</p>
    ${sacrLoc().map(s=>`<div class="eventRow"><div style="flex:1"><b>${esc(s.h)}</b><div class="small">${esc(s.p)}</div></div></div>`).join("")}
    <div class="btnRow"><button class="btn btnGhost" data-action="ext" data-url="https://www.hcccsantacruz.org/sacraments">hcccsantacruz.org ↗</button></div></section>`;
  cal += celebrationHTML();
  const vc = $("#view-calendar");
  if (vc) vc.innerHTML = cal;
}
function renderVocacion(){
  const v = $("#view-vocacion");
  if (v) v.innerHTML = `<h2 class="serif" style="margin:4px 0">${t("tab_vocacion")}</h2>` + vocacionesHTML();
}
function celebrationHTML(){
  const ED = canEdit();
  const list = datedAll().filter(e=>!e.date || e.date>=toISO(new Date())).sort((a,b)=>(a.date||"")<(b.date||"")?-1:1);
  return `<section class="card" id="sec-celebraciones"><h3>⭐ ${t("celebT")}</h3><p class="sub">${t("celebSub")}</p>
    ${list.length?eventListHTML(list, ED):`<p class="small">${t("celebEmpty")}</p>`}
    ${ED?`<h4 style="margin:10px 0 2px">${t("celebT")}</h4>
    <label>${t("celebNameL")}</label><input id="cbTitle" placeholder="…">
    <div class="grid2"><div><label>${t("sectionL")}</label><select id="cbCat"><option value="Sacramentos">${catName("Sacramentos")}</option><option value="Misa">${catName("Misa")}</option><option value="Comunidad">${catName("Comunidad")}</option><option value="Servicio">${catName("Servicio")}</option></select></div>
    <div><label>${t("celebDateL")}</label><input id="cbDate" type="date"></div></div>
    <div class="grid2"><div><label>${t("timeL")}</label><input id="cbTime" placeholder="6:00 PM"></div>
    <div><label>${t("placeL")}</label><input id="cbPlace" placeholder="Templo histórico"></div></div>
    <label>${t("celebrantL")}</label><input id="cbCel" placeholder="Rev Father Hernando Cortes, SF">
    <label>${t("messageL")}</label><textarea id="cbDesc" placeholder="…"></textarea>
    <div class="btnRow"><button class="btn btnGold" data-action="celeb-add">${t("publish")}</button></div>`:`<p class="small">${t("readOnlyNote")}</p>`}
  </section>`;
}
function eventListHTML(list, showDel){
  if(!list.length) return `<p class="small">${t("noEvents")}</p>`;
  return list.map(ev=>{
    const sup = state.support[ev.id];
    return `<div class="eventRow"><div class="dateBox"><div class="dw">${esc(dayName(ev.day).slice(0,3).toUpperCase())}</div><div class="dn">✦</div></div>
    <div style="flex:1"><div><span class="catDot" style="background:${catColor(ev.category)}"></span><b>${esc(ev.title)}</b>${ev.group?` <span class="tag">${esc(ev.group)}</span>`:""}${ev.special?` <span class="tag gold">⭐</span>`:""}</div>
    <div class="small">${esc(ev.time)} · ${esc(ev.location||"")}${ev.cel?` · ${esc(t("celebrantL"))}: ${esc(ev.cel)}`:""} · ${esc(recName(ev.recurring))}</div>
    <div class="small">${esc(ev.desc||"")}</div>
    ${ev.category==="Misa"?massMinistersHTML(ev):""}
    ${ev.category==="Misa"?massIntentionsHTML(ev):""}
    ${sup?`<div class="small">💛 ${sup.vol} ${t("vols")} · $${sup.monto} ${t("inSupport")}</div>`:""}
    <div class="btnRow">
      ${ev.category==="Misa"?`<button class="btn btnGhost" data-action="mass-readings" data-day="${ev.day}">${t("readingsThatDay")}</button>`:""}
      ${ev.mass?`<button class="btn btnGhost" data-action="ministry-goto" data-m="${esc(ev.mass)}">${t("viewMinistries")}</button>`:""}
      <button class="btn btnGhost" data-action="ics" data-id="${ev.id}">${t("toCalendar")}</button>
      <button class="btn ${state.reminders.includes(ev.id)?"btnNavy":"btnGhost"}" data-action="rem-toggle" data-id="${ev.id}">${state.reminders.includes(ev.id)?t("reminderOn"):t("remindMe")}</button>
      <button class="btn btnGhost" data-action="support-open" data-id="${ev.id}">${t("support")}</button>
      ${showDel?`<button class="btn btnGhost" data-action="celeb-del" data-id="${ev.id}">${t("delete")}</button>`:""}
    </div>
    <div class="supportForm" ${state._supportOpen===ev.id?"":"hidden"} id="sup-${ev.id}">
      <div class="btnRow">
        ${[5,10,25].map(a=>`<button class="btn btnGhost" data-action="support-give" data-id="${ev.id}" data-amt="${a}">$${a}</button>`).join("")}
        <button class="btn btnNavy" data-action="support-vol" data-id="${ev.id}">${t("beVolunteer")}</button>
      </div>
    </div></div></div>`;
  }).join("");
}
function monthHTML(cur, monthName){
  const y=cur.getFullYear(), m=cur.getMonth();
  const firstDow=(new Date(y,m,1).getDay()+6)%7;
  const days=new Date(y,m+1,0).getDate();
  const byISO={};
  mergedEvents(state.calFilter).forEach(ev=>{ eventDates(ev,cur).forEach(d=>{ const k=toISO(d); (byISO[k]=byISO[k]||[]).push(ev); }); });
  const dows = DOWS[getLang()] || ["L","M","X","J","V","S","D"];
  let cells=dows.map(d=>`<div class="dow">${d}</div>`).join("");
  for(let i=0;i<firstDow;i++) cells+=`<div></div>`;
  for(let d=1;d<=days;d++){
    const iso=`${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const evs=byISO[iso]||[];
    cells+=`<div class="calDay ${evs.length?"has":""} ${iso===state.calSel?"sel":""}" data-action="cal-day" data-iso="${iso}">
      <div class="n">${d}</div>${evs.slice(0,2).map(e=>`<div class="ev">• ${esc(e.title.split("·")[0].slice(0,14))}</div>`).join("")}${evs.length>2?`<div class="ev">+${evs.length-2}</div>`:""}</div>`;
  }
  const selEvs=(byISO[state.calSel]||[]);
  return `<section class="card"><div style="display:flex;align-items:center;gap:8px">
      <button class="btn btnGhost" data-action="cal-move" data-dir="-1">←</button>
      <h3 style="margin:0 auto;text-transform:capitalize">${esc(monthName)}</h3>
      <button class="btn btnGhost" data-action="cal-move" data-dir="1">→</button>
      <button class="btn btnGhost" data-action="cal-today">${t("today")}</button></div>
      <div class="calGrid">${cells}</div></section>
    <section class="card"><h3>${t("selDay")} (${state.calSel})</h3>
      ${selEvs.length? eventListHTML(selEvs): `<p class="small">${t("noDayEvents")}</p>`}
    </section>`;
}
function weekHTML(){
  const sel=new Date(state.calSel+"T12:00:00"); if(isNaN(sel)) return "";
  const dow=(sel.getDay()+6)%7; const mon=new Date(sel); mon.setDate(mon.getDate()-dow);
  const days=[...Array(7)].map((_,i)=>{ const d=new Date(mon); d.setDate(d.getDate()+i); return d; });
  return `<section class="card"><div style="display:flex;align-items:center;gap:8px">
      <button class="btn btnGhost" data-action="cal-weekmove" data-dir="-1">←</button>
      <h3 style="margin:0 auto">${t("weekOf")} ${days[0].getDate()} ${t("toW")} ${days[6].getDate()} ${t("ofMonth")} ${esc(days[0].toLocaleString(localeOf(),{month:"long"}))}</h3>
      <button class="btn btnGhost" data-action="cal-weekmove" data-dir="1">→</button></div>
      ${days.map(d=>{
        const iso=toISO(d);
        const evs=mergedEvents(state.calFilter).filter(ev=>ev.date?ev.date===iso:(DAYKEY_IDX[ev.day]===d.getDay() && (ev.recurring==="Semanal" || d>=new Date(new Date().setHours(0,0,0,0)))));
        return `<div class="eventRow"><div class="dateBox"><div class="dw">${esc(d.toLocaleString(localeOf(),{weekday:"short"}).toUpperCase())}</div><div class="dn">${d.getDate()}</div></div>
          <div style="flex:1">${evs.length? evs.map(ev=>`<div><span class="catDot" style="background:${catColor(ev.category)}"></span><b>${esc(ev.title)}</b> <span class="small">${esc(ev.time)}</span></div>`).join("") : `<span class="small">${t("noEvents")}</span>`}</div>
          <button class="btn btnGhost" data-action="cal-dayjump" data-iso="${iso}">${t("seeBtn")}</button></div>`;
      }).join("")}
    </section>`;
}
function dayHTML(){
  const d=new Date(state.calSel+"T12:00:00");
  const iso=toISO(d);
  const evs=mergedEvents(state.calFilter).filter(ev=>ev.date?ev.date===iso:DAYKEY_IDX[ev.day]===d.getDay());
  const title = isNaN(d) ? state.calSel : d.toLocaleString(localeOf(),{weekday:"long", day:"numeric", month:"long"});
  return `<section class="card"><div style="display:flex;align-items:center;gap:8px">
      <button class="btn btnGhost" data-action="cal-daymove" data-dir="-1">←</button>
      <h3 style="margin:0 auto;text-transform:capitalize">${esc(title)}</h3>
      <button class="btn btnGhost" data-action="cal-daymove" data-dir="1">→</button></div>
      ${evs.length? eventListHTML(evs): `<p class="small">${t("nothingDay")}</p>`}
    </section>`;
}

function dirFormOpen(){ return state.dirForm || state.editingId; }
function dirAll(){ return mix(Sync.coll("directory"), state.directoryExtra, DIRECTORY_SEED).filter(m=>!state.directoryHidden.includes(m.id)); }
function gname(id){ const g = GROUPS.find(x=>x.id===id); if(!g) return id; const L = getLang(); if(L==="es") return g.name; const e = (GROUP_I18N[g.id]||{})[L]; return (e && e.n) || g.name; }
function gdesc(g){ const L = getLang(); if(L==="es") return g.desc||""; const e = (GROUP_I18N[g.id]||{})[L]; if(e && e.d) return e.d; return (L==="en" && g.descEn) || g.desc||""; }
// Clero: bio y horario traducidos por id (nombres propios no se tocan).
function cloc(c){ const L = getLang(); if(!c || L==="es") return {bio:(c&&c.bio)||"", office:(c&&c.office)||""}; const e = (CLERGY_I18N[c.id]||{})[L]; if(e) return {bio:e.b||c.bio||"", office:e.o||c.office||""}; return {bio:c.bio||"", office:c.office||""}; }
// Textos fijos de parroquia por coincidencia exacta (si el párroco los cambia, sale su texto).
function parStr(s){ const L = getLang(); if(L==="es" || !s) return s||""; const e = (PARISHSTR_I18N[String(s)]||{})[L]; return e || s; }
// Fechas relativas que escribe la oficina ("Ayer", "Hace 3 días"...) al idioma actual.
function newsDateLoc(d){ const s = String(d||"").trim(); if(!s) return ""; let m; const T = (k,n)=>t(k).replace("{n}", n);
  if(/^(hoy|today)$/i.test(s)) return t("dateToday");
  if(/^(ayer|yesterday)$/i.test(s)) return t("dateYesterday");
  if(/^(anteayer|day before yesterday)$/i.test(s)) return t("dateDayBefore");
  if((m = s.match(/^hace\s+(\d+)\s+d[ií]as?$/i)) || (m = s.match(/^(\d+)\s+days?\s+ago$/i))) return T("dateDaysAgo", m[1]);
  if((m = s.match(/^hace\s+(\d+)\s+horas?$/i)) || (m = s.match(/^(\d+)\s+hours?\s+ago$/i)) || (m = s.match(/^hace\s+(\d+)\s*h$/i))) return T("dateHoursAgo", m[1]);
  if((m = s.match(/^hace\s+(\d+)\s+minutos?$/i)) || (m = s.match(/^(\d+)\s+minutes?\s+ago$/i)) || (m = s.match(/^hace\s+(\d+)\s*min$/i))) return T("dateMinsAgo", m[1]);
  return s; }
// Valor de ministerio sin asignar ("Por asignar" guardado) al idioma actual.
function minVal(v){ return v === "Por asignar" ? t("unassigned") : (v || ""); }
function gcatLabel(c){ const k = t("gcat_"+c); return k === ("gcat_"+c) ? c : k; }
function clergyRoleName(r){ const key = "role_"+String(r||"").toLowerCase(); const k = t(key); return k === key ? r : k; }
function dirListHTML(){
  const q = norm(state.dirQ);
  const list = dirAll().filter(m=>
    (state.dirGroup==="Todas" || (m.groups||[]).includes(state.dirGroup)) &&
    (!q || norm(m.family+" "+(m.contact||"")+" "+(m.last||"")+" "+((m.members||[]).map(x=>x.name).join(" "))+((m.birthdays||[]).map(b=>b.name).join(" "))).includes(q)));
  if(!list.length) return `<p class="small">${t("noResults")}</p>`;
  return list.map(m=>`<div class="eventRow"><div class="avatar">${esc((m.family||"?").replace(/^(Familia|D\.|Dña\.)\s*/,"").slice(0,1))}</div>
    <div style="flex:1"><b>${esc(m.family)}</b>${m.mine?` <span class="tag">✍️</span>`:""}
      ${m.clergy?` <span class="tag gold">${esc(clergyRoleName(m.clergy))}</span>`:""}
      ${m.homebound?` <span class="tag red">${esc(t("homeboundTag"))}</span>`:""}
      <div class="small">${esc(m.contact||"")}${m.phone?` · <a href="${telHref(m.phone)}">${esc(m.phone)}</a>`:""}${m.email?` · <a href="mailto:${esc(m.email)}">${esc(m.email)}</a>`:""}</div>
      ${m.address?`<div class="small">📍 ${esc(m.address)}</div>`:""}
      ${(m.members&&m.members.length)?`<div class="small">👥 ${esc(t("dirMembers"))}: ${m.members.map(x=>esc(x.name)+(x.group?` (${esc(gname(x.group))})`:"")).join(" · ")}</div>`:""}
      ${(m.groups&&m.groups.length)?`<div class="chipRow">${m.groups.map(g=>`<span class="tag green">${esc(gname(g))}</span>`).join("")}</div>`:""}
      ${(m.birthdays||[]).map(b=>`<div class="small">🎂 ${esc(b.name)} — ${esc(b.md)}</div>`).join("")}
      ${m.anniversary?`<div class="small">💒 ${esc(m.anniversary.couple)} — ${esc(m.anniversary.md)}</div>`:""}
      ${m.notes?`<div class="small" style="font-style:italic">📝 ${esc(m.notes)}</div>`:""}
      <div class="btnRow">${canEdit()?`<button class="btn btnGhost" data-action="dir-edit" data-id="${m.id}">${t("editMember")}</button>`:""}
      ${(delOk(canEdit()||m.mine))?`<button class="btn btnGhost" data-action="dir-del" data-id="${m.id}">${t("delete")}</button>`:""}</div>
    </div></div>`).join("");
}
function intRowHTML(i){
  const ED = canEdit();
  const mz = i.massId || i.mass;
  return `<div class="eventRow"><div style="flex:1"><span class="tag ${(i.type==="Defunciones"||i.type==="Exequias")?"red":(i.type==="Cumpleaños"||i.type==="Nacimientos"||i.type==="Quinceañeras")?"gold":"green"}">${esc(intTypeName(i.type))}</span>
    <div><b>${esc(i.names)}</b> <span class="small">· ${esc(i.date)}</span></div>${mz?`<div class="small">⛪ ${esc(mz)}${i.place?` · ${esc(i.place)}`:""}</div>`:""}<div class="small">${esc(i.text)}</div></div>
    ${delOk(ED||i.mine)?`<button class="btn btnGhost" data-action="int-del" data-id="${i.id}">${t("delete")}</button>`:`<button class="btn btnGhost" data-action="int-greet" data-id="${i.id}">${t("greetBtn")}</button>`}</div>`;
}
function dirFormHTML(){
  const m = state.editingId ? dirAll().find(x=>x.id===state.editingId) : null;
  const bdayLines = (m?.birthdays||[]).map(b=>`${b.name}, ${b.md}`).join("\n");
    return `<h4 style="margin:10px 0 2px">${m?t("editMember"):t("addMember")}</h4>
    <label>${t("famNameL")}</label><input id="dmFam" value="${esc(m?.family||"")}" placeholder="${esc(t("famNamePh"))}">
    <div class="grid2"><div><label>${t("contactL")}</label><input id="dmContact" value="${esc(m?.contact||"")}"></div>
    <div><label>${t("phoneL")}</label><input id="dmPhone" value="${esc(m?.phone||"")}" placeholder="(505) 555-0000"></div></div>
    <div class="grid2"><div><label>${t("emailL")}</label><input id="dmEmail" value="${esc(m?.email||"")}" placeholder="correo@ejemplo.org"></div>
    <div><label>${t("addressL2")}</label><input id="dmAddr" value="${esc(m?.address||"")}"></div></div>
    <div class="grid2"><div><label>${t("dirClergy")}</label><select id="dmClergy">
      <option value="">${esc(t("optLay"))}</option>
      <option value="parroco" ${m?.clergy==="parroco"?"selected":""}>${esc(t("role_parroco"))}</option>
      <option value="vicario" ${m?.clergy==="vicario"?"selected":""}>${esc(t("role_vicario"))}</option>
      <option value="diacono" ${m?.clergy==="diacono"?"selected":""}>${esc(t("role_diacono"))}</option>
      <option value="religiosa" ${m?.clergy==="religiosa"?"selected":""}>${esc(t("role_religiosa"))}</option>
    </select></div>
    <div><label> </label><label style="font-weight:400"><input type="checkbox" id="dmHome" ${m?.homebound?"checked":""}> ${esc(t("homeboundTag"))}</label></div></div>
    <label>${t("dirGroups")}</label><div class="chipRow">${GROUPS.map(g=>`<label class="fchip" style="font-weight:400;cursor:pointer"><input type="checkbox" data-dmgroup="${g.id}" ${((m?.groups)||[]).includes(g.id)?"checked":""}> ${esc(g.name)}</label>`).join("")}</div>
    <label>${t("dirMembers")}</label><textarea id="dmMembers" placeholder="Sofía (g2)&#10;María">${esc((m?.members||[]).map(x=>x.name+(x.group?` (${x.group})`:"")).join("\n"))}</textarea>
    <label>${t("bdaysL")}</label><textarea id="dmBdays" placeholder="Sofía, 06-08&#10;José, 11-02">${esc(bdayLines)}</textarea>
    <div class="grid2"><div><label>${t("annivL")}</label><input id="dmCouple" value="${esc(m?.anniversary?.couple||"")}" placeholder="${esc(t("couplePh"))}"></div>
    <div><label>${t("dateL")} (MM-DD)</label><input id="dmAnniv" value="${esc(m?.anniversary?.md||"")}" placeholder="06-14"></div></div>
    <label>${t("notesL2")}</label><textarea id="dmNotes" placeholder="${esc(t("notesPh"))}">${esc(m?.notes||"")}</textarea>
        <p class="small">👁️ ${t("sharedNote")}</p>
<div class="btnRow"><button class="btn btnGold" data-action="dir-save">${t("saveMember")}</button>
    <button class="btn btnGhost" data-action="dir-cancel">${t("cancelBtn")}</button></div>`;

}

// ---------- MÁS ----------
// ---------- donativos: proyectos, metas, avances, agradecimientos ----------
// Sitio seguro de donaciones en línea de la parroquia (instrucciones de hcccsantacruz.org/giving).
const OSV_FUNDS_URL = "https://osvhub.com/hcccsantacruz/funds";
const SF_DONATE_URL = "https://www.manyanet-us.org/vocations-support-prayer";
function chapelPhotos(){
  const srv = Sync.coll("givingUpdates").filter(u=>u.pid==="blessed-sacrament" && u.photo);
  const loc = (state.giving.updates["blessed-sacrament"] || []).filter(u=>u.photo);
  const seen = new Set(), out = [];
  for(const u of [...srv, ...loc]){ const k = u.photo || ""; if(!k || seen.has(k)) continue; seen.add(k); out.push(u); }
  out.sort((a,b)=>String(a.ts || a.id || a.d || "").localeCompare(String(b.ts || b.id || b.d || "")));
  return out;
}
function chapelMonthly(){
  const srv = Sync.coll("givingUpdates").filter(u=>u.pid==="blessed-sacrament" && u.monthly && u.t);
  let best = null;
  for(const u of srv){ if(!best || String(u.id || "") >= String(best.id || "")) best = u; }
  const loc = state.giving.monthly;
  if(loc && loc.t && (!best || String(loc.id || "") >= String(best.id || ""))) best = loc;
  return best;
}
function chapelHTML(){
  const m = chapelMonthly(), photos = chapelPhotos(), ED = canEdit();
  let h = `<h4 style="margin:10px 0 2px">${t("chapelMsgT")}</h4>`;
  if(m) h += `<div class="notice" style="border-color:var(--gold)">📬 <b>${esc(m.d || "")}</b><br>${esc(m.t)}${ED && m.id ? ` <button class="btn btnGhost" data-action="chapel-msg-del" data-id="${esc(m.id)}">✕</button>` : ""}</div>`;
  else h += `<p class="small">${t("chapelMsgEmpty")}</p>`;
  if(ED) h += `<textarea id="chapel-msg-inp" placeholder="${esc(t("chapelMsgPh"))}" style="margin-top:6px"></textarea>
    <div class="btnRow"><button class="btn btnGhost" data-action="chapel-msg-save">${t("publish")}</button></div>`;
  h += `<h4 style="margin:10px 0 2px">${t("chapelGalleryT")}</h4>`;
  h += photos.length ? `<div class="galGrid">` + photos.map(p=>`<div class="galItem"><a href="${esc(p.photo)}" target="_blank" rel="noopener"><img src="${esc(p.photo)}" alt="${esc(p.t || "")}" loading="lazy"></a><div class="small">• ${esc(p.d || "")} — ${esc(p.t || "")}</div>${ED ? `<button class="btn btnGhost" data-action="chapel-photo-del" data-id="${esc(p.id || "")}" data-url="${esc(p.photo || "")}">✕</button>` : ""}</div>`).join("") + `</div>`
    : `<p class="small">${t("chapelGalleryEmpty")}</p>`;
  if(ED) h += `<div class="btnRow"><input id="chapel-photo-file" type="file" accept="image/*" style="flex:1"><input id="chapel-photo-cap" placeholder="${esc(t("chapelCapPh"))}" style="flex:2"></div>
    <div class="btnRow"><button class="btn btnGhost" data-action="chapel-photo-add">${t("chapelPhotoBtn")}</button></div>`;
  if(state._chapelMsg) h += `<div class="notice">${esc(state._chapelMsg)}</div>`;
  h += `<h4 style="margin:10px 0 2px">${t("chapelPrayT")}</h4>
    <div class="verseBox">“${esc((prayerText("oracion-capilla")||"").slice(0,220))}…”</div>
    <div class="btnRow"><button class="btn btnGhost" data-action="chapel-prayer-open">${t("open")}</button>
      <button class="btn btnNavy" data-action="pray-aloud" data-id="oracion-capilla">${t("voiceBtn")}</button>
      <button class="btn btnNavy bigBtn" data-action="pray-aloud" data-id="avemaria">${t("aveBtn")}</button></div>`;
  return h;
}
function givingHTML(){
  const p = parish();
  const myGifts = [...state.giving.gifts].reverse();
  const donor = esc(state.giving.name || state.userName || "");
  let h = `<section class="card" id="sec-donativos"><h3>${t("givTitle")}</h3><p class="sub">${t("givSub")}</p>
    <div class="notice" style="border-color:var(--gold)"><b>${t("givOnlineT")}</b><br><span class="small">${t("givOnlineSub")}</span>
      <div class="small" style="margin-top:6px">• ${t("givStep1")}<br>• ${t("givStep2")}<br>• ${t("givStep3")}</div>
      <div class="btnRow"><button class="btn btnGold" data-action="ext" data-url="${OSV_FUNDS_URL}">${t("givOnlineBtn")}</button></div>
      <div class="small">💰 ${t("givTax")}</div></div>
    <div class="eventRow"><div style="flex:1"><b>${t("givAltT")}</b><div class="small">${t("givAltBody")}</div></div></div>
    <label>${t("donorL")}</label><input id="giveName" value="${donor}" placeholder="${esc(t("donorL"))}">
    <h4 style="margin:12px 0 2px">${t("givProjects")}</h4><p class="sub">${t("givProjectsSub")}</p>`;
  h += GIVING_PROJECTS.map(pr=>{
    const goal = gGoal(pr), raised = gRaised(pr), rest = Math.max(0, goal - raised);
    const pct = goal > 0 ? Math.min(100, Math.round(raised / goal * 100)) : 0;
    const ups = gUpdates(pr);
    const editing = state.goalOpen === pr.id;
    return `<div class="eventRow"><div style="flex:1"><b>${esc(gprojName(pr.id))}</b><div class="small">${esc(gprojDesc(pr))}</div>
      <div class="progress"><div style="width:${pct}%"></div></div>
      <div class="small"><b>${t("raisedL")} ${fmt$(raised)}</b> / ${t("goalL")} ${fmt$(goal)} · ${pct}%${rest > 0 ? ` · ${t("toGoL")} ${fmt$(rest)}` : ` · <span class="tag gold">${t("reachedL")}</span>`}</div>
      <div class="btnRow">${[10,25,50,100].map(a=>`<button class="btn ${state.givingAmt===a?"btnNavy":"btnGhost"}" data-action="giving-amount" data-amt="${a}">$${a}</button>`).join("")}
        <input id="give-amt-${pr.id}" type="number" min="1" style="width:110px" placeholder="${esc(t("customAmtL"))}" value="${state.givingAmt}"></div>
      <div class="btnRow"><button class="btn btnGold" data-action="give-donate" data-id="${pr.id}">${t("giveProjBtn")} · ${fmt$(state.givingAmt)}</button>
        ${canEdit()?`<button class="btn btnGhost" data-action="goal-edit" data-id="${pr.id}">${t("editGoalL")}</button>`:""}</div>
      <div class="small">🔒 ${t("givSecureNote")}</div>
      ${editing ? `<div class="btnRow"><input id="goal-inp-${pr.id}" type="number" min="1" style="width:140px" value="${goal}">
        <button class="btn btnNavy" data-action="goal-save" data-id="${pr.id}">✓</button>
        <button class="btn btnGhost" data-action="goal-edit" data-id="${pr.id}">${t("cancelBtn")}</button></div>` : ""}
      ${pr.id === "blessed-sacrament" ? chapelHTML() : ""}
      <h4 style="margin:10px 0 2px">📈 ${t("updTitle")}</h4>
      ${ups.length ? ups.map(u=>`<div class="small">• <b>${esc(u.d || "")}</b> — ${esc(u.t)}</div>`).join("") : `<p class="small">${t("noUpd")}</p>`}
      ${canEdit()?`<textarea id="upd-${pr.id}" placeholder="${esc(t("updPh"))}" style="margin-top:6px"></textarea>
      <div class="btnRow"><button class="btn btnGhost" data-action="upd-add" data-id="${pr.id}">${t("publish")}</button></div>`:""}
    </div></div>`;
  }).join("");
  h += `<h4 style="margin:12px 0 2px">💛 ${t("myGiftsL")}</h4>`;
  h += myGifts.length ? myGifts.map(g=>{
    if(g.status === "received") return `<div class="notice" style="border-color:var(--gold)">💛 <b>${t("thankTitle")}</b><br>${esc(thankText(g))}
      <div class="btnRow"><button class="btn btnGhost" data-action="give-del" data-id="${g.id}">${t("delete")}</button></div></div>`;
    return `<div class="eventRow"><div style="flex:1"><span class="tag gold">⏳ ${t("pendingL")}</span> <b>${fmt$(g.amt)}</b> · ${esc(gprojName(g.pid))}<div class="small">${esc(g.name)} · ${esc(giftDate(g))} · Folio ${esc(g.folio)}</div>
      <p class="small">${t("pendingMsg")}</p>
      <div class="btnRow"><button class="btn btnNavy" data-action="give-credit" data-id="${g.id}">${t("creditBtn")}</button>
      <button class="btn btnGhost" data-action="give-del" data-id="${g.id}">${t("delete")}</button></div></div></div>`;
  }).join("") : `<p class="small">${t("noGifts")}</p>`;
  h += `<div class="kv"><span>${t("parishL")}</span><b>${esc(p.name)}</b></div>
    <div class="kv"><span>${t("addressL")}</span><span>${esc(p.address)}</span></div>
    <div class="kv"><span>${t("pastorL")}</span><span>${esc(p.priest)}</span></div></section>`;
  return h;
}
const TURNOS = ["f1","f2","f3","f4","f5","pv","otro"];
// Fila de solicitud de acceso en Equipo pastoral: aprobar (solo oficina) o descartar.
// Al aprobar se crea la cuenta + código y se ofrecen los botones Correo/SMS/Copiar.
function accessRowHTML(m){
  if(!m || m.kind !== "access") return "";
  const c = state._codes["req:" + m.id];
  if(c) return `<div class="notice">🔑 <b>${esc(c.code)}</b> · ${esc(c.name)}<div class="btnRow"><button class="btn btnGhost" data-action="acc-mail" data-id="req:${esc(m.id)}">✉️</button><button class="btn btnGhost" data-action="acc-sms" data-id="req:${esc(m.id)}">SMS</button><button class="btn btnGhost" data-action="acc-copy" data-id="req:${esc(m.id)}">⧉</button><button class="btn btnGhost" data-action="access-discard" data-id="${esc(m.id)}">${t("discardBtn")}</button></div></div>`;
  return `<div class="btnRow">${isFullAdmin() ? `<button class="btn btnNavy" data-action="access-approve" data-id="${esc(m.id)}">✅ ${esc(t("accessApprove"))}</button>` : `<span class="small">${esc(t("accessNeedsAdmin"))}</span>`}<button class="btn btnGhost" data-action="access-discard" data-id="${esc(m.id)}">${t("discardBtn")}</button></div>`;
}
function pastoralHTML(){
  const ED = canEdit();
  const F = state._pastoralForm;
  const team = pastoralAll();
  const refl = guideLoc("reflex");
  const adv = guideLoc("adv");
  const advFam = guideLoc("fam");
  return `<section class="card" id="sec-pastoral"><h3>${t("pastT")}</h3><p class="sub">${t("pastSub")}</p>
    ${state._pastoralSent?`<div class="notice">${esc(state._pastoralSent)}</div>`:""}
    <h4 style="margin:10px 0 2px">🕯️ ${esc(t("adorSignupT"))}</h4>
    <div class="notice" style="border-color:var(--gold)">⛪ ${esc(t("adorBuildMsg"))}</div>
    ${F==="adoracion"
      ? `<label>${t("yourName")}</label><input id="paName" value="${esc(state.userName||"")}" placeholder="${esc(t("namePh"))}">
        <label>${t("phoneL")}</label><input id="paPhone" inputmode="tel" placeholder="(505) …">
        <label>${t("adorDayL")}</label><input id="paDay" placeholder="${esc(t("adorDayPh"))}">
        <label>${t("adorHoursL")}</label><select id="paHours">${[1,2,3,4].map(h=>`<option value="${h}">${h} ${h===1?esc(t("hourOne")):esc(t("hourMany"))}</option>`).join("")}</select>
                <p class="small">👁️ ${t("sharedNote")}</p>
<div class="btnRow"><button class="btn btnGold" data-action="pastoral-adorar">${t("sendMsg")}</button>
        <button class="btn btnGhost" data-action="pastoral-form" data-f="adoracion">${t("cancelBtn")}</button></div>`
      : `<div class="btnRow"><button class="btn btnGold" data-action="pastoral-form" data-f="adoracion">🕯️ ${esc(t("adorBtn"))}</button></div>`}
    <h4 style="margin:12px 0 2px">🏥 ${esc(t("sickVisitT"))}</h4><p class="small">${esc(t("sickVisitSub"))}</p>
    ${F==="visita"
      ? `<label>${t("sickNameL")}</label><input id="pvSick" placeholder="${esc(t("namePh"))}">
        <label>${t("phoneL")}</label><input id="pvPhone" value="${esc(state.userName||"")}" inputmode="tel" placeholder="(505) …">
        <label>${t("sickPlaceL")}</label><input id="pvAddr" placeholder="…">
        <label>${t("sickNeedsL")}</label>
        <div class="chipRow"><label class="fchip" style="font-weight:400;cursor:pointer"><input type="checkbox" id="pvConf" style="width:auto"> ${esc(t("sickConfL"))}</label>
        <label class="fchip" style="font-weight:400;cursor:pointer"><input type="checkbox" id="pvCom" style="width:auto"> ${esc(t("sickComL"))}</label>
        <label class="fchip" style="font-weight:400;cursor:pointer"><input type="checkbox" id="pvUnc" style="width:auto"> ${esc(t("visitUnc"))}</label></div>
        <label>${t("messageL")}</label><textarea id="pvNotes" placeholder="…"></textarea>
                <p class="small">👁️ ${t("sharedNote")}</p>
<div class="btnRow"><button class="btn btnGold bigBtn" data-action="pastoral-visita">${t("visitBtn")}</button>
        <button class="btn btnGhost" data-action="pastoral-form" data-f="visita">${t("cancelBtn")}</button></div>`
      : `<div class="btnRow"><button class="btn btnGold bigBtn" data-action="pastoral-form" data-f="visita">🏠 ${t("visitBtn")}</button></div>`}
    <h4 style="margin:12px 0 2px">${t("privT")}</h4><p class="small">👁️ ${t("privSub")}</p>
    <label>${t("pvNamesL")}</label><textarea id="ppNames" placeholder="…"></textarea>
    <label>${t("pvKindL")}</label><select id="ppKind"><option value="enfermos">${t("pvSick")}</option><option value="difuntos">${t("pvDep")}</option></select>
    <label><input type="checkbox" id="ppPub" style="width:auto"> ${esc(t("pubPetition"))}</label>
        <p class="small">👁️ ${t("sharedNote")}</p>
<div class="btnRow"><button class="btn btnNavy" data-action="pastoral-privada">${t("sendMsg")}</button></div>
    <h4 style="margin:12px 0 2px">${t("rinconT")}</h4><p class="small">${t("rinconSub")}</p>
    <p style="font-size:14.5px;line-height:1.6;white-space:pre-line">${esc(refl)}</p>
    <details class="ordDet"><summary>🕯️ ${esc(t("advT"))}</summary>
      <div class="ordSec"><p class="prayerText" style="font-size:15px;white-space:pre-line">${esc(adv)}</p></div></details>
    <details class="ordDet"><summary>👨‍👩‍👧 ${esc(t("advPrepFam"))}</summary>
      <div class="ordSec"><p class="prayerText" style="font-size:15px;white-space:pre-line">${esc(advFam)}</p></div></details>
    <div class="btnRow"><button class="btn btnNavy bigBtn" data-action="pray-aloud" data-id="avemaria">${t("aveBtn")}</button>
      <button class="btn btnNavy bigBtn" data-action="pray-aloud" data-id="padrenuestro">${t("patBtn")}</button></div>
    ${ED?`<h4 style="margin:12px 0 2px">🤲 ${t("teamT")} (${team.length})</h4>
      ${team.length?team.map(m=>`<div class="eventRow"><div style="flex:1">${m.pub==="intent"?`<span class="tag gold">${esc(t("reviewBadge"))}</span> `:""}<b>${esc(m.title||"—")}</b> <span class="tag">${esc(m.channel||"")}</span>
        <div class="small">${esc(m.from||"")} · ${esc(m.time||"")}</div>
        <div class="small" style="white-space:pre-line">${esc(m.body||"")}</div>
        ${m.pub==="intent"?`<div class="btnRow"><button class="btn btnNavy" data-action="intent-publish" data-id="${esc(m.id)}">${t("publish")}</button><button class="btn btnGhost" data-action="intent-discard" data-id="${esc(m.id)}">${t("discardBtn")}</button><button class="btn btnGhost" data-action="intent-mail" data-id="${esc(m.id)}">✉️ ${esc(t("accessMailBtn"))}</button></div>`:""}
        ${m.priv==="visita"?`<div class="btnRow"><button class="btn btnGhost" data-action="intent-mail" data-id="${esc(m.id)}">✉️ ${esc(t("accessMailBtn"))}</button></div>`:""}
        ${accessRowHTML(m)}</div>
        <button class="btn btnGhost" data-action="pastoral-del" data-id="${esc(m.id)}">${t("delete")}</button></div>`).join(""):`<p class="small">${t("teamEmpty")}</p>`}`:""}
  </section>`;
}
function renderCommunity(){
  const ED = canEdit();
  const cantos = ALL_CANTOS();
  const ENc = getLang() === "en";
  const cantosLbl = getLang()==="en" ? `🎵 Songs (${cantos.length}) · click to view` : `🎵 Cantos (${cantos.length}) · clic para ver`;
  const massOpts = Object.keys(state.ministry);
  if(!massOpts.includes(state.ministryMass)) state.ministryMass = massOpts[0];
  const mm = { ...(state.ministry[state.ministryMass] || {}), ...((Sync.online && Sync.ministrySrv[state.ministryMass]) || {}) };
  if(!MINISTRY_SCHED[state.ministryWeekend]) state.ministryWeekend = schedCurrentWeekend();
  const acc = myAccount();
  $("#view-community").innerHTML = `
    <h2 class="serif" style="margin:4px 0">${t("communityTitle")}</h2>
    <p class="small" style="margin:2px 0 6px">${t("communitySub")}</p>
    <div class="subnav">${[["sec-grupos","👥"],["sec-ministerios","🙌"],["sec-medios","🎶"],["sec-eventos","📅"],["sec-vocaciones-com","🌱"],["sec-perfil","👤"]].map(([id,l])=>`<button data-action="jump" data-to="${id}">${l}</button>`).join("")}</div>

    <section class="card" id="sec-grupos"><h3>${t("groupsTitle")}</h3><p class="sub">${t("groupsSub")}</p>
      <div class="chipRow"><button class="fchip ${state.groupCat==="Todas"?"active":""}" data-action="group-cat" data-c="Todas">${t("allCats")}</button>
        ${["liturgia","caridad","formacion","devocion","jovenes","familia","comunidad"].map(c=>`<button class="fchip ${state.groupCat===c?"active":""}" data-action="group-cat" data-c="${c}">${esc(gcatLabel(c))}</button>`).join("")}</div>
      ${GROUPS.filter(g=>state.groupCat==="Todas"||g.cat===state.groupCat).map(g=>{ const j = state.joinedGroups.includes(g.id);
        const regs = dirAll().filter(m=>(m.groups||[]).includes(g.id));
        const open = state.groupOpen===g.id;
        return `<div class="eventRow"><div style="flex:1"><b>${esc(gname(g.id))}</b>
        <div><span class="tag">${esc(gcatLabel(g.cat||"comunidad"))}</span> <span class="small">${esc(g.meets||"")} · ${esc(g.lang==="ambos"?"ES/EN":g.lang.toUpperCase())}</span></div>
        <div class="small">${esc(gdesc(g))}</div>
        ${open?`<div class="small" style="margin-top:4px">👥 <b>${esc(t("membersOf"))} (${regs.length}):</b> ${regs.length?regs.map(m=>esc(m.contact||m.family)).join(" · "):"—"}</div>`:""}
        <div class="btnRow"><button class="btn btnGhost" data-action="group-members" data-id="${g.id}">${open?"▲":`▼ ${esc(t("membersOf"))}`}</button>
        ${(g.open||j)?`<button class="btn ${j?"btnGhost":"btnNavy"}" data-action="group-join" data-id="${g.id}">${j?t("leave"):t("join")}</button>`:`<span class="small">${t("askOffice")}</span>`}
        ${g.id==="g16"?`<button class="btn btnGold" data-action="pastoral-focus" data-f="adoracion">🕯️ ${esc(t("adorBtn"))}</button>`:""}${g.id==="g10"?`<button class="btn btnGold" data-action="pastoral-focus" data-f="visita">🏠 ${esc(t("visitBtn"))}</button>`:""}${g.id==="g20"?`<button class="btn btnGhost" data-action="pastoral-focus" data-f="">${esc(t("rinconBtn"))} →</button>`:""}</div></div></div>`;}).join("")}
      ${ED?`<h4 style="margin:10px 0 2px">${t("pubGroupAct")}</h4>
      <label>${t("groupL")}</label><select id="geGroup">${GROUPS.filter(g=>state.joinedGroups.includes(g.id)).map(g=>`<option value="${g.id}">${esc(g.name)}</option>`).join("") || `<option value="">${t("joinFirst")}</option>`}</select>
      <label>${t("titleL")}</label><input id="geTitle" placeholder="${esc(t("geTitlePh"))}">
      <div class="grid2"><div><label>${t("dayL")}</label><select id="geDay">${["sun","mon","tue","wed","thu","fri","sat"].map(k=>`<option value="${k}">${dayName(k)}</option>`).join("")}</select></div>
      <div><label>${t("timeL")}</label><input id="geTime" placeholder="${esc(t("timePh"))}"></div></div>
      <label>${t("placeL")}</label><input id="gePlace" placeholder="${esc(t("placePh"))}">
      <div class="btnRow"><button class="btn btnNavy" data-action="group-event-add">${t("publish")}</button></div>`:`<p class="small">${t("readOnlyNote")}</p>`}
    </section>

    <section class="card" id="sec-ministerios"><h3>${t("minTitle")}</h3><p class="sub">${t("minSub")}</p>
      <div class="subnav">${massOpts.map(m=>`<button class="${state.ministryMass===m?"active":""}" data-action="ministry-mass" data-m="${esc(m)}">${esc(m)}</button>`).join("")}</div>
      <table class="minTable">${MINISTRY_ROLES.map(r=>`<tr><td>${esc(roleLoc(r))}</td><td>${ED?`<input data-minrole="${esc(r)}" value="${esc(mm[r]||"")}" placeholder="${esc(t("unassigned"))}">`:`<span>${esc(minVal(mm[r])||"—")}</span>`}</td></tr>`).join("")}</table>
      ${ED?`<div class="btnRow"><button class="btn btnGold" data-action="ministry-save">${t("saveProgram")}</button></div>
      <p class="small">${t("savedLocal")}</p>`:lockNote()}
    </section>
    <section class="card" id="sec-programa"><h3>${t("schedProgT")}</h3><p class="sub">${t("schedProgSub")}</p>
      <label>${t("schedWeekendL")}</label>
      <select id="minWeekend">${MINISTRY_SCHED_WEEKENDS.map(w=>`<option value="${w}" ${state.ministryWeekend===w?"selected":""}>${esc(schedWeekendLabel(w))}</option>`).join("")}</select>
      <div style="margin-top:8px">${schedWeekendHTML(state.ministryWeekend)}</div>
    </section>

    <section class="card" id="sec-medios"><h3>${t("mediaTitle")}</h3><p class="sub">${t("mediaSub")}</p>
      <h4 style="margin:8px 0 2px">${t("streamT")}</h4>
      ${streamEff().yt?`<p class="small">${esc(streamEff().label||t("streamSub"))}</p>
        <div style="position:relative;padding-top:56.25%;margin-top:4px"><iframe style="position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:12px" src="https://www.youtube.com/embed/${esc(streamEff().yt)}" allowfullscreen loading="lazy"></iframe></div>
        ${delOk(ED)?`<div class="btnRow"><button class="btn btnGhost" data-action="stream-clear">${t("remove")}</button></div>`:""}`
      :`<p class="small">${t("noStream")}</p>
        <div class="btnRow"><button class="btn btnGhost" data-action="ext" data-url="${PARISH_YT}">${t("streamChan")} ↗</button></div>
        <p class="small">📻 ${t("radioNote")}</p>
        ${ED?`<label>${t("streamT")}</label><input id="streamUrl" placeholder="${esc(t("streamPh"))}">
        <div class="btnRow"><button class="btn btnNavy" data-action="stream-save">${t("streamSave")}</button></div>`:""}`}
      <div class="btnRow"><button class="btn btnGhost" data-action="ext" data-url="https://www.youtube.com/@Vatican">${esc(t("vaticanYTL"))} ↗</button></div>
      <details class="ordDet"><summary>${esc(cantosLbl)}</summary>
      ${cantos.map(c=>`<div class="eventRow"><div style="flex:1"><b>${esc(c.title)}</b><div class="small">${esc(c.origin||"")}</div>
        <div class="small" style="font-style:italic">“${esc(c.lyrics)}”</div>
        <div class="btnRow">${c.notes?`<button class="btn btnGhost" data-action="canto-play" data-id="${c.id}">${t("melody")}</button>`:""}
        <button class="btn btnGhost" data-action="canto-sing" data-id="${c.id}">${t("voiceBtn")}</button>
        <button class="btn btnGhost" data-action="stop-voice">${t("stop")}</button>
        ${delOk(ED&&c.mine)?`<button class="btn btnGhost" data-action="canto-del" data-id="${c.id}">${t("delete")}</button>`:""}</div></div></div>`).join("")}
      </details>
      ${ED?`<h4 style="margin:10px 0 2px">${t("addCanto")}</h4>
      <label>${t("npTitle")}</label><input id="ctTitle" placeholder="${esc(t("npTitlePh"))}">
      <label>${t("cantoLyricsL")}</label><textarea id="ctLyrics" placeholder="${esc(t("muroPh"))}"></textarea>
      <div class="btnRow"><button class="btn btnNavy" data-action="canto-add">${t("publish")}</button></div>`:`<p class="small">${t("readOnlyNote")}</p>`}
      <h4 style="margin:10px 0 2px">${t("videosT")}</h4>
      <p class="small">${t("videosSub")}</p>
      <div id="videoList">${mix(Sync.coll("videos"), state.videosExtra, []).length? mix(Sync.coll("videos"), state.videosExtra, []).map(v=>`<div style="margin-top:8px"><b>${esc(v.title)}</b>
        <div style="position:relative;padding-top:56.25%;margin-top:4px"><iframe style="position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:12px" src="https://www.youtube.com/embed/${v.yt}" allowfullscreen loading="lazy"></iframe></div>
        ${delOk(ED)?`<div class="btnRow"><button class="btn btnGhost" data-action="video-del" data-id="${v.id}">${t("remove")}</button></div>`:""}</div>`).join("")
        : `<p class="small">${t("noVideos")}</p>`}</div>
      ${ED?`<label>${t("npTitle")}</label><input id="vdTitle" placeholder="${esc(t("vdTitlePh"))}">
      <label>${t("vdUrlPh")}</label><input id="vdUrl" placeholder="https://youtube.com/watch?v=…">
      <div class="btnRow"><button class="btn btnNavy" data-action="video-add">${t("addVideo")}</button></div>`:`<p class="small">${t("readOnlyNote")}</p>`}
    </section>

    ${(()=>{ const today = toISO(new Date());
      const dated = [...DATED_SEEDS, ...state.customEvents.filter(e=>e.date), ...state.datedEvents]
        .filter(e=>!state.datedHidden.includes(e.id) && e.date && e.date>=today)
        .sort((a,b)=>(a.date||"")<(b.date||"")?-1:1).slice(0,6);
      const evLbl = (e) => { try{ const d=new Date(e.date+"T12:00:00"); return d.toLocaleDateString(localeOf(),{weekday:"short",day:"numeric",month:"short"}) + (e.time?` · ${e.time}`:""); }catch(_){ return e.date||""; } };
      return `<section class="card" id="sec-eventos"><h3>📅 ${esc(ENc?"Upcoming Events":"Próximos Eventos")}</h3>`
      + (dated.length ? dated.map(x=>{ const d=new Date(x.date+"T12:00:00"); const dw=isNaN(d)?"":dayName(["sun","mon","tue","wed","thu","fri","sat"][d.getDay()]).slice(0,3).toUpperCase();
        return `<div class="eventRow"><div class="dateBox"><div class="dw">${esc(dw)}</div><div class="dn">${isNaN(d)?"✦":d.getDate()}</div></div>`
        + `<div style="flex:1"><b>${esc(x.title)}</b><div class="small">${esc(evLbl(x))}${x.location?` · ${esc(x.location)}`:""}</div></div></div>`; }).join("")
        : `<p class="small">${esc(ENc?"See this month's confirmed dates in the Parish Bulletin.":"Ver las fechas confirmadas del mes en el Boletín Parroquial.")}</p>`)
      + `<div class="btnRow"><button class="btn btnNavy" data-action="more-focus" data-focus="sec-boletines">${esc(t("monthBulBtn"))}</button>`
      + `<button class="btn btnGhost" data-action="tab" data-tab="calendar">${esc(ENc?"Full Calendar":"Calendario Completo")}</button></div></section>`; })()}

    <section class="card" id="sec-vocaciones-com" style="border-color:var(--gold)"><h3>🌱 ${t("tab_vocacion")}</h3>
      <p class="sub">${esc(t("vocFeatB"))}</p>
      <div class="btnRow"><button class="btn btnNavy" data-action="tab" data-tab="vocacion">${t("tab_vocacion")} →</button>
      <button class="btn btnGold" data-action="ext" data-url="https://manyanet-us.org">🌐 Manyanet USA ↗</button></div>
    </section>

    <section class="card" id="sec-perfil"><h3>👤 ${t("myAccT")}</h3>
      ${state.userName?`<div class="kv"><span>${t("myAccT")}</span><b>${esc(state.userName)}</b></div>
        ${myRole()?`<div class="kv"><span>${t("accRoleIs")}</span><b>${esc(roleLabel(myRole()))}</b></div>`:""}
        ${state._chpwMsg?`<div class="notice">${esc(state._chpwMsg)}</div>`:""}
        ${acc&&acc.pass?`<h4 style="margin:10px 0 2px">${t("chPwT")}</h4>
        <label>${t("pwCurL")}</label><input id="chPwCur" type="password" autocomplete="current-password">
        <label>${t("pwNewL")}</label><input id="chPwNew" type="password" autocomplete="new-password">
        <div class="btnRow"><button class="btn btnNavy" data-action="chpw-save">${t("pwChangeBtn")}</button></div>`:""}
        <div class="btnRow"><button class="btn btnGhost" data-action="acc-logout">${t("accLogoutBtn")}</button></div>`
      :`<label>${t("yourName")}</label><input id="regName" placeholder="${esc(t("namePh"))}">
        <div class="btnRow"><button class="btn btnGold" data-action="register">${t("register")}</button></div>`}
    </section>`;
  const dq = $("#dirQ");
  dq?.addEventListener("input", e=>{ state.dirQ = e.target.value; const pos=e.target.selectionStart; renderCommunity(); const n=$("#dirQ"); n?.focus(); n?.setSelectionRange(pos,pos); });
  $("#dirGroupSel")?.addEventListener("change", e=>{ state.dirGroup = e.target.value; renderCommunity(); });
  $("#minWeekend")?.addEventListener("change", e=>{ state.ministryWeekend = e.target.value; renderCommunity(); });
}

function appPublicUrl(){
  try{
    const h = String(window.location.hostname || "");
    if(/\.github\.io$/.test(h)) return window.location.origin + String(window.location.pathname || "").replace(/[^/]*$/, "");
    if(/(^|\.)perchance\.org$/.test(h) && window.generatorName) return "https://perchance.org/" + window.generatorName;
  }catch{}
  return "https://perchance.org/" + (window.generatorName || "");
}
function inviteMsgText(u, code){
  const link = appPublicUrl() + "#i=" + encodeURIComponent(code) + "&n=" + encodeURIComponent(u.name || "");
  return t("invMsgTpl").replace("{name}", u.name).replace("{parish}", parish().name).replace("{link}", link).replace("{code}", code);
}
// ---------- visitas diarias (panel del administrador) ----------
function visitasHTML(){
  const EN = getLang() === "en";
  try { Visitas.load(); } catch(e){}
  const D = Visitas.panelData();
  const today = toISO(new Date());
  const fmtS = (iso) => { try { return new Date(iso + "T12:00:00").toLocaleDateString(localeOf(), { day: "numeric", month: "short" }); } catch(e){ return iso; } };
  const last30 = D.days.filter(d => d >= (() => { const x = new Date(); x.setDate(x.getDate() - 29); return toISO(x); })());
  const tot30 = last30.reduce((s, d) => s + (D.perDay[d] || 0), 0);
  const avg = last30.length ? (tot30 / last30.length) : 0;
  const bars = D.last14.map(d => {
    const n = D.perDay[d] || 0, w = Math.round(100 * n / D.max14);
    const isT = d === today;
    return `<div style="display:flex;align-items:center;gap:8px;margin:3px 0"><span class="small" style="min-width:52px${isT?";font-weight:700":""}">${esc(fmtS(d))}${isT ? " ·" : ""}</span>`
      + `<span style="flex:1;background:var(--sand);border:1px solid var(--line);border-radius:99px;overflow:hidden"><span style="display:block;height:12px;width:${w}%;background:var(--gold)"></span></span>`
      + `<b style="min-width:28px;text-align:right">${n}</b></div>`;
  }).join("");
  return `<section class="card" id="sec-visitas"><h3>📊 ${esc(EN ? "App opens" : "Visitas de la app")}</h3>
    <p class="sub">${esc(EN ? "Devices that opened the app each day." : "Dispositivos que abren la app cada día.")}</p>
    ${!D.cloudOn ? `<div class="notice">${esc(EN ? "Cloud off: showing only this device." : "Sin nube: solo se cuenta este dispositivo.")}</div>` : ""}
    <div class="grid2">
      <div class="kv"><span>${esc(EN ? "Today" : "Hoy")}</span><b>📱 ${D.perDay[today] || 0}</b></div>
      <div class="kv"><span>${esc(EN ? "This device today" : "Este dispositivo hoy")}</span><b>${D.local.today}</b></div>
      <div class="kv"><span>${esc(EN ? "Last 30 days" : "Últimos 30 días")}</span><b>${tot30}</b></div>
      <div class="kv"><span>${esc(EN ? "Daily average" : "Promedio diario")}</span><b>${avg.toFixed(1)}</b></div>
    </div>
    ${D.best ? `<p class="small">🏆 ${esc(EN ? "Record" : "Récord")}: <b>${D.best.n}</b> ${esc(EN ? "on" : "el")} ${esc(fmtS(D.best.d))}</p>` : ""}
    ${D.cloudReady && !D.cloudError ? (bars || `<p class="small">—</p>`) : `<p class="small">⏳ ${esc(EN ? "Loading…" : "Cargando…")}</p>`}
    ${D.cloudError && !D.days.length ? `<p class="small">⚠️ ${esc(EN ? "Run the visitas_app block in the Supabase SQL Editor." : "Ejecuta el bloque visitas_app en el SQL Editor de Supabase.")}</p>` : ""}
    <div class="btnRow"><button class="btn btnGhost" data-action="visitas-refresh">🔄 ${esc(EN ? "Refresh" : "Actualizar")}</button></div>
  </section>`;
}
function accountMgrHTML(){
  if(!isFullAdmin()) return `<p class="small">${t("readOnlyNote")}</p>`;
  const me = (state.userName || "").toLowerCase();
  const users = [...Sync.coll("users")].sort((a,b)=>((a.pass?1:0)-(b.pass?1:0)) || String(a.name||"").localeCompare(String(b.name||"")));
  let h = `<h4 style="margin:12px 0 2px">${t("accMgrT")}</h4><p class="small">${t("accMgrSub")}</p>`;
  if(Sync.online ? Sync.isAdmin : state.admin) h += `<p class="small">🔐 ${t("accAdminNote")}</p>`;
  if(state._accMsg) h += `<div class="notice">${esc(state._accMsg)}</div>`;
  h += `<label>${t("accNameL")}</label><input id="accName" placeholder="${esc(t("accNamePh"))}" autocomplete="off">
    <label>${t("accContactL")}</label><input id="accContact" placeholder="${esc(t("accContactPh"))}" autocomplete="off">
    <label>${t("accRoleL")}</label><select id="accRole"><option value="member">${esc(t("roleMember"))}</option><option value="editor">${esc(t("roleEditor"))}</option><option value="admin">${esc(t("roleAdminR"))}</option></select>
    <div class="btnRow"><button class="btn btnNavy" data-action="acc-create">${t("accCreateBtn")}</button></div>`;
  h += users.length ? users.map(u=>{
    const isMe = String(u.name||"").toLowerCase() === me;
    const code = (state._codes[u.id]||{}).code || "";
    return `<div class="eventRow"><div style="flex:1"><b>${esc(u.name)}</b> <span class="tag ${u.pass?"green":"gold"}">${u.pass?esc(t("accActive")):esc(t("accPending"))}</span>
      <div class="small">${esc(u.contact||"")}</div>
      ${isMe?`<div class="small">${esc(roleLabel(u.role))}</div>`
      :`<div class="chipRow">${["member","editor","admin"].map(r=>`<button class="fchip ${u.role===r?"active":""}" data-action="acc-role" data-id="${esc(u.id)}" data-r="${r}">${esc(roleLabel(r))}</button>`).join("")}</div>`}
      ${(!u.pass && code)?`<div class="notice">🔑 <b style="letter-spacing:.06em">${esc(code)}</b>
        <div class="btnRow"><button class="btn btnGhost" data-action="acc-mail" data-id="${esc(u.id)}">${t("accMailBtn")}</button>
        <button class="btn btnGhost" data-action="acc-sms" data-id="${esc(u.id)}">${t("accSmsBtn")}</button>
        <button class="btn btnGhost" data-action="acc-copy" data-id="${esc(u.id)}">${t("accCopyBtn")}</button></div></div>`:""}
      ${isMe?"":`<div class="btnRow">${u.pass?"":`<button class="btn btnGhost" data-action="acc-reset" data-id="${esc(u.id)}">${t("accReset")}</button>`}
      <button class="btn btnGhost" data-action="acc-revoke" data-id="${esc(u.id)}">${t("accRevoke")}</button></div>`}
    </div></div>`; }).join("") : `<p class="small">${t("accEmpty")}</p>`;
  return h;
}
// Sedes fijas de la parroquia: aunque exista un ajuste guardado antiguo
// (Contenidos → Parroquia), San Pedro siempre aparece con sus horarios.
const SAN_PEDRO_SEDE = { id:"san-pedro", name:"Capilla de San Pedro", city:"Santa Cruz, NM",
  address:"Misión de Santa Cruz de la Cañada", phone:"(505) 753-3345",
  web:"https://www.hcccsantacruz.org", priest:"Rev Father Hernando Cortes, SF",
  greeting:"Capilla misión de la parroquia.",
  massTimes:{ Sunday:["Ver boletín"], Saturday:["Ver boletín"], Daily:["Vie · 6:00 PM (ver boletín)"] },
  confession:"Ver boletín", adoration:"Ver boletín", accent:"#5b4a8a" };
function parishesEff(){
  const list = [...PARISHES];
  if(!list.some(p=>p && p.id==="san-pedro")) list.push(SAN_PEDRO_SEDE);
  return list;
}
function appCtx(){ return { ED: canEdit(), parishId: state.parishId, parishName: parish().name, refresh: ()=>{ try { render(); renderMore(); renderCommunity(); renderHome(); renderCalendar(); renderPray(); } catch(e){} } }; }
function renderMore(){
  const p = parish();
  const ED = canEdit();
  const bOpen = allBulletins().find(b=>b.id===state.bulletinOpen);
  const intTypes = INT_ES;
  const ints = allIntenciones().filter(i=>state.intencionFilter==="Todas"||i.type===state.intencionFilter);
  const massOpts = Object.keys(state.ministry);
  if(!massOpts.includes(state.ministryMass)) state.ministryMass = massOpts[0];
  const mm = { ...(state.ministry[state.ministryMass] || {}), ...((Sync.online && Sync.ministrySrv[state.ministryMass]) || {}) };
  $("#view-more").innerHTML = `
    <h2 class="serif" style="margin:4px 0">${t("moreTitle")}</h2>
    <div class="subnav">${[["sec-idioma","🌐"],["sec-parroquia","⛪"],["sec-letra","🔠"],["sec-info","📍"],["sec-instalar","📲"],["sec-vocacion-link","🌱"],["sec-admin","🔐"],["sec-contenido","✏️"],["sec-clero","⛪"],["sec-alertas","🔔"],["sec-intenciones","🎉"],["sec-pastoral","🤲"],["sec-boletines","📄"],["sec-documentos","📁"],["sec-noticias","🌎"],["sec-donativos","💛"]].map(([id,l])=>`<button data-action="jump" data-to="${id}">${l}</button>`).join("")}</div>

    <section class="card" id="sec-idioma"><h3>🌐 ${t("language")}</h3><p class="sub">${t("languageSub")}</p>
      <div class="chipRow">${LANGS.map(l=>`<button class="fchip ${state.lang===l.id?"active":""}" data-action="lang-set" data-l="${l.id}">${l.native}</button>`).join("")}</div>
    </section>

    <section class="card" id="sec-parroquia"><h3>⛪ ${esc(getLang()==="en"?"Parish":"Parroquia")}</h3>
      <p class="sub">${esc(getLang()==="en"?"Your parish in this app.":"Tu parroquia en esta app.")}</p>
      ${parishesEff().map(pp=>`
      <div class="optRow ${pp.id===state.parishId?"sel":""}" data-action="parish-pick" data-id="${pp.id}">
        <div class="churchMark" style="background:${pp.accent};color:#fff">✠</div>
        <div><b>${esc(pp.name)}</b><div class="small">${esc(pp.city)}${pp.priest?` · ${esc(pp.priest)}`:""}</div></div>
        ${pp.id===state.parishId?'<span style="margin-left:auto">✓</span>':""}
      </div>
      <div class="small" style="margin:2px 0 12px;line-height:1.7">📍 ${esc(pp.address||"")}${pp.city?` · ${esc(pp.city)}`:""}${pp.phone?` · <a href="tel:${esc(pp.phone.replace(/[^+\d]/g,""))}">${esc(pp.phone)}</a>`:""}
        ${pp.massTimes?`<br>⛪ <b>${esc(t("schSun"))}:</b> ${esc((pp.massTimes.Sunday||[]).join(" · ")||"—")} · <b>${esc(t("schSat"))}:</b> ${esc((pp.massTimes.Saturday||[]).join(" · ")||"—")} · <b>${esc(t("schWeek"))}:</b> ${esc((pp.massTimes.Daily||[]).join(" · ")||"—")}`:""}
        ${pp.confession?`<br>🕊️ <b>${esc(t("schConf"))}:</b> ${esc(parStr(pp.confession))}`:""}</div>`).join("")}
    </section>

    <section class="card" id="sec-letra"><h3>${t("fontT")}</h3><p class="sub">${t("fontSub")}</p>
      <div class="chipRow">${[[1,"A"],[1.15,"A+"],[1.3,"A++"]].map(([s,a])=>`<button class="fchip ${state.fontScale===s?"active":""}" data-action="font-set" data-s="${s}">${a}</button>`).join("")}</div>
    </section>

    <section class="card" id="sec-info"><h3>⛪ ${esc(getLang()==="en"?"Information & Location":"Información y Ubicación")}</h3>
      <p class="sub"><b>${esc(p.name)}</b><br>${esc(p.address||"")}${p.city?` · ${esc(p.city)}`:""}</p>
      <div class="btnRow">
        ${p.phone?`<a class="btn btnGhost" href="tel:${esc(p.phone.replace(/[^+\d]/g,""))}">☎️ ${esc(p.phone)}</a>`:""}
        <button class="btn btnNavy" data-action="ext" data-url="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(((p.address||"")+" "+(p.city||"")).trim()||p.name)}">📍 ${esc(getLang()==="en"?"How to get here":"Cómo llegar")}</button>
      </div>
      <div class="small">✉️ <a href="mailto:holycross.admoffice@gmail.com">holycross.admoffice@gmail.com</a></div>
    </section>

    <section class="card" id="sec-instalar"><h3>📲 ${esc(getLang()==="en"?"Install on your phone":"Instalar en mi celular")}</h3>
      <p class="sub">${esc(getLang()==="en"?"One tap, no app store needed.":"Un toque, sin tienda de apps.")}</p>
      <div class="small" style="line-height:1.7">🍎 iPhone: Compartir → <b>${esc(getLang()==="en"?"Add to Home Screen":"Añadir a pantalla de inicio")}</b><br>🤖 Android: menú ⋮ → <b>${esc(getLang()==="en"?"Install / Add to Home screen":"Instalar / Añadir a inicio")}</b></div>
      <div class="btnRow"><button class="btn btnNavy" data-action="pwa-install">📲 ${esc(getLang()==="en"?"Install now":"Instalar ahora")}</button></div>
    </section>

    <section class="card" id="sec-vocacion-link"><h3>🌱 ${t("tab_vocacion")}</h3>
      <p class="sub">${esc(getLang()==="en"?"Pray and reflect on God's call.":"Reza y reflexiona sobre el llamado de Dios.")}</p>
      <div class="btnRow"><button class="btn btnNavy" data-action="tab" data-tab="vocacion">${t("tab_vocacion")} →</button></div>
    </section>

    <section class="card" id="sec-admin"><h3>${t("adminT")}</h3><p class="sub">${t("adminSub")}</p>
      <p class="small">${Sync.online?esc(t("srvOn")):esc(t("srvOff"))}</p>
      ${(Sync.online?Sync.isAdmin:state.admin)?`<p><span class="tag gold">🔐 ${esc(t("adminMode"))}</span></p>`:ED?`<p><span class="tag green">✍️ ${esc(t("editorMode"))} · ${esc(state.userName)}</span></p>`:""}
      ${state._admMsg?`<div class="notice">${esc(state._admMsg)}</div>`:""}
      ${!((Sync.online?Sync.isAdmin:state.admin)||ED)?(Sync.online
        ?`<label>${t("srvPassPh")}</label><input id="admSrvPass" type="password" autocomplete="off" placeholder="••••••••">
      <div class="btnRow"><button class="btn btnNavy" data-action="admin-login">${t("adminLogin")}</button></div>`
        :`<label>PIN</label><input id="admPin" type="password" inputmode="numeric" placeholder="••••">
      <div class="btnRow"><button class="btn btnNavy" data-action="admin-login">${t("adminLogin")}</button></div>`):""}
      ${(Sync.online?Sync.isAdmin:state.admin)?`${Sync.online?"":`<label>${t("newPinL")}</label><div class="btnRow"><input id="admNewPin" type="password" inputmode="numeric" style="flex:1"><button class="btn btnGhost" data-action="pin-save">${t("changePin")}</button></div>`}
      <h4 style="margin:10px 0 2px">${t("editorsL")}</h4>
      ${editorsEff().length?editorsEff().map(n=>`<div class="eventRow"><div style="flex:1"><b>${esc(n)}</b></div><button class="btn btnGhost" data-action="editor-del" data-n="${esc(n)}">${t("delete")}</button></div>`).join(""):`<p class="small">—</p>`}
      <div class="btnRow"><input id="admEditor" placeholder="${esc(t("editorPh"))}" style="flex:1"><button class="btn btnNavy" data-action="editor-add">${t("addEditorBtn")}</button></div>
      <div class="btnRow"><button class="btn btnGhost" data-action="admin-logout">${t("adminLogout")}</button></div>`:""}
      ${ED? accountMgrHTML():""}
      ${ED? visitasHTML():""}
    </section>

    ${contentMgrHTML(appCtx())}

    <section class="card" id="sec-clero"><h3>${t("clergyTitle")}</h3><p class="sub">${t("clergySub")}</p>
      ${CLERGY.map(c=>{ const lc = cloc(c); return `<div class="eventRow"><div class="avatar">${esc(c.name.replace(/^(P\.|Diác\.|Hna\.)\s*/,"").slice(0,1))}</div>
        <div style="flex:1"><b>${esc(c.name)}</b> <span class="tag gold">${esc(clergyRoleName(c.role))}</span>
        <div class="small">${esc(lc.bio)}</div>
        <div class="small">🕰️ ${esc(lc.office)}${c.phone?` · <a href="tel:${c.phone.replace(/[^+\d]/g,"")}">${esc(c.phone)}</a>`:""}${c.email?` · <a href="mailto:${esc(c.email)}">✉️</a>`:""}</div></div></div>`; }).join("")}
    </section>

    <section class="card" id="sec-alertas"><h3>${t("upcomingT")}</h3><p class="sub">${t("upcomingSub")}</p>
      <div class="chipRow"><span class="small">${t("horizonL")}:</span>${[7,14,30].map(n=>`<button class="fchip ${state.alertHorizon===n?"active":""}" data-action="horizon-set" data-n="${n}">${n} ${t("daysL")}</button>`).join("")}</div>
      ${(()=>{ const al=collectAlerts(state.alertHorizon); return al.length? al.map(alertRow).join("") : `<p class="small">${t("noAlerts")}</p>`; })()}
      <div class="btnRow">
        <button class="btn btnGold" data-action="notify-office">${t("notifyOffice")}</button>
        ${store.get("alerts.auto",false)?`<span class="tag green">${t("alertsOn")}</span>`:`<button class="btn btnGhost" data-action="alerts-enable">${t("enableAlerts")}</button>`}
      </div>
      ${state._officeSent?`<div class="notice">${t("notifSent")}</div>`:""}
    </section>

    <section class="card" id="sec-intenciones"><h3>${t("intTitle")}</h3>
      <div class="chipRow"><button class="fchip ${state.intencionFilter==="Todas"?"active":""}" data-action="int-filter" data-t="Todas">${t("allCats")}</button>
      ${intTypes.map(ty=>`<button class="fchip ${state.intencionFilter===ty?"active":""}" data-action="int-filter" data-t="${ty}">${esc(intTypeName(ty))}</button>`).join("")}</div>
      ${state.intencionFilter==="Todas"
        ? `<h4 style="margin:8px 0 2px">🙏 ${t("vivosL")} (${ints.filter(i=>!isDif(i)).length})</h4>${ints.filter(i=>!isDif(i)).map(intRowHTML).join("") || `<p class="small">${t("noEvents")}</p>`}
           <h4 style="margin:8px 0 2px">✝ ${t("difuntosL")} (${ints.filter(isDif).length})</h4>${ints.filter(isDif).map(intRowHTML).join("") || `<p class="small">${t("noEvents")}</p>`}`
        : (ints.map(intRowHTML).join("") || `<p class="small">${t("noEvents")}</p>`)}
      ${ED?`<h4 style="margin:10px 0 2px">${t("publishInt")}</h4>
      <label>${t("typeL")}</label><select id="inType">${intTypes.map(ty=>`<option value="${ty}">${esc(intTypeName(ty))}</option>`).join("")}</select>
      <label>${t("namesL")}</label><input id="inNames" placeholder="${esc(t("namesPh"))}">
      <label>${t("dateL")}</label><input id="inDate" placeholder="${esc(t("datePh"))}">
      <label>${t("intentMassL")}</label><select id="inMassId"><option value="">${esc(t("noMassL"))}</option>${massOpts.map(m=>`<option value="${esc(m)}">${esc(m)}</option>`).join("")}</select>
      <div class="grid2"><div><label>${t("massL")}</label><input id="inMass" placeholder="${esc(t("massPh"))}"></div>
      <div><label>${t("placeL")}</label><input id="inPlace" placeholder="${esc(t("placePh"))}"></div></div>
      <label>${t("messageL")}</label><textarea id="inText" placeholder="${esc(t("intTextPh"))}"></textarea>
      <div class="btnRow"><button class="btn btnNavy" data-action="int-add">${t("publish")}</button></div>`
      : lockNote()}
    </section>

    ${pastoralHTML()}

    <section class="card" id="sec-boletines"><img class="artBanner" src="${ART.luminarias}" alt="Luminarias" loading="lazy"><h3>${t("bulTitle")}</h3><p class="sub">${t("bulSub")}</p>
      ${bOpen? `<button class="backLink" data-action="bulletin-back">${t("allBuls")}</button>
        <h3 class="serif">${esc(bOpen.title)}</h3><p class="small">${esc(bOpen.date)}${bOpen.cover?` · ${t("bulCover")}: ${esc(bOpen.cover)}`:""}</p>
        ${bOpen.pdf?`<div class="btnRow"><a class="btn btnNavy" href="${esc(bOpen.pdf)}" target="_blank" rel="noopener">${t("bulOpenPdf")}</a></div>`:""}
        ${(bOpen.sections||[]).map(s=>`<h4 style="margin:10px 0 2px">${esc(s.h)}</h4><p style="margin:0;line-height:1.6;font-size:14px">${esc(s.p)}</p>`).join("")}`
      : allBulletins().map(b=>{ const isExtra = state.bulletinsExtra.some(e=>e.id===b.id);
        return `<div class="eventRow"><div style="flex:1"><b>${esc(b.title)}</b>${b.pdf?` <span class="tag">📕 PDF</span>`:""}<div class="small">${esc(b.date)}</div></div>
        <button class="btn btnGhost" data-action="bulletin-open" data-id="${b.id}">${t("read")}</button>
        ${delOk(ED&&isExtra)?`<button class="btn btnGhost" data-action="bulletin-del" data-id="${b.id}">${t("delete")}</button>`:""}</div>`; }).join("")}
      ${ED?`<h4 style="margin:10px 0 2px">${t("pubBul")}</h4>
      <label>${t("npTitle")}</label><input id="bulTitle" placeholder="${esc(t("bulTitlePh"))}">
      <label>${t("messageL")}</label><textarea id="bulBody" placeholder="${esc(t("bulBodyPh"))}"></textarea>
      <label>${t("bulPdfL")}</label><div class="small">${t("bulPdfHint")}</div>
      <input type="file" id="bulFile" accept="application/pdf,.pdf">
      <input id="bulUrl" placeholder="${esc(t("bulUrlPh"))}" inputmode="url" autocomplete="off">
      <div class="btnRow"><button class="btn btnGhost" data-action="bulletin-add">${t("pubBul")}</button></div>`:`<p class="small">${t("readOnlyNote")}</p>`}
    </section>

        <section class="card" id="sec-documentos"><h3>${t("docTitle")}</h3><p class="sub">${t("docSub")}</p>
      ${(allDocuments().map(d=>`<div class="eventRow"><div style="flex:1"><b>${esc(d.title)}</b>${d.note?`<div class="small">${esc(d.note)}</div>`:""}<div class="small">${esc(d.date||"")}</div></div>
        <a class="btn btnNavy" href="${esc(d.url)}" target="_blank" rel="noopener">${t("docOpen")}</a>
        ${delOk(ED)?`<button class="btn btnGhost" data-action="doc-del" data-id="${d.id}">${t("delete")}</button>`:""}</div>`).join("")||`<p class="small">${t("docEmpty")}</p>`)}
      ${ED?`<h4 style="margin:10px 0 2px">${t("docTitle")}</h4>
      <label>${t("npTitle")}</label><input id="docTitle" placeholder="${esc(t("docTitle"))}">
      <label>${t("docNoteL")}</label><input id="docNote" placeholder="${esc(t("docNoteL"))}">
      <label>${t("docFileL")}</label><div class="small">${t("docHint")}</div>
      <input type="file" id="docFile" accept="application/pdf,image/*,.pdf,.doc,.docx">
      <input id="docUrl" placeholder="${esc(t("docUrlPh"))}" inputmode="url" autocomplete="off">
      <div class="btnRow"><button class="btn btnNavy" data-action="doc-add">${t("publish")}</button></div>`:`<p class="small">${t("readOnlyNote")}</p>`}
    </section>

    <section class="card" id="sec-noticias"><h3>${t("newsTitle")}</h3>
      <div class="btnRow" style="align-items:center">
        <button class="btn btnGhost" data-action="news-refresh" ${newsLiveLoading ? "disabled" : ""}>${newsLiveLoading ? esc(t("newsUpdating")) : esc(t("newsUpdate"))}</button>
        ${newsLiveTs ? `<span class="small">${esc(newsLiveLabel())}</span>` : ""}
      </div>
      ${(()=>{ const own=[...Sync.coll("news"), ...state.newsExtra];
        const groups=[
          {id:"Parroquia", title:t("newsSecParish"), items:own},
          {id:"Diócesis", title:t("newsSecDiocese"), items:newsLive.filter(n=>n.cat==="Diócesis")},
          {id:"País", title:t("newsSecBishops"), items:newsLive.filter(n=>n.cat==="País")},
          {id:"Iglesia", title:t("newsSecVatican"), items:newsLive.filter(n=>n.cat==="Iglesia")},
        ];
        if(!newsLive.length && !own.length) groups[0].items = NEWS;
        return groups.map(g=>`
        <div class="optRow ${state.newsOpen===g.id?"sel":""}" data-action="news-sec" data-id="${esc(g.id)}">
          <div><b>${esc(g.title)}</b> <span class="tag">${g.items.length}</span></div>
          <span style="margin-left:auto">${state.newsOpen===g.id?"▾":"›"}</span>
        </div>
        ${state.newsOpen===g.id ? `<div style="margin:2px 0 10px">${g.items.map(newsRowHTML).join("") || `<p class="small">${t("noEvents")}</p>`}</div>` : ""}`).join(""); })()}
      ${ED?`<h4 style="margin:10px 0 2px">${t("pubNews")}</h4>
      <div class="grid2"><div><label>${t("sectionL")}</label><select id="nwCat"><option value="Diócesis">${esc(newsCatLoc("Diócesis"))}</option><option value="País">${esc(newsCatLoc("País"))}</option><option value="Iglesia">${esc(newsCatLoc("Iglesia"))}</option></select></div>
      <div><label>${t("npTitle")}</label><input id="nwTitle" placeholder="${esc(t("nwTitlePh"))}"></div></div>
      <label>${t("messageL")}</label><textarea id="nwBody" placeholder="${esc(t("nwBodyPh"))}"></textarea>
      <div class="btnRow"><button class="btn btnGhost" data-action="news-add">${t("pubNews")}</button></div>`:`<p class="small">${t("readOnlyNote")}</p>`}
    </section>

    ${givingHTML()}

    <section class="card"><h3>🛠️ ${esc(getLang()==="en"?"Customize my home":"Personalizar mi inicio")}</h3><p class="sub">${esc(getLang()==="en"?"Choose which sections to see on your home and order them.":"Elige qué secciones ver en tu inicio y ordénalas a tu gusto.")}</p>
      <div class="btnRow"><button class="btn btnNavy" data-action="builder-open">${t("customizeHome")}</button>
      <button class="btn btnGhost" data-action="builder-reset">${t("reset")}</button></div></section>`;
  renderCommunity();
}

function renderParishSheet(){
  $("#parishList").innerHTML = PARISHES.map(p=>`
    <div class="optRow ${p.id===state.parishId?"sel":""}" data-action="parish-pick" data-id="${p.id}">
      <div class="churchMark" style="background:${p.accent};color:#fff">✠</div>
      <div><b>${esc(p.name)}</b><div class="small">${esc(p.city)}${p.priest?` · ${esc(p.priest)}`:""}</div></div>
      ${p.id===state.parishId?'<span style="margin-left:auto">✓</span>':""}
    </div>`).join("");
}
function renderBuilderSheet(){
  const names = { hero:"🖼️ Portada (foto)", actions:"☰", inspire:"✦", events:"📅", bulletin:"📄", giving:"💛" };
  $("#builderList").innerHTML = state.order.map((id,idx)=>`
    <div class="optRow"><div><b>${names[id]} ${id}</b><div class="small">${state.modules[id]!==false?"✓":"—"}</div></div>
      <span style="margin-left:auto;display:flex;gap:4px;align-items:center">
        <button class="btn btnGhost" data-action="builder-move" data-mod="${id}" data-dir="-1" ${idx===0?"disabled":""}>↑</button>
        <button class="btn btnGhost" data-action="builder-move" data-mod="${id}" data-dir="1" ${idx===state.order.length-1?"disabled":""}>↓</button>
        <button class="toggle" role="switch" aria-checked="${state.modules[id]!==false}" data-action="builder-toggle" data-mod="${id}" aria-label="toggle ${id}"></button>
      </span></div>`).join("");
}
function renderFontSheet(){
  $("#fontSheetTitle").textContent = t("fontT");
  $("#fontSheetSub").textContent = t("fontSub");
  const opts = [[1,"fontN","A"],[1.15,"fontL","A+"],[1.3,"fontXL","A++"]];
  $("#fontList").innerHTML = opts.map(([s,k,a])=>`<div class="optRow ${state.fontScale===s?"sel":""}" data-action="font-set" data-s="${s}"><div><b>${a} · ${esc(t(k))}</b></div>${state.fontScale===s?'<span style="margin-left:auto">✓</span>':""}</div>`).join("");
}
function renderLangSheet(){
  $("#langList").innerHTML = LANGS.map(l=>`
    <div class="optRow ${l.id===state.lang?"sel":""}" data-action="lang-pick" data-l="${l.id}">
      <div><b>${esc(l.native)}</b> <span class="small">· ${esc(l.name)}</span></div>
      ${l.id===state.lang?'<span style="margin-left:auto">✓</span>':""}
    </div>`).join("");
}

// ---------- eventos ----------
document.addEventListener("error", e=>{
  const t = e.target;
  if(t && t.tagName === "IMG" && (t.classList.contains("saintImg") || (t.closest && (t.closest(".saintCard") || t.closest(".saintToday"))))){
    const d = document.createElement("div");
    d.className = "avatar";
    d.textContent = (t.alt || "?").slice(0, 1);
    t.replaceWith(d);
  }
}, true);
document.addEventListener("click", e=>{
  const chk = e.target.closest("[data-action-check]");
  if(chk){
    const k = chk.dataset.actionCheck;
    if(k==="rosary-autoadv"){ state.rosaryAuto = chk.checked; if(chk.checked) goStep("rosary", state.rosaryStep); else stopSpeak(); }
    if(k==="chaplet-autoadv"){ state.chapletAuto = chk.checked; if(chk.checked) goStep("chaplet", state.chapletStep); else stopSpeak(); }
    return;
  }
  const el = e.target.closest("[data-action]");
  if(!el) return;
  const a = el.dataset.action;
  const val = (id) => $(id)?.value.trim() || "";
  if(a==="tab"){ const tb = el.dataset.tab; if(!document.getElementById("view-"+tb)) return; stopSpeak(); state.tab = tb; render(); window.scrollTo({top:0}); if(tb==="calendar") ensureCalLive(); }
  else if(a==="jump"){ $("#"+el.dataset.to)?.scrollIntoView({behavior:"smooth"}); }
  else if(a==="pwa-install"){ try{
    if(window._pwaInstallEv){ const ev = window._pwaInstallEv; window._pwaInstallEv = null; ev.prompt(); }
    else toast(getLang()==="en"?"Use your browser menu: Add to Home Screen.":"Usa el menú del navegador: Añadir a pantalla de inicio.");
  }catch(e){} }
  else if(a==="home-carta"){ const t2 = document.querySelector('#view-home [id^="pastoral-"]') || document.querySelector("#sec-home-padre"); t2?.scrollIntoView({behavior:"smooth"}); }
  else if(a==="more-focus"){ stopSpeak(); state.tab="more"; render(); setTimeout(()=>{ $("#"+el.dataset.focus)?.scrollIntoView({behavior:"smooth"}); },80); }
  else if(a==="pray-mode"){ stopSpeak(); state.prayMode = el.dataset.mode; state.tab="pray"; state.prayerOpen=null; render(); window.scrollTo({top:0}); }
  else if(a==="parish-open"){ renderParishSheet(); openSheet("parishSheet"); }
  else if(a==="parish-pick"){ state.parishId = el.dataset.id; store.set("parish.id", state.parishId); closeSheets(); Sync.refresh(); render(); }
  else if(a==="font-open"){ renderFontSheet(); openSheet("fontSheet"); }
  else if(a==="font-set"){ state.fontScale = +el.dataset.s || 1; store.set("a11y.font", state.fontScale); renderFontSheet(); applyFont(); }
  else if(a==="lang-open"){ renderLangSheet(); openSheet("langSheet"); }
  else if(a==="lang-set"){ state.lang = el.dataset.l; setLang(state.lang); store.set("app.lang", state.lang); renderMore(); render(); }
  else if(a==="lang-pick"){ state.lang = el.dataset.l; setLang(state.lang); store.set("app.lang", state.lang); closeSheets(); render(); }
  else if(a==="lang-toggle"){ state.lang = getLang() === "es" ? "en" : "es"; setLang(state.lang); store.set("app.lang", state.lang); render(); }
  else if(a==="sheet-close"){ closeSheets(); }
  else if(a==="ext"){ window.open(el.dataset.url, "_blank", "noopener"); }
  else if(a==="reading-move"){ stopSpeak(); state.readingDate = clampReadingDate(el.dataset.iso); renderReadings(); }
  else if(a==="reading-today"){ stopSpeak(); state.readingDate = toISO(new Date()); renderReadings(); }
  else if(a==="home-readings"){ stopSpeak(); state.readingDate = toISO(new Date()); state.tab="readings"; render(); window.scrollTo({top:0}); }
  else if(a==="home-saint"){ stopSpeak(); state.saintDate = toISO(new Date()); state.prayMode="santos"; state.tab="pray"; render(); window.scrollTo({top:0}); }
  else if(a==="usccb-load"){ loadUsccbDay(); }
  else if(a==="usccb-listen"){ speakUsccb(); }
  else if(a==="saint-pray"){ speak(saintPrayerText(el.dataset.name||"", getLang())); if(state.tab==="readings") renderReadings(); }
  else if(a==="font-inc"){ state.readingFont = Math.min(24, (state.readingFont||17)+1); store.set("readings.font", state.readingFont); renderReadings(); }
  else if(a==="font-dec"){ state.readingFont = Math.max(14, (state.readingFont||17)-1); store.set("readings.font", state.readingFont); renderReadings(); }
  else if(a==="read-aloud"){ const R = readingDayData(); const txt = R.feast + ". " + R.list.map(r=>r.citation).join(". "); speak(txt || t("readingsTitle")); renderReadings(); }
  else if(a==="mass-readings"){ stopSpeak(); state.readingDate = nextDateForDayKey(el.dataset.day); state.tab="readings"; render(); window.scrollTo({top:0}); }
  else if(a==="pray-aloud"){ const pr=ALL_PRAYERS().find(p=>p.id===el.dataset.id); if(pr) speak(prayerName(pr.id, pr.name)+". "+(prayerText(pr.id)||pr.text)); }
  else if(a==="stop-voice"){ state.rosaryAuto=false; state.chapletAuto=false; stopSpeak(); renderPray(); renderReadings(); }
  else if(a==="saint-move"){ stopSpeak(); state.saintDate = clampSaintDate(el.dataset.iso); renderPray(); }
  else if(a==="saint-today"){ stopSpeak(); state.saintDate = toISO(new Date()); renderPray(); }
  else if(a==="prayer-open"){ state.prayMode="oraciones"; state.prayerOpen = el.dataset.id; renderPray(); }
  else if(a==="chapel-prayer-open"){ stopSpeak(); state.prayMode="oraciones"; state.prayerOpen="oracion-capilla"; state.tab="pray"; render(); window.scrollTo({top:0}); }
  else if(a==="prayer-back"){ stopSpeak(); state.prayerOpen = null; renderPray(); }
  else if(a==="prayer-cat"){ state.prayerCat = el.dataset.cat; state.prayerOpen=null; renderPray(); }
  else if(a==="prayer-clear"){ state.prayerQ = ""; state.prayerCat = "Todas"; state.prayerOpen=null; renderPray(); }
  else if(a==="prayer-fav"){ const id=el.dataset.id; const i=state.prayerFavs.indexOf(id);
    if(i>=0) state.prayerFavs.splice(i,1); else state.prayerFavs.push(id);
    store.set("prayer.favs", state.prayerFavs); renderPray(); }
  else if(a==="custom-prayer-add"){ const t2=val("#npTitle"), x=val("#npText"); if(!t2||!x) return;
    state.customPrayers.unshift({id:"c"+Date.now(), name:t2, category:"Mías", text:x}); store.set("prayers.custom", state.customPrayers); renderPray(); }
  else if(a==="custom-prayer-del"){ state.customPrayers = state.customPrayers.filter(p=>p.id!==el.dataset.id);
    state.prayerFavs = state.prayerFavs.filter(f=>f!==el.dataset.id);
    store.set("prayers.custom", state.customPrayers); store.set("prayer.favs", state.prayerFavs); renderPray(); }
  else if(a==="rosary-set"){ stopSpeak(); state.rosarySet=el.dataset.set; state.rosaryStep=0; renderPray(); }
  else if(a==="rosary-go"){ goStep("rosary", +el.dataset.i); }
  else if(a==="rosary-auto"){ state.rosaryAuto=!state.rosaryAuto; if(state.rosaryAuto) goStep("rosary", state.rosaryStep); else { stopSpeak(); renderPray(); } }
  else if(a==="rosary-reset"){ state.rosaryAuto=false; stopSpeak(); state.rosaryStep=0; renderPray(); }
  else if(a==="chaplet-go"){ goStep("chaplet", +el.dataset.i); }
  else if(a==="chaplet-auto"){ state.chapletAuto=!state.chapletAuto; if(state.chapletAuto) goStep("chaplet", state.chapletStep); else { stopSpeak(); renderPray(); } }
  else if(a==="chaplet-reset"){ state.chapletAuto=false; stopSpeak(); state.chapletStep=0; renderPray(); }
  else if(a==="canto-play"){ const c=ALL_CANTOS().find(x=>x.id===el.dataset.id); if(c&&c.notes) playNotes(c.notes); }
  else if(a==="canto-sing"){ const c=ALL_CANTOS().find(x=>x.id===el.dataset.id); if(c) speak(c.title+". "+c.lyrics); }
  else if(a==="canto-add"){ if(!canEdit()) return; const t2=val("#ctTitle"), x=val("#ctLyrics"); if(!t2||!x) return;
    const rec={id:"x"+Date.now(), title:t2, origin:"Parroquia", lyrics:x, notes:null};
    if(pubBoth(8, rec, renderMore)) return;
    state.cantosExtra.unshift({...rec, mine:true});
    store.set("cantos.extra", state.cantosExtra); renderMore(); }
  else if(a==="canto-del"){ if(!canEdit()) return;
    if(Sync.online){ if(!Sync.isAdmin) return; srvOp(Sync.del(8, el.dataset.id), renderMore); }
    state.cantosExtra=state.cantosExtra.filter(c=>c.id!==el.dataset.id); store.set("cantos.extra", state.cantosExtra); renderMore(); }
  else if(a==="stream-save"){ if(!canEdit()) return; const id=ytId(val("#streamUrl")); if(!id) return;
    const rec={id:"stream", yt:id, label:val("#streamUrl")};
    if(pubBoth(13, rec, renderMore)) { state.stream={yt:id, label:val("#streamUrl")}; return; }
    state.stream={yt:id, label:val("#streamUrl")}; store.set("media.stream", state.stream); renderMore(); }
  else if(a==="stream-clear"){ if(!canEdit()) return;
    if(Sync.online){ srvOp(Sync.push(13, {id:"stream", yt:"", label:""}), renderMore); state.stream={yt:"", label:""}; return; }
    state.stream={yt:"", label:""}; store.set("media.stream", state.stream); renderMore(); }
  else if(a==="pp-add"){ if(!canEdit()) return; const t2=val("#ppTitle"), x=val("#ppText"); if(!t2||!x) return;
    const rec={id:"p"+Date.now(), name:t2, category:$("#ppCat")?.value||"Diaria", latin:null, text:x};
    if(pubBoth(7, rec, renderPray)) return;
    state.parishPrayers.unshift({...rec});
    store.set("prayers.parish", state.parishPrayers); renderPray(); }
  else if(a==="pp-bulk"){ if(!canEdit()) return; const cat=$("#ppCat")?.value||"Diaria";
    const lines=val("#ppBulk").split("\n").map(l=>l.trim()).filter(Boolean);
    const recs=[]; let n=0;
    for(const l of lines){ const m=l.split("::"); if(m.length<2||!m[0].trim()||!m[1].trim()) continue;
      recs.push({id:"p"+Date.now()+n, name:m[0].trim(), category:cat, latin:null, text:m.slice(1).join("::").trim()}); n++; }
    if(!recs.length){ renderPray(); return; }
    if(Sync.online){ srvOp((async()=>{ for(const r of recs) await Sync.push(7, r); })(), renderPray); return; }
    for(const r of recs) state.parishPrayers.unshift(r);
    if(n){ store.set("prayers.parish", state.parishPrayers); } renderPray(); }
  else if(a==="pp-del"){ if(!canEdit()) return;
    if(Sync.online){ if(!Sync.isAdmin) return; srvOp(Sync.del(7, el.dataset.id), renderPray); }
    state.parishPrayers=state.parishPrayers.filter(p=>p.id!==el.dataset.id); store.set("prayers.parish", state.parishPrayers); renderPray(); }
  else if(a==="fam-prayed"){ const today=toISO(new Date());
    if(!state.famPrayed.includes(today)){ state.famPrayed.push(today); store.set("fam.prayed", state.famPrayed); } renderPray(); }
  else if(a==="video-add"){ if(!canEdit()) return; const t2=val("#vdTitle"), u=val("#vdUrl"); const id=ytId(u); if(!t2||!id) return;
    const rec={id:"v"+Date.now(), title:t2, yt:id};
    if(pubBoth(9, rec, renderMore)) return;
    state.videosExtra.unshift({...rec}); store.set("videos.extra", state.videosExtra); renderMore(); }
  else if(a==="video-del"){ if(!canEdit()) return;
    if(Sync.online){ if(!Sync.isAdmin) return; srvOp(Sync.del(9, el.dataset.id), renderMore); }
    state.videosExtra=state.videosExtra.filter(v=>v.id!==el.dataset.id); store.set("videos.extra", state.videosExtra); renderMore(); }
  else if(a==="cal-view"){ state.calView=el.dataset.v; renderCalendar(); }
  else if(a==="cal-day"){ state.calSel = el.dataset.iso; renderCalendar(); }
  else if(a==="cal-dayjump"){ state.calSel = el.dataset.iso; state.calView="dia"; const dd=new Date(state.calSel+"T12:00:00"); if(!isNaN(dd)) state.calCursor = startMonth(dd); renderCalendar(); ensureCalLive(); window.scrollTo({top:0}); }
  else if(a==="cal-filter"){ state.calFilter = el.dataset.cat; renderCalendar(); }
  else if(a==="cal-move"){ state.calCursor = new Date(state.calCursor.getFullYear(), state.calCursor.getMonth()+ (+el.dataset.dir), 1); renderCalendar(); ensureCalLive(); }
  else if(a==="cal-weekmove"){ const d=new Date(state.calSel+"T12:00:00"); d.setDate(d.getDate()+7*(+el.dataset.dir)); state.calSel=toISO(d); renderCalendar(); }
  else if(a==="cal-daymove"){ const d=new Date(state.calSel+"T12:00:00"); d.setDate(d.getDate()+(+el.dataset.dir)); state.calSel=toISO(d); renderCalendar(); }
  else if(a==="cal-today"){ state.calCursor = startMonth(new Date()); state.calSel = toISO(new Date()); renderCalendar(); ensureCalLive(); }
  else if(a==="ics"){ const ev = allEvents().find(x=>x.id===el.dataset.id); if(ev) downloadICS(ev); }
  else if(a==="rem-toggle"){ const id=el.dataset.id; const i=state.reminders.indexOf(id);
    if(i>=0) state.reminders.splice(i,1); else state.reminders.push(id);
    store.set("reminders", state.reminders); renderHome(); renderCalendar(); }
  else if(a==="support-open"){ state._supportOpen = state._supportOpen===el.dataset.id? null : el.dataset.id; renderCalendar(); }
  else if(a==="support-vol"){ const id=el.dataset.id; const s=state.support[id]||{vol:0,monto:0}; s.vol++;
    state.support[id]=s; store.set("support", state.support); state._supportOpen=null; renderCalendar(); }
  else if(a==="support-give"){ const id=el.dataset.id; const s=state.support[id]||{vol:0,monto:0}; s.monto+=+el.dataset.amt;
    state.support[id]=s; store.set("support", state.support); state._supportOpen=null; renderCalendar(); }
  else if(a==="register"){ const n=val("#regName"); if(!n) return; state.userName=n; store.set("user.name", n); renderMore(); renderHome(); }
  else if(a==="logout"){ state.userName=""; store.set("user.name", ""); renderMore(); renderHome(); }
  else if(a==="muro-add"){ const t2=val("#muroText"); if(!t2) return; const k=$("#muroKind")?.value||t("kind_greet");
    const rec={id:"w"+Date.now(), name:state.userName||"Feligresía", kind:k, text:t2, when:""};
    if(pubBoth(12, rec, renderMore)) return;
    state.muroExtra.unshift({...rec, mine:true});
    store.set("muro.extra", state.muroExtra); renderMore(); }
  else if(a==="int-filter"){ state.intencionFilter=el.dataset.t; renderMore(); }
  else if(a==="int-add"){ if(!canEdit()) return; const ty=$("#inType")?.value||"Cumpleaños", n=val("#inNames"), d=val("#inDate")||"—", t2=val("#inText");
    if(!n||!t2) return; const rec={id:"i"+Date.now(), type:ty, names:n, date:d, massId:$("#inMassId")?.value||"", mass:val("#inMass"), place:val("#inPlace"), text:t2};
    if(pubBoth(3, rec, ()=>{ renderMore(); renderHome(); })) return;
    state.intencionesExtra.unshift({...rec, mine:true});
    store.set("intenciones.extra", state.intencionesExtra); renderMore(); renderHome(); }
  else if(a==="int-del"){ const it=allIntenciones().find(i=>i.id===el.dataset.id); if(!it) return; if(!(canEdit()||it.mine)) return;
    if(Sync.online){ if(!Sync.isAdmin) return; srvOp(Sync.del(3, el.dataset.id), ()=>{ renderMore(); renderHome(); }); }
    state.intencionesExtra=state.intencionesExtra.filter(i=>i.id!==el.dataset.id);
    if(canEdit()&&!it.mine&&!state.intencionesHidden.includes(el.dataset.id)){ state.intencionesHidden.push(el.dataset.id); store.set("intenciones.hidden", state.intencionesHidden); }
    store.set("intenciones.extra", state.intencionesExtra); renderMore(); }
  else if(a==="int-greet"){ const it=allIntenciones().find(i=>i.id===el.dataset.id); if(!it) return;
    const msg = (it.type==="Defunciones"||it.type==="Exequias") ? `Nos unimos en oración.` : `¡Felicidades! 🎉`;
    const rec={id:"w"+Date.now(), name:state.userName||"Feligresía", kind:t("kind_greet"), text:`${msg} ${it.names}`, when:""};
    if(pubBoth(12, rec, ()=>{ state.tab="community"; render(); setTimeout(()=>$("#sec-muro")?.scrollIntoView({behavior:"smooth"}),80); })) return;
    state.muroExtra.unshift({...rec, mine:true});
    store.set("muro.extra", state.muroExtra); state.tab="community"; render(); setTimeout(()=>$("#sec-muro")?.scrollIntoView({behavior:"smooth"}),80); }
  else if(a==="dir-form"){ if(!canEdit()) return; state.dirForm=true; state.editingId=null; renderMore(); }
  else if(a==="dir-cancel"){ state.dirForm=false; state.editingId=null; renderMore(); }
  else if(a==="dir-edit"){ if(!canEdit()) return; state.editingId=el.dataset.id; state.dirForm=true; state.tab="community"; render(); setTimeout(()=>$("#sec-directorio")?.scrollIntoView({behavior:"smooth"}),60); }
  else if(a==="dir-del"){ if(!canEdit()) return; const it=dirAll().find(m=>m.id===el.dataset.id);
    if(Sync.online){ if(!Sync.isAdmin) return; srvOp(Sync.del(4, el.dataset.id), ()=>{ renderMore(); renderHome(); }); }
    state.directoryExtra=state.directoryExtra.filter(m=>m.id!==el.dataset.id);
    if(it&&!it.mine&&!state.directoryHidden.includes(el.dataset.id)){ state.directoryHidden.push(el.dataset.id); store.set("directory.hidden", state.directoryHidden); }
    store.set("directory.extra", state.directoryExtra); renderMore(); renderHome(); }
  else if(a==="dir-save"){ if(!canEdit()) return;
    const fam=val("#dmFam"); if(!fam) return;
    const bdays = val("#dmBdays").split("\n").map(l=>{ const m=l.match(/(.+?),\s*(\d{1,2}\D\d{1,2})/); if(!m) return null; const md=normMD(m[2]); return md?{name:m[1].trim(), md}:null; }).filter(Boolean);
    const couple=val("#dmCouple"), annMd=normMD(val("#dmAnniv"));
    const groups=[...document.querySelectorAll("[data-dmgroup]:checked")].map(x=>x.dataset.dmgroup);
    const members=val("#dmMembers").split("\n").map(l=>{ const t2=l.trim(); if(!t2) return null;
      const mm=t2.match(/^(.*?)\s*\(([a-z0-9]+)\)\s*$/);
      if(mm && GROUPS.some(g=>g.id===mm[2])) return {name:mm[1].trim(), group:mm[2]};
      return {name:t2}; }).filter(Boolean);
    const rec = {id: state.editingId||"d"+Date.now(), family:fam, contact:val("#dmContact"), phone:val("#dmPhone"), email:val("#dmEmail"), address:val("#dmAddr"), clergy:$("#dmClergy")?.value||null, homebound:!!$("#dmHome")?.checked, groups, members, birthdays:bdays, anniversary:(couple&&annMd)?{couple, md:annMd}:null, notes:val("#dmNotes")};
    if(pubBoth(4, rec, ()=>{ state.dirForm=false; state.editingId=null; renderMore(); renderHome(); })){ state.dirForm=false; state.editingId=null; return; }
    if(state.editingId){ const i=state.directoryExtra.findIndex(m=>m.id===state.editingId); if(i>=0) state.directoryExtra[i]={...rec, mine:true}; else state.directoryExtra.unshift({...rec, mine:true}); }
    else state.directoryExtra.unshift({...rec, mine:true});
    store.set("directory.extra", state.directoryExtra);
    state.dirForm=false; state.editingId=null; state._officeSent=false; renderMore(); renderHome();
  }

  else if(a==="horizon-set"){ state.alertHorizon=+el.dataset.n; store.set("alerts.horizon", state.alertHorizon); state._officeSent=false; renderMore(); }
  else if(a==="alert-done"){ const y=new Date().getFullYear(); state.alertsDone[`${el.dataset.mid}|${el.dataset.md}|${y}`]=1;
    store.set("alerts.done", state.alertsDone); renderMore(); renderHome(); }
  else if(a==="notify-office"){
    const al = collectAlerts(state.alertHorizon);
    const lines = al.map(x=>`• ${x.name} — ${(x.type==="bday"?t("bdayTag"):t("wedTag"))} ${x.date.toLocaleString(localeOf(),{day:"numeric",month:"long"})} (${x.family})`);
    const rec={id:"m"+Date.now(), from:state.userName||"Feligresía", time:"", channel:"Oficina", title:`${t("upcomingT")} · ${state.alertHorizon} ${t("daysL")}`, body: lines.length?lines.join("\n"):"—"};
    if(pubBoth(2, rec, ()=>{ store.set("msgs.unread", true); state._officeSent=true; renderMore(); })) return;
    state.messagesExtra.unshift(rec);
    store.set("messages.extra", state.messagesExtra); store.set("msgs.unread", true);
    state._officeSent=true; renderMore();
  }
  else if(a==="alerts-enable"){
    const done = ()=>{ store.set("alerts.auto", true); state._officeSent=false; renderMore(); fireAutoAlert(); };
    try{
      if("Notification" in window && Notification.permission==="granted") done();
      else if("Notification" in window) Notification.requestPermission().then(p=>{ if(p==="granted") done(); });
    }catch{}
  }
  else if(a==="bulletin-read"){ bulStartRead(); }
  else if(a==="bulletin-read-close"){ bulRead.open = false; renderHome(); }
  else if(a==="bulletin-tr"){ bulRead.showEs = !bulRead.showEs; if(!bulRead.showEs) bulEnsureTrPage(); renderHome(); }
  else if(a==="bulletin-page"){ const d = +el.dataset.d || 0, n = bulRead.pages.length;
    bulRead.page = Math.min(Math.max((bulRead.page || 0) + d, 0), Math.max(n - 1, 0)); bulEnsureTrPage(); renderHome(); }
  else if(a==="bulletin-open"){ state.bulletinOpen = el.dataset.id; renderMore(); }
  else if(a==="bulletin-back"){ state.bulletinOpen = null; renderMore(); }
  else if(a==="bulletin-add"){ if(!canEdit()) return; const t2=val("#bulTitle"), x=val("#bulBody");
    const f=$("#bulFile")?.files?.[0]; let u=val("#bulUrl"); if(!t2||(!x&&!f&&!u)) return;
    (async()=>{ el.disabled=true; const old=el.textContent; el.textContent=t("bulUploading");
      try{
        if(f){ const r=await root.uploadPlugin(f); if(r&&r.url) u=r.url; else throw new Error("upload"); }
        const rec={id:"b"+Date.now(), title:t2, date:new Date().toLocaleDateString(), cover:"", sections:x?[{h:"",p:x}]:[], pdf:u||""};
        el.disabled=false; el.textContent=old;
        if(Sync.online){ srvOp(Sync.push(0, rec), ()=>{ renderMore(); renderHome(); }); return; }
        state.bulletinsExtra.unshift(rec);
        store.set("bulletins.extra", state.bulletinsExtra); renderMore(); renderHome();
      }catch(err){ el.disabled=false; el.textContent=old; alert(t("bulUploadFail")); } })(); }
  else if(a==="bulletin-del"){ if(!canEdit()) return;
    if(Sync.online){ if(!Sync.isAdmin) return; srvOp(Sync.del(0, el.dataset.id), ()=>{ renderMore(); renderHome(); }); }
    state.bulletinsExtra=state.bulletinsExtra.filter(b=>b.id!==el.dataset.id);
    if(state.bulletinOpen===el.dataset.id) state.bulletinOpen=null;
    store.set("bulletins.extra", state.bulletinsExtra); renderMore(); renderHome(); }
  else if(a==="doc-add"){ if(!canEdit()) return; const t2=val("#docTitle");
    const f=$("#docFile")?.files?.[0]; let u=val("#docUrl"); if(!t2||(!f&&!u)) return;
    (async()=>{ el.disabled=true; const old=el.textContent; el.textContent=t("docUploading");
      try{
        if(f){ const r=await root.uploadPlugin(f); if(r&&r.url) u=r.url; else throw new Error("upload"); }
        const rec={id:"d"+Date.now(), title:t2, note:val("#docNote"), date:new Date().toLocaleDateString(), url:u};
        el.disabled=false; el.textContent=old;
        if(Sync.online){ srvOp(Sync.push(1, rec), renderMore); return; }
        state.documentsExtra.unshift(rec);
        store.set("documents.extra", state.documentsExtra); renderMore();
      }catch(err){ el.disabled=false; el.textContent=old; alert(t("docFail")); } })(); }
  else if(a==="doc-del"){ if(!canEdit()) return;
    if(Sync.online){ if(!Sync.isAdmin) return; srvOp(Sync.del(1, el.dataset.id), renderMore); }
    state.documentsExtra=state.documentsExtra.filter(d=>d.id!==el.dataset.id);
    store.set("documents.extra", state.documentsExtra); renderMore(); }
  else if(a==="group-cat"){ state.groupCat=el.dataset.c; renderMore(); }
  else if(a==="group-members"){ state.groupOpen = state.groupOpen===el.dataset.id?null:el.dataset.id; renderMore(); }
  else if(a==="group-join"){ const id=el.dataset.id; const g=GROUPS.find(x=>x.id===id); if(g&&!g.open&&!state.joinedGroups.includes(id)) return;
    const i=state.joinedGroups.indexOf(id);
    if(i>=0) state.joinedGroups.splice(i,1); else state.joinedGroups.push(id);
    store.set("groups.joined", state.joinedGroups); renderMore(); }
  else if(a==="group-event-add"){ if(!canEdit()) return; const gsel=$("#geGroup")?.value; const t2=val("#geTitle"); if(!gsel||!t2) return;    const g=GROUPS.find(x=>x.id===gsel);
    state.customEvents.unshift({id:"g"+Date.now(), title:t2, day:$("#geDay")?.value||"sun", time:val("#geTime")||"—", category:"Comunidad", location:val("#gePlace")||"", desc:"", recurring:"Del grupo", group:g?g.name:""});
    store.set("events.custom", state.customEvents); renderMore(); renderCalendar(); renderHome(); }
  else if(a==="celeb-add"){ if(!canEdit()) return; const ti=val("#cbTitle"), dt=$("#cbDate")?.value||"";
    if(!ti||!/^\d{4}-\d{2}-\d{2}$/.test(dt)) return;
    const dd=new Date(dt+"T12:00:00"); const dk=["sun","mon","tue","wed","thu","fri","sat"][dd.getDay()];
    state.datedEvents.unshift({id:"d"+Date.now(), title:ti, day:dk, date:dt, time:val("#cbTime")||"—", category:$("#cbCat")?.value||"Sacramentos", location:val("#cbPlace")||"", cel:val("#cbCel")||"", desc:val("#cbDesc")||"", recurring:"Única"});
    store.set("events.dated", state.datedEvents); renderCalendar(); renderHome(); }
  else if(a==="celeb-del"){ if(!canEdit()) return; const id=el.dataset.id;
    state.datedEvents=state.datedEvents.filter(e=>e.id!==id); store.set("events.dated", state.datedEvents);
    if(!state.datedHidden.includes(id)){ state.datedHidden.push(id); store.set("events.datedHidden", state.datedHidden); }
    renderCalendar(); renderHome(); }
  else if(a==="ministry-mass"){ state.ministryMass=el.dataset.m; renderMore(); }
  else if(a==="visitas-refresh"){ try{ Visitas.refresh(); }catch(e){} try{ toast(getLang()==="en"?"Updating…":"Actualizando…"); }catch(e){} }
  else if(a==="ministry-goto"){ const m=el.dataset.m; if(m && state.ministry[m]) state.ministryMass=m; stopSpeak(); state.tab="community"; render(); setTimeout(()=>{ $("#sec-ministerios")?.scrollIntoView({behavior:"smooth"}); },80); }
  else if(a==="admin-login"){ if(Sync.online){ const pw=(val("#admSrvPass")||""); if(!pw) return;
      (async()=>{ try{ const ok=await Sync.auth(pw); state._admMsg = ok ? "" : t("srvDenied"); }catch(e){ state._admMsg = t("srvFail"); } renderMore(); })(); return; }
    const pin=(val("#admPin")||"").trim();
    if(pin && pin===store.get("admin.pin","1234")){ state.admin=true; store.set("admin.auth", true); state._admMsg=""; }
    else state._admMsg=t("wrongPin"); renderMore(); }
  else if(a==="admin-logout"){ Sync.logout(); state.admin=false; store.set("admin.auth", false); state._admMsg=""; renderMore(); }
  else if(a==="gate-mode"){ state.gateMode = el.dataset.m || "invite"; state._gateMsg = ""; renderGate(); }
  else if(a==="visitor-code"){ state._forceGate = true; state._gateMsg = ""; renderGate(); }
  else if(a==="visitor-request"){ state._forceGate = true; state.gateMode = "request"; state._gateMsg = ""; renderGate(); }
  else if(a==="translate-inline"){
    const k = el.dataset.k, tl = el.dataset.tl || getLang();
    const src = TR_SRC[k] || "";
    if(!src) return;
    const row = el.closest(".btnRow");
    const shown = row ? row.nextElementSibling : null;
    if(shown && shown.classList && shown.classList.contains("autoTr")){ shown.remove(); el.innerHTML = esc(t("translateBtn")); return; }
    const h = trHash(src), cached = trCacheGet(h, tl);
    const showTr = (txt) => {
      if(!el.isConnected) return;
      const d = document.createElement("div");
      d.className = "autoTr notice"; d.style.whiteSpace = "pre-line"; d.textContent = txt;
      if(row) row.insertAdjacentElement("afterend", d); else el.insertAdjacentElement("afterend", d);
      el.innerHTML = "👁 " + esc(t("showOriginal"));
    };
    if(cached){ showTr(cached); return; }
    el.disabled = true; const old = el.innerHTML; el.textContent = "… " + t("translating");
    (async () => {
      try{
        const outs = [];
        for(const p of trChunks(src)) outs.push(await myMemory(p, "es|" + tl));
        const txt = outs.join("\n");
        trCacheSet(h, tl, txt);
        el.disabled = false; showTr(txt);
      }catch(e){ el.disabled = false; if(el.isConnected) el.innerHTML = old; toast(t("translationFail")); }
    })();
  }
  else if(a==="gate-back"){ state._forceGate = false; state._gateMsg = ""; render(); }
  else if(a==="gate-redeem"){
    const n = val("#gateName"), c = normCode($("#gateCode")?.value);
    const p1 = $("#gatePw1")?.value || "", p2 = $("#gatePw2")?.value || "";
    if(!n || !c || !p1 || !p2){ state._gateMsg = t("gateNeedAll"); renderGate(); return; }
    if(p1.length < 6){ state._gateMsg = t("pwShort"); renderGate(); return; }
    if(p1 !== p2){ state._gateMsg = t("pwMismatch"); renderGate(); return; }
    if(!Sync.online || !Sync._configReady){ state._gateMsg = Sync.online ? t("gateWait") : t("gateWaitNet"); renderGate(); return; }
    (async()=>{ el.disabled = true;
      try{
        const rec = Sync.coll("users").find(u => String(u.name || "").toLowerCase() === n.toLowerCase());
        if(!rec || rec.pass) throw new Error("code");
        const salt = newSalt(), pass = await hashPw(salt, p1), chk = await sha256hex(salt + "::" + p1);
        await Sync.account({ op: "setpass", id: rec.id, code: c, salt, pass, chk });
        state.userName = rec.name; store.set("user.name", rec.name);
        state.inviteOk = true; store.set("invite.ok", true); store.set("account.session", rec.name);
        state._gateMsg = "";
        clearInviteTrace();
        try{ Sync.push(12, { id: "w" + Date.now(), name: rec.name, kind: "🚪", text: t("gateJoined"), when: "" }).catch(()=>{}); }catch{}
        render();
      }catch(err){ el.disabled = false; state._gateMsg = String((err && err.message) || err).includes("code") ? t("gateBadCode") : String((err && err.message) || err); renderGate(); } })(); }
  else if(a==="gate-showpw"){ ["#gatePw1","#gatePw2","#gatePwLogin","#gateAdmPw"].forEach(s=>{ const i=$(s); if(i) i.type = i.type==="password"?"text":"password"; }); }
  else if(a==="gate-login"){
    const n = val("#gateName"), pw = $("#gatePwLogin")?.value || "";
    if(!n || !pw){ state._gateMsg = t("gateNeedAll"); renderGate(); return; }
    if(!Sync.online || !Sync._configReady){ state._gateMsg = Sync.online ? t("gateWait") : t("gateWaitNet"); renderGate(); return; }
    (async()=>{ el.disabled = true;
      try{
        const rec = Sync.coll("users").find(u => String(u.name || "").toLowerCase() === n.toLowerCase());
        if(!rec || !rec.pass) throw new Error("nouser");
        const h = await hashPw(rec.salt || "", pw);
        if(h !== rec.pass) throw new Error("badpw");
        state.userName = rec.name; store.set("user.name", rec.name);
        state.inviteOk = true; store.set("invite.ok", true); store.set("account.session", rec.name);
        state._gateMsg = ""; clearInviteTrace(); render();
      }catch(err){ el.disabled = false; const m = String((err && err.message) || err);
        state._gateMsg = m.includes("badpw") ? t("gateBadPw") : t("gateNoUser"); renderGate(); } })(); }
  else if(a==="gate-admin"){
    const n = val("#gateName"), pw = $("#gateAdmPw")?.value || "";
    if(!n || !pw){ state._gateMsg = t("gateNeedAll"); renderGate(); return; }
    if(Sync.online){
      (async()=>{ try{ const ok = await Sync.auth(pw);
          if(ok){ state.userName = n; store.set("user.name", n); state.inviteOk = true; store.set("invite.ok", true);
            const rec = Sync.coll("users").find(u => String(u.name || "").toLowerCase() === n.toLowerCase());
            if(rec && rec.pass) store.set("account.session", rec.name);
            state._gateMsg = ""; render();
          } else { state._gateMsg = t("srvDenied"); renderGate(); }
        }catch(e){ state._gateMsg = t("srvFail"); renderGate(); } })(); return; }
    if(pw === store.get("admin.pin", "1234")){ state.admin = true; store.set("admin.auth", true);
      state.userName = n; store.set("user.name", n); state.inviteOk = true; store.set("invite.ok", true); state._gateMsg = ""; render(); return; }
    state._gateMsg = t("wrongPin"); renderGate(); }
  else if(a==="acc-logout"){ state.inviteOk = false; store.set("invite.ok", false); store.set("account.session", "");
    state.userName = ""; store.set("user.name", ""); state._chpwMsg = "";
    Sync.logout(); state.admin = false; store.set("admin.auth", false); state._gateMsg = ""; render(); }
  else if(a==="guest-exit"){ state.inviteOk = false; store.set("invite.ok", false); store.set("account.session", "");
    state.userName = ""; store.set("user.name", ""); state._gateMsg = ""; render(); }
  else if(a==="chpw-save"){
    const cur = $("#chPwCur")?.value || "", nw = $("#chPwNew")?.value || "";
    if(!cur || !nw){ state._chpwMsg = t("gateNeedAll"); renderCommunity(); return; }
    if(nw.length < 6){ state._chpwMsg = t("pwShort"); renderCommunity(); return; }
    if(!Sync.online){ state._chpwMsg = t("gateWaitNet"); renderCommunity(); return; }
    const me = myAccount();
    if(!me || !me.pass){ state._chpwMsg = t("gateNoUser"); renderCommunity(); return; }
    (async()=>{ el.disabled = true;
      try{
        const salt = newSalt(), pass = await hashPw(salt, nw), chk = await sha256hex(salt + "::" + nw);
        await Sync.account({ op: "passwd", id: me.id, oldpw: cur, salt, pass, chk });
        state._chpwMsg = t("pwOk");
      }catch(err){ state._chpwMsg = String((err && err.message) || err).includes("denied") ? t("pwBadCur") : String((err && err.message) || err); }
      el.disabled = false; renderCommunity(); })(); }
  else if(a==="acc-create"){
    if(!isFullAdmin()) return;
    const n = val("#accName"), contact = val("#accContact"), role = $("#accRole")?.value || "member";
    if(!n || !contact){ state._accMsg = t("gateNeedAll"); renderMore(); return; }
    if(!/^(member|editor|admin)$/.test(role)) return;
    if(!Sync.online){ state._accMsg = t("gateWaitNet"); renderMore(); return; }
    if(Sync.coll("users").some(u => String(u.name || "").toLowerCase() === n.toLowerCase())){ state._accMsg = t("accDup"); renderMore(); return; }
    (async()=>{ el.disabled = true;
      try{
        const id = "u" + Date.now(), code = newCode(), codeH = await sha256hex(code);
        await Sync.account({ op: "create", id, name: n, contact, role, codeH });
        state._codes[id] = { name: n, contact, code };
        state._accMsg = t("accCreated");
      }catch(err){ state._accMsg = String((err && err.message) || err).includes("dup") ? t("accDup") : String((err && err.message) || err); }
      el.disabled = false; renderMore(); })(); }
  else if(a==="acc-role"){
    if(!isFullAdmin()) return;
    const id = el.dataset.id, r = el.dataset.r;
    if(!/^(member|editor|admin)$/.test(r)) return;
    const u = Sync.coll("users").find(x => x.id === id); if(!u) return;
    if(String(u.name || "").toLowerCase() === (state.userName || "").toLowerCase()){ renderMore(); return; }
    if(!Sync.online){ state._accMsg = t("gateWaitNet"); renderMore(); return; }
    (async()=>{ try{ await Sync.account({ op: "setrole", id, role: r }); state._accMsg = t("accRoleSaved"); }
      catch(err){ state._accMsg = String((err && err.message) || err); } renderMore(); })(); }
  else if(a==="acc-reset"){
    if(!isFullAdmin()) return;
    const id = el.dataset.id;
    const u = Sync.coll("users").find(x => x.id === id); if(!u) return;
    if(!Sync.online){ state._accMsg = t("gateWaitNet"); renderMore(); return; }
    (async()=>{ try{
        const code = newCode(), codeH = await sha256hex(code);
        await Sync.account({ op: "reset", id, codeH });
        state._codes[id] = { name: u.name, contact: u.contact, code };
        state._accMsg = t("accResetDone");
      }catch(err){ state._accMsg = String((err && err.message) || err); } renderMore(); })(); }
  else if(a==="acc-revoke"){
    if(!isFullAdmin()) return;
    const id = el.dataset.id;
    const u = Sync.coll("users").find(x => x.id === id); if(!u) return;
    if(String(u.name || "").toLowerCase() === (state.userName || "").toLowerCase()){ renderMore(); return; }
    if(!Sync.online){ state._accMsg = t("gateWaitNet"); renderMore(); return; }
    delete state._codes[id];
    srvOp(Sync.del(15, id).then(()=>{ state._accMsg = t("accRevoked"); }), renderMore); }
  else if(a==="acc-mail" || a==="acc-sms" || a==="acc-copy"){
    const id = el.dataset.id, c = state._codes[id];
    if(!c){ state._accMsg = t("accResetDone"); renderMore(); return; }
    const u = Sync.coll("users").find(x => x.id === id) || { name: c.name, contact: c.contact };
    const msg = inviteMsgText({ name: c.name }, c.code);
    const subj = t("invMailSubj").replace("{parish}", parish().name);
    if(a === "acc-mail"){ window.open("mailto:" + encodeURIComponent(c.contact.includes("@") ? c.contact : "") + "?subject=" + encodeURIComponent(subj) + "&body=" + encodeURIComponent(msg), "_self"); }
    else if(a === "acc-sms"){ const ph = c.contact.includes("@") ? "" : c.contact.replace(/[^+\d]/g, ""); window.open("sms:" + ph + "?&body=" + encodeURIComponent(msg), "_self"); }
    else { if(navigator.clipboard) navigator.clipboard.writeText(subj + "\n\n" + msg).then(()=>{ state._accMsg = t("accMsgCopied"); renderMore(); }).catch(()=>{ state._accMsg = msg; renderMore(); });
      else { state._accMsg = msg; renderMore(); } }
    void u; }
  else if(a==="pin-save"){ if(Sync.online || !state.admin) return; const np=(val("#admNewPin")||"").trim();
    if(np.length>=4){ store.set("admin.pin", np); state._admMsg=t("pinSaved"); } else state._admMsg=t("wrongPin"); renderMore(); }
  else if(a==="editor-add"){ const n=val("#admEditor"); if(!n) return;
    if(Sync.online){ if(!Sync.isAdmin) return; srvOp(Sync.push(14, {id:n}), renderMore); return; }
    if(!state.admin) return;
    if(!state.editors.includes(n)) state.editors.push(n); store.set("admin.editors", state.editors); renderMore(); }
  else if(a==="editor-del"){ if(Sync.online){ if(!Sync.isAdmin) return; srvOp(Sync.del(14, el.dataset.n), renderMore); return; }
    if(!state.admin) return;
    state.editors=state.editors.filter(x=>x!==el.dataset.n); store.set("admin.editors", state.editors); renderMore(); }
  else if(a==="muro-del"){ if(!canEdit()) return; const it=muroAll().find(m=>m.id===el.dataset.id);
    if(Sync.online){ if(!Sync.isAdmin) return; srvOp(Sync.del(12, el.dataset.id), renderMore); }
    state.muroExtra=state.muroExtra.filter(m=>m.id!==el.dataset.id);
    if(it&&!it.mine&&!state.muroHidden.includes(el.dataset.id)){ state.muroHidden.push(el.dataset.id); store.set("muro.hidden", state.muroHidden); }
    store.set("muro.extra", state.muroExtra); renderMore(); }
  // ---- Contenidos editables (UI compartida con la página de admin) ----
  else if(a.indexOf("content-") === 0){ handleContentAction(a, el, appCtx()); }
  else if(a==="ministry-save"){ if(!canEdit()) return; const mm2=state.ministry[state.ministryMass]||{};
    $$("#sec-ministerios [data-minrole]").forEach(inp=>{ mm2[inp.dataset.minrole]=inp.value.trim(); });
    state.ministry[state.ministryMass]=mm2;
    if(pubBoth(6, {id:state.ministryMass, roles:{...mm2}}, renderMore)) return;
    store.set("ministry", state.ministry); renderMore(); }
  else if(a==="msg-open"){ state.openMsg = state.openMsg===el.dataset.id? null : el.dataset.id; store.set("msgs.unread", false); render(); }
  else if(a==="msg-add"){ const t2=val("#msgTitle"), x=val("#msgBody"); if(!t2||!x) return;
    const rec={id:"m"+Date.now(), from:state.userName||"Feligresía", time:"", channel:"Comunidad", title:t2, body:x, to:$("#msgTo")?.value||"all"};
    if(pubBoth(2, rec, ()=>{ store.set("msgs.unread", true); renderMore(); })) return;
    state.messagesExtra.unshift(rec);
    store.set("messages.extra", state.messagesExtra); store.set("msgs.unread", true); renderMore(); }
  else if(a==="pastoral-focus"){ state._pastoralForm=el.dataset.f||null; state._pastoralSent=""; stopSpeak(); state.tab="more"; render(); setTimeout(()=>{ $("#sec-pastoral")?.scrollIntoView({behavior:"smooth"}); },80); }
  else if(a==="pastoral-form"){ state._pastoralForm = state._pastoralForm===el.dataset.f?null:el.dataset.f; state._pastoralSent=""; renderMore(); setTimeout(()=>{ $("#sec-pastoral")?.scrollIntoView({behavior:"smooth"}); },60); }
  else if(a==="pastoral-adorar"){ const n=val("#paName"); if(!n) return;
    const dstr = new Date().toLocaleString(localeOf(),{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
    const hrs=+($("#paHours")?.value||1)||1, day=val("#paDay");
    const rec={id:"pa"+Date.now(), from:n, time:dstr, channel:"Adoración", to:"g16",
      title:"🕯️ "+t("adorSignupT")+" · "+hrs+(hrs===1?" "+t("hourOne"):" "+t("hourMany"))+(day?" · "+day:""),
      body:n+" · "+(val("#paPhone")||"—")+" · "+hrs+(hrs===1?" "+t("hourOne"):" "+t("hourMany"))+(day?" · "+day:""), priv:"adoracion"};
    const list=store.get("pastoral.adoracion", []); list.unshift({...rec, mine:true}); store.set("pastoral.adoracion", list);
    const done=()=>{ store.set("msgs.unread", true); state._pastoralSent=t("sentOk"); state._pastoralForm=null; renderMore(); renderHome(); setTimeout(()=>{ $("#sec-pastoral")?.scrollIntoView({behavior:"smooth"}); },80); };
    if(pubBoth(2, rec, done)) return;
    state.pastoralExtra.unshift({...rec, mine:true}); store.set("pastoral.extra", state.pastoralExtra); done(); }
  else if(a==="pastoral-visita"){ const s=val("#pvSick"); if(!s) return;
    const dstr = new Date().toLocaleString(localeOf(),{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
    const needs=[$("#pvConf")?.checked?t("sickConfL"):"", $("#pvCom")?.checked?t("sickComL"):"", $("#pvUnc")?.checked?t("visitUnc"):""].filter(Boolean).join(" + ")||"—";
    const rec={id:"pv"+Date.now(), from:val("#pvPhone")||state.userName||"Feligresía", time:dstr, channel:"Pastoral de enfermos", to:"g10",
      title:"🏥 "+t("sickVisitT")+" · "+s,
      body:s+" · "+(val("#pvAddr")||"—")+" · "+(val("#pvPhone")||"—")+" · "+t("sickNeedsL")+" "+needs+(val("#pvNotes")?" · "+val("#pvNotes"):""), priv:"visita"};
    const list=store.get("pastoral.visitas", []); list.unshift({...rec, mine:true}); store.set("pastoral.visitas", list);
    const done=()=>{ store.set("msgs.unread", true); state._pastoralSent=t("sentOk"); state._pastoralForm=null; renderMore(); setTimeout(()=>{ $("#sec-pastoral")?.scrollIntoView({behavior:"smooth"}); },80); };
    if(pubBoth(2, rec, done)) return;
    state.pastoralExtra.unshift({...rec, mine:true}); store.set("pastoral.extra", state.pastoralExtra); done(); }
  else if(a==="pastoral-privada"){ const nms=val("#ppNames"); if(!nms) return;
    const dstr = new Date().toLocaleString(localeOf(),{day:"numeric",month:"short"});
    const k=$("#ppKind")?.value||"enfermos";
    const pub=$("#ppPub")?.checked;
    if(pub && canEdit()){ // el editor publica directo en Intenciones
      const rec={id:"i"+Date.now(), type:k==="difuntos"?"Defunciones":"Enfermos", names:nms, date:dstr, text:nms};
      const done=()=>{ state._pastoralSent=t("sentOk"); renderMore(); };
      if(pubBoth(3, rec, done)) return;
      state.intencionesExtra.unshift({...rec, mine:true}); store.set("intenciones.extra", state.intencionesExtra); done(); return;
    }
    // Petición a revisión: la lee el párroco en Equipo pastoral y decide si la publica.
    const rec={id:"pp"+Date.now(), from:state.userName||"Feligresía", time:dstr, channel:"Oración privada", to:"all",
      title:"🙏 "+(k==="difuntos"?t("pvDep"):t("pvSick"))+(pub?" (⏳)":""), body:nms, priv:"privada",
      ...(pub?{pub:"intent", kind:k, names:nms, pdate:dstr}:{})};
    const done=()=>{ store.set("msgs.unread", true); state._pastoralSent=t(pub?"pendingReview":"sentOk"); renderMore(); setTimeout(()=>{ $("#sec-pastoral")?.scrollIntoView({behavior:"smooth"}); },80); };
    if(pubBoth(2, rec, done)) return;
    state.pastoralExtra.unshift({...rec, mine:true}); store.set("pastoral.extra", state.pastoralExtra); done(); }
  else if(a==="intent-publish"){ if(!canEdit()) return; const m=pastoralAll().find(x=>x.id===el.dataset.id); if(!m||m.pub!=="intent") return;
    const rec={id:"i"+Date.now(), type:(m.kind==="difuntos")?"Defunciones":"Enfermos", names:m.names||m.body, date:m.pdate||m.time, text:m.body};
    const done=()=>{ state.pastoralExtra=state.pastoralExtra.filter(r=>r.id!==m.id); store.set("pastoral.extra", state.pastoralExtra); renderMore(); renderHome(); };
    if(Sync.online){ srvOp((async()=>{ await Sync.push(3, rec); await Sync.del(2, m.id); })(), done); return; }
    state.intencionesExtra.unshift({...rec, mine:true}); store.set("intenciones.extra", state.intencionesExtra); done(); }
  else if(a==="intent-discard"){ if(!canEdit()) return; const id=el.dataset.id;
    if(Sync.online){ srvOp(Sync.del(2, id), renderMore); }
    state.pastoralExtra=state.pastoralExtra.filter(r=>r.id!==id); store.set("pastoral.extra", state.pastoralExtra); renderMore(); }
  else if(a==="intent-mail"){ if(!canEdit()) return; const m=pastoralAll().find(x=>x.id===el.dataset.id); if(!m) return;
    // Las peticiones de comunión a casa llevan su propio asunto.
    const subj=(m.priv==="visita"?t("visitMailSubj"):t("intentMailSubj")).replace("{parish}", parish().name);
    const body=(m.title||"")+"\n"+(m.from||"")+" · "+(m.time||"")+"\n\n"+(m.body||"");
    window.open("mailto:"+PARISH_MAIL+"?subject="+encodeURIComponent(subj)+"&body="+encodeURIComponent(body), "_self"); }
  else if(a==="access-request"){
    // Solicitud de acceso: la app junta nombre + correo/teléfono y la deja en
    // Equipo pastoral (la "fuente" de donde la oficina toma la información).
    // coll 2 acepta envíos de cualquiera: no pasa por srvOp (que pide código).
    const n=val("#gateName"), c=val("#gateContact");
    if(!n||!c){ state._gateMsg=t("gateNeedAll"); renderGate(); return; }
    if(Sync.online && Sync.coll("users").some(u=>String(u.name||"").toLowerCase()===n.toLowerCase())){ state._gateMsg=t("accessDup"); renderGate(); return; }
    const dstr=new Date().toLocaleString(localeOf(),{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
    const rec={id:"ar"+Date.now(), from:n.slice(0,40), time:dstr, channel:t("accessTag"), kind:"access", to:"admin",
      title:("🔑 "+t("accessTag")+" · "+n).slice(0,120), body:c.slice(0,500), contact:c.slice(0,80), name:n.slice(0,80), priv:"solicitud"};
    const done=()=>{ state._gateMsg=t("accessSent"); state.gateMode="invite"; renderGate(); };
    if(Sync.online){ el.disabled=true; Sync.push(2, rec).then(done).catch(()=>{ el.disabled=false; state._gateMsg=t("srvFail"); renderGate(); }); return; }
    state.pastoralExtra.unshift({...rec, mine:true}); store.set("pastoral.extra", state.pastoralExtra); done(); }
  else if(a==="access-approve"){
    // Solo la oficina: crea la cuenta + código automáticamente y lo muestra
    // con botones Correo/SMS/Copiar para enviárselo a la persona.
    if(!isFullAdmin()){ state._pastoralSent=t("accessNeedsAdmin"); renderMore(); return; }
    const m=pastoralAll().find(x=>x.id===el.dataset.id); if(!m||m.kind!=="access") return;
    if(!Sync.online){ state._pastoralSent=t("gateWaitNet"); renderMore(); return; }
    if(Sync.coll("users").some(u=>String(u.name||"").toLowerCase()===String(m.name||"").toLowerCase())){ state._pastoralSent=t("accessDup"); renderMore(); return; }
    (async()=>{ el.disabled=true;
      try{
        const id="u"+Date.now(), code=newCode(), codeH=await sha256hex(code);
        await Sync.account({op:"create", id, name:String(m.name||""), contact:String(m.contact||""), role:"member", codeH});
        state._codes["req:"+m.id]={name:String(m.name||""), contact:String(m.contact||""), code};
        state._pastoralSent=t("accessApproved");
      }catch(err){ state._pastoralSent=String((err&&err.message)||err); }
      el.disabled=false; renderMore(); })(); }
  else if(a==="access-discard"){ if(!canEdit()) return; const id=el.dataset.id;
    if(Sync.online){ srvOp(Sync.del(2, id), renderMore); }
    state.pastoralExtra=state.pastoralExtra.filter(r=>r.id!==id); store.set("pastoral.extra", state.pastoralExtra);
    delete state._codes["req:"+id]; renderMore(); }
  else if(a==="home-prayer-add"){ const nms=val("#hpNames"); if(!nms) return;
    const dstr = new Date().toLocaleString(localeOf(),{day:"numeric",month:"short"});
    const k=$("#hpKind")?.value||"enfermos";
    const pub=$("#hpPub")?.checked;
    if(pub && canEdit()){ // el editor publica directo en Intenciones
      const rec={id:"i"+Date.now(), type:k==="difuntos"?"Defunciones":"Enfermos", names:nms, date:dstr, text:nms};
      const done=()=>{ state._homePrayerSent=t("sentOk"); renderHome(); setTimeout(()=>{ $("#sec-home-pray")?.scrollIntoView({behavior:"smooth"}); },80); };
      if(pubBoth(3, rec, done)) return;
      state.intencionesExtra.unshift({...rec, mine:true}); store.set("intenciones.extra", state.intencionesExtra); done(); return;
    }
    // Petición a revisión: la lee el párroco en Equipo pastoral y decide si la publica.
    const rec={id:"pp"+Date.now(), from:state.userName||"Feligresía", time:dstr, channel:"Oración privada", to:"all",
      title:"🙏 "+(k==="difuntos"?t("pvDep"):t("pvSick"))+(pub?" (⏳)":""), body:nms, priv:"privada",
      ...(pub?{pub:"intent", kind:k, names:nms, pdate:dstr}:{})};
    const done=()=>{ store.set("msgs.unread", true); state._homePrayerSent=t(pub?"pendingReview":"sentOk"); renderHome(); setTimeout(()=>{ $("#sec-home-pray")?.scrollIntoView({behavior:"smooth"}); },80); };
    if(pubBoth(2, rec, done)) return;
    state.pastoralExtra.unshift({...rec, mine:true}); store.set("pastoral.extra", state.pastoralExtra); done(); }
  else if(a==="home-visit-add"){ const s=val("#hcSick"); if(!s) return;
    const dstr = new Date().toLocaleString(localeOf(),{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
    const contact=[val("#hcContact"),val("#hcPhone")].filter(Boolean).join(" · ");
    const rec={id:"pv"+Date.now(), from:val("#hcContact")||state.userName||"Feligresía", time:dstr, channel:"Pastoral de enfermos", to:"g10",
      title:"🏠 "+t("visitCom")+" · "+s,
      body:s+" · "+(val("#hcAddr")||"—")+" · "+(contact||"—")+(val("#hcNotes")?" · "+val("#hcNotes"):""), priv:"visita"};
    const done=()=>{ store.set("msgs.unread", true); state._homeVisitSent=t("sentOk"); renderHome(); setTimeout(()=>{ $("#sec-home-visit")?.scrollIntoView({behavior:"smooth"}); },80); };
    if(pubBoth(2, rec, done)) return;
    state.pastoralExtra.unshift({...rec, mine:true}); store.set("pastoral.extra", state.pastoralExtra); done(); }
  else if(a==="pastoral-del"){ if(!canEdit()) return; const id=el.dataset.id;
    if(Sync.online){ if(!Sync.isAdmin) return; srvOp(Sync.del(2, id), renderMore); }
    state.pastoralExtra=state.pastoralExtra.filter(r=>r.id!==id); store.set("pastoral.extra", state.pastoralExtra); renderMore(); }
  else if(a==="news-filter"){ state.newsFilter=el.dataset.c; renderMore(); }
  else if(a==="news-sec"){ state.newsOpen = state.newsOpen===el.dataset.id ? null : el.dataset.id; renderMore(); setTimeout(()=>{ $("#sec-noticias")?.scrollIntoView({behavior:"smooth"}); },60); }
  else if(a==="news-refresh"){ fetchLiveNews(true).catch(()=>{}); }
  else if(a==="news-add"){ if(!canEdit()) return; const c=$("#nwCat")?.value||"Diócesis", t2=val("#nwTitle"), x=val("#nwBody"); if(!t2||!x) return;
    const rec={id:"n"+Date.now(), cat:c, date:"", title:t2, body:x};
    if(pubBoth(5, rec, renderMore)) return;
    state.newsExtra.unshift(rec);
    store.set("news.extra", state.newsExtra); renderMore(); renderHome(); }
  else if(a==="builder-open"){ renderBuilderSheet(); openSheet("builderSheet"); }
  else if(a==="builder-toggle"){ const m=el.dataset.mod; state.modules[m]=!(state.modules[m]!==false);
    store.set("home.modules", state.modules); renderBuilderSheet(); renderHome(); }
  else if(a==="builder-move"){ const m=el.dataset.mod, d=+el.dataset.dir; const i=state.order.indexOf(m), j=i+d;
    if(j>=0&&j<state.order.length){ [state.order[i],state.order[j]]=[state.order[j],state.order[i]]; store.set("home.order", state.order); }
    renderBuilderSheet(); renderHome(); }
  else if(a==="builder-reset"){ state.modules={hero:true,actions:true,inspire:true,events:true,bulletin:true,giving:true};
    state.order=["hero","actions","inspire","events","bulletin","giving"];
    store.set("home.modules",state.modules); store.set("home.order",state.order); renderBuilderSheet(); renderHome(); }
  else if(a==="giving-amount"){ state.givingAmt=+el.dataset.amt; renderHome(); renderMore(); }
  else if(a==="give-donate"){
    const pid = el.dataset.id;
    const inp = $("#give-amt-"+pid);
    const amt = Math.max(1, Math.round(+((inp && inp.value) || state.givingAmt) || 0));
    const nm = ($("#giveName")?.value.trim()) || state.userName || "Feligresía";
    state.giving.name = nm;
    state.giving.gifts.unshift({ id: "g"+Date.now(), pid, amt, name: nm, date: new Date().toISOString(), status: "pending", credited: null, folio: "SC-"+Date.now().toString(36).toUpperCase().slice(-6) });
    saveGiving(); renderMore(); renderHome();
    window.open(OSV_FUNDS_URL, "_blank", "noopener");
    setTimeout(()=>{ $("#sec-donativos")?.scrollIntoView({ behavior:"smooth" }); }, 80);
  }
  else if(a==="give-credit"){
    const g = state.giving.gifts.find(x=>x.id===el.dataset.id); if(!g) return;
    g.status = "received"; g.credited = new Date().toISOString();
    saveGiving();
    if(Sync.online) srvOp(Sync.push(10, {id:g.id, pid:g.pid, amt:g.amt, name:g.name, date:g.date, folio:g.folio}), ()=>{ renderMore(); renderHome(); });
    renderMore(); renderHome();
  }
  else if(a==="give-del"){
    state.giving.gifts = state.giving.gifts.filter(x=>x.id!==el.dataset.id);
    saveGiving(); renderMore(); renderHome();
  }
  else if(a==="goal-edit"){ if(!canEdit()) return; state.goalOpen = state.goalOpen===el.dataset.id ? null : el.dataset.id; renderMore(); }
  else if(a==="goal-save"){ if(!canEdit()) return;
    const pid = el.dataset.id;
    const v = Math.round(+($("#goal-inp-"+pid)?.value) || 0);
    if(v > 0){ if(pubBoth(11, {id:pid, goal:v}, renderMore)){ state.goalOpen=null; return; } state.giving.goals[pid] = v; saveGiving(); }
    state.goalOpen = null; renderMore();
  }
  else if(a==="upd-add"){ if(!canEdit()) return;
    const pid = el.dataset.id;
    const tx = ($("#upd-"+pid)?.value || "").trim(); if(!tx) return;
    const dstr = new Date().toLocaleString(localeOf(), { day:"numeric", month:"short" });
    const rec10={id:"u"+Date.now(), pid, d:dstr, t:tx};
    if(pubBoth(10, rec10, renderMore)) return;
    (state.giving.updates[pid] = state.giving.updates[pid] || []).push({ d: dstr, t: tx, mine: true });
    saveGiving(); renderMore();
  }
  else if(a==="chapel-msg-save"){ if(!canEdit()) return;
    const tx = (val("#chapel-msg-inp") || "").trim();
    if(!tx){ state._chapelMsg = t("chapelMsgPh"); renderMore(); return; }
    const now = new Date();
    const id = "cm-" + now.getFullYear() + String(now.getMonth() + 1).padStart(2, "0");
    const dstr = now.toLocaleDateString(localeOf(), { month: "long", year: "numeric" });
    state.giving.monthly = { id, d: dstr, t: tx }; saveGiving();
    state._chapelMsg = "";
    if(Sync.online){ srvOp(Sync.push(10, { id, pid: "blessed-sacrament", d: dstr, t: tx, monthly: 1 }), renderMore); return; }
    renderMore();
  }
  else if(a==="chapel-msg-del"){ if(!canEdit()) return; const id = el.dataset.id;
    if(state.giving.monthly && state.giving.monthly.id === id) state.giving.monthly = null;
    state.giving.updates["blessed-sacrament"] = (state.giving.updates["blessed-sacrament"] || []).filter(u=>!u.monthly);
    saveGiving();
    if(Sync.online){ if(!Sync.isAdmin) { renderMore(); return; } srvOp(Sync.del(10, id), renderMore); return; }
    renderMore();
  }
  else if(a==="chapel-photo-add"){ if(!canEdit()) return;
    const f = $("#chapel-photo-file")?.files?.[0];
    const cap = (val("#chapel-photo-cap") || "").trim();
    if(!f || !cap){ state._chapelMsg = t("chapelNeedPh"); renderMore(); return; }
    (async()=>{ el.disabled = true; const old = el.textContent; el.textContent = t("chapelUploading");
      try{
        const r = await root.uploadPlugin(f); const u = r && r.url; if(!u) throw new Error("upload");
        const dstr = new Date().toLocaleDateString(localeOf(), { day: "numeric", month: "short", year: "numeric" });
        const rec = { id: "ph" + Date.now(), pid: "blessed-sacrament", d: dstr, t: cap, photo: u };
        (state.giving.updates["blessed-sacrament"] = state.giving.updates["blessed-sacrament"] || []).push({ d: dstr, t: cap, photo: u, mine: true });
        saveGiving(); state._chapelMsg = "";
        el.disabled = false; el.textContent = old;
        if(Sync.online){ srvOp(Sync.push(10, rec), renderMore); return; }
        renderMore();
      }catch(err){ el.disabled = false; el.textContent = old; state._chapelMsg = t("chapelNeedPh"); renderMore(); } })(); }
  else if(a==="chapel-photo-del"){ if(!canEdit()) return;
    const id = el.dataset.id, url = el.dataset.url;
    state.giving.updates["blessed-sacrament"] = (state.giving.updates["blessed-sacrament"] || []).filter(u=>u.photo !== url);
    saveGiving();
    if(Sync.online){ if(!Sync.isAdmin || !id) { renderMore(); return; } srvOp(Sync.del(10, id), renderMore); return; }
    renderMore();
  }
  else if(a==="fiesta-dismiss"){ if(el.classList.contains("fiestaOverlay") && e.target.closest(".fiestaModal")) return; const id = el.dataset.id; try{ if(id) sessionStorage.setItem("pastoral.fiesta.seen." + id, "1"); }catch(e2){} if(state._fiestaOpen === id) state._fiestaOpen = null; state._fiestaFull = null; state._fiestaEsId = null; renderHome(); }
  else if(a==="fiesta-leer"){ state._fiestaFull = el.dataset.id; renderHome(); }
  else if(a==="fiesta-oracion"){ state._fiestaOpen = el.dataset.id; renderHome(); }
  else if(a==="fiesta-cerrar"){ if(el.classList.contains("fiestaOverlay") && e.target.closest(".fiestaModal")) return; state._fiestaOpen = null; renderHome(); }
  else if(a==="fiesta-toggle-es"){ const id = String(el.dataset.id || ""); state._fiestaEsId = (state._fiestaEsId === id) ? null : id; renderHome(); }
  else if(a==="fiesta-escuchar"){
    const fp = PastoralPub.get(el.dataset.id); if(!fp) return;
    const id = String(fp.id || "");
    const showEs = state._fiestaEsId === id;
    // Si el aviso se muestra en inglés, se escucha en inglés (voz en-US);
    // si se pidió el original, se escucha en español.
    if(!showEs){
      const tEn = fiestaEnGet(fp.titulo), mEn = fiestaEnGet(fp.mensaje), oEn = fiestaEnGet(fp.oracion_hogar);
      const txt = ((tEn || fp.titulo) ? (tEn || fp.titulo) + ". " : "") + (oEn || mEn || fp.oracion_hogar || fp.mensaje || "");
      if(oEn || tEn || mEn){
        try{
          stopSpeak();
          const u = new SpeechSynthesisUtterance(txt);
          u.lang = "en-US"; u.rate = 0.95;
          try{ const vs = speechSynthesis.getVoices().find(v=>v.lang && v.lang.toLowerCase().startsWith("en")); if(vs) u.voice = vs; }catch(e){}
          u.onend = () => { state.speaking = false; }; u.onerror = () => { state.speaking = false; };
          speechSynthesis.speak(u); state.speaking = true;
        }catch{}
        return;
      }
    }
    if(fp && (fp.oracion_hogar || fp.mensaje)) speak(((fp.titulo ? fp.titulo + ". " : "") + (fp.oracion_hogar || fp.mensaje)));
  }
  else if(a==="bell"){ stopSpeak(); state.tab="more"; render(); setTimeout(()=>$("#sec-pastoral")?.scrollIntoView({behavior:"smooth"}),80); store.set("msgs.unread", false); renderTop(); }
});

setFavicon();
try{ // enlace de invitación: #i=CODIGO&n=Nombre → prellena la puerta de entrada
  const hq = new URLSearchParams(String(window.location.hash || "").replace(/^#/, ""));
  const ic = (hq.get("i") || "").trim(), inm = (hq.get("n") || "").trim();
  if(ic){ state.pendingInvite = { code: ic, name: inm }; state.gateMode = "invite"; }
  if(hq.get("visita") !== null || hq.get("guest") !== null){ // enlace del boletín: entra sin invitación
    state.visitor = true; try{ store.set("visitor.ok", true); }catch{}
    try{ history.replaceState(null, "", window.location.pathname + window.location.search); }catch{}
  }
}catch{}
loadNewsCache();
render();
ensureLiveNews();
refreshGCal();
Sync.connect();
setTimeout(fireAutoAlert, 2000);
