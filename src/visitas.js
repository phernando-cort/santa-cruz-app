// Visitas diarias de la app (¿cuántas personas la abren por día?) + récords.
//
// - SIEMPRE cuenta en este dispositivo (localStorage `visitas.local.v1`).
// - Si `src/cloud-config.js` está configurado, registra ADEMÁS una fila por
//   dispositivo y día en Supabase `visitas_app` (ver
//   `src/cloud/supabase-schema.sql`). Así el administrador ve TODOS los
//   teléfonos, no solo el suyo. Sin red o sin Supabase: solo lo local.
// - Privacidad: solo fecha + id anónimo del dispositivo. Nada personal.
//
// La app (`src/app.js`) llama `Visitas.logOpen()` una vez al arrancar y
// muestra el panel con `Visitas.panelData()`.

var CLOUD = null;
try { CLOUD = (await import("./cloud-config.js")).CLOUD || null; } catch(e) { CLOUD = null; }

const TABLE = "visitas_app";
const LOCAL_KEY = "visitas.local.v1";
const DEV_KEY = "visitas.device";
const DAYS_KEEP = 120;

function pad2(n){ return String(n).padStart(2, "0"); }
export function dayStr(d){
  const t = d instanceof Date ? d : new Date();
  return t.getFullYear() + "-" + pad2(t.getMonth() + 1) + "-" + pad2(t.getDate());
}
function daysAgo(n){
  const d = new Date(); d.setDate(d.getDate() - n);
  return dayStr(d);
}
function deviceId(){
  try {
    let id = localStorage.getItem(DEV_KEY);
    if(!id){
      if(typeof crypto !== "undefined" && crypto.randomUUID) id = crypto.randomUUID();
      else id = "d-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e9).toString(36);
      localStorage.setItem(DEV_KEY, id);
    }
    return id;
  } catch(e){ return "anon"; }
}
function readLocal(){
  try {
    const o = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
    return (o && typeof o === "object" && !Array.isArray(o)) ? o : {};
  } catch(e){ return {}; }
}
function writeLocal(o){
  try {
    const keys = Object.keys(o).sort();
    while(keys.length > DAYS_KEEP) delete o[keys.shift()];
    localStorage.setItem(LOCAL_KEY, JSON.stringify(o));
  } catch(e){}
}

export const Visitas = {
  cloud: { ready: false, loading: false, perDay: {}, error: "" },
  onChange: null,
  _client: null,
  _logged: "",
  cloudOn(){
    try {
      return !!(CLOUD && CLOUD.SUPABASE_URL && String(CLOUD.SUPABASE_URL).indexOf("https://") === 0
        && CLOUD.SUPABASE_ANON_KEY && CLOUD.SUPABASE_ANON_KEY.length > 20);
    } catch(e){ return false; }
  },
  // Una apertura: cuenta local + registra (fecha, dispositivo) en la nube.
  async logOpen(){
    const today = dayStr();
    try {
      const o = readLocal();
      o[today] = (parseInt(o[today], 10) || 0) + 1;
      writeLocal(o);
    } catch(e){}
    if(this._logged === today + "|" + deviceId()) return;
    this._logged = today + "|" + deviceId();
    if(!this.cloudOn()) return;
    try {
      const client = await this._sb();
      if(!client) return;
      await client.from(TABLE).upsert(
        { fecha: today, dispositivo: deviceId() },
        { onConflict: "fecha,dispositivo" }
      );
    } catch(e){}
  },
  async _sb(){
    if(!this.cloudOn()) return null;
    if(this._client) return this._client;
    try {
      const mod = await import("https://esm.sh/@supabase/supabase-js@2");
      const ctl = (u, o) => {
        try {
          const c = new AbortController(), t = setTimeout(() => { try { c.abort(); } catch(e){} }, 20000);
          return fetch(u, Object.assign({}, o, { signal: c.signal })).then(
            r => { clearTimeout(t); return r; },
            e => { clearTimeout(t); throw e; });
        } catch(e){ return fetch(u, o); }
      };
      this._client = mod.createClient(CLOUD.SUPABASE_URL, CLOUD.SUPABASE_ANON_KEY, { global: { fetch: ctl } });
      return this._client;
    } catch(e){ return null; }
  },
  // Lee los últimos 60 días de la nube (una fila = un dispositivo en un día).
  async load(){
    if(!this.cloudOn() || this.cloud.loading || this.cloud.ready) return;
    this.cloud.loading = true;
    try {
      const client = await this._sb();
      if(!client) throw new Error("no-cloud");
      const since = daysAgo(60);
      const res = await client.from(TABLE).select("fecha").gte("fecha", since).limit(10000);
      if(res.error) throw res.error;
      const perDay = {};
      for(const r of (res.data || [])){
        const f = String((r && r.fecha) || "").slice(0, 10);
        if(!/^\d{4}-\d{2}-\d{2}$/.test(f)) continue;
        perDay[f] = (perDay[f] || 0) + 1;
      }
      this.cloud.perDay = perDay;
      this.cloud.error = "";
      this.cloud.ready = true;
    } catch(e){
      this.cloud.error = String((e && e.message) || e || "");
      this.cloud.ready = true;
    }
    this.cloud.loading = false;
    try { if(this.onChange) this.onChange(); } catch(e){}
  },
  async refresh(){
    this.cloud.ready = false;
    this.cloud.loading = false;
    return this.load();
  },
  local(){
    const o = readLocal();
    const days = Object.keys(o).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
    let total = 0, best = null;
    for(const d of days){
      const n = parseInt(o[d], 10) || 0;
      total += n;
      if(!best || n > best.n) best = { d, n };
    }
    return { days, perDay: o, total, best, today: parseInt(o[dayStr()], 10) || 0 };
  },
  // Todo listo para pintar el panel del administrador.
  panelData(){
    const L = this.local();
    const perDay = Object.assign({}, this.cloud.perDay);
    const days = Object.keys(perDay).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
    let total = 0, best = null;
    for(const d of days){
      const n = perDay[d] || 0;
      total += n;
      if(!best || n > best.n) best = { d, n };
    }
    const last14 = days.slice(-14);
    const max14 = Math.max(1, ...last14.map(d => perDay[d] || 0));
    return {
      cloudOn: this.cloudOn(), cloudReady: this.cloud.ready, cloudError: this.cloud.error,
      perDay, days, total, best, last14, max14, local: L
    };
  }
};
