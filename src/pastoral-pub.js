// Cartas pastorales programadas + fiestas de portada (Estudio pastoral).
//
// Fuente de verdad: Supabase `publicaciones_pastorales` (ver
// `src/cloud/supabase-schema.sql`) cuando `src/cloud-config.js` está
// configurado. Respaldo SIEMPRE en localStorage (`pastoral.cache.v1`),
// así la portada funciona offline y sin Supabase.
//
// La app (`src/app.js`) solo LEE: `activeFiesta()` / `activeCartas()`.
// El editor (`src/estudio.html`) escribe con `save()` / `remove()`.
// La protección de escritura es la sesión de admin (hash ADMIN_SHA256),
// verificada en el editor antes de llamar aquí.
//
// cloud-config.js puede faltar (ZIP viejo): CLOUD queda null y todo
// trabaja en modo local, sin romperse.
var CLOUD = null;
try { CLOUD = (await import("./cloud-config.js")).CLOUD || null; } catch(e) { CLOUD = null; }

const TABLE = "publicaciones_pastorales";
const CACHE_KEY = "pastoral.cache.v1";

export const TIPOS = { carta: "carta", fiesta: "fiesta_portada" };
export const TEMAS = ["navidad", "cuaresma", "pascua", "patronal", "ordinario"];
export const TEMA_EMOJI = { navidad: "🎄", cuaresma: "✝️", pascua: "🌅", patronal: "⛪", ordinario: "✠" };

function pad2(n){ return String(n).padStart(2, "0"); }
export function todayStr(d){
  const t = d instanceof Date ? d : new Date();
  return t.getFullYear() + "-" + pad2(t.getMonth() + 1) + "-" + pad2(t.getDate());
}
function okDate(s){ return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s); }

// ¿Visible hoy en portada? (misma regla en app y estudio)
export function pubIsActive(p, today){
  if(!p || p.activo === false) return false;
  const t = today || todayStr();
  if(!okDate(p.fecha_inicio) || !okDate(p.fecha_fin)) return false;
  return p.fecha_inicio <= t && t <= p.fecha_fin;
}
// 🟢 Publicada ahora · ⏳ Programada · ⚪ Finalizada · ⏸️ Pausada
export function pubStatus(p, today){
  if(!p) return "ended";
  if(p.activo === false) return "paused";
  const t = today || todayStr();
  if(!okDate(p.fecha_inicio) || !okDate(p.fecha_fin)) return "ended";
  if(t < p.fecha_inicio) return "scheduled";
  if(t > p.fecha_fin) return "ended";
  return "live";
}

function cleanPub(p){
  const o = (p && typeof p === "object") ? p : {};
  const tipo = o.tipo === "fiesta_portada" ? "fiesta_portada" : "carta";
  const tema = TEMAS.includes(o.tema_visual) ? o.tema_visual : "ordinario";
  return {
    id: String(o.id || ""),
    tipo, tema_visual: tema,
    titulo: String(o.titulo || "").slice(0, 160),
    subtitulo: String(o.subtitulo || "").slice(0, 220),
    mensaje: String(o.mensaje || "").slice(0, 6000),
    oracion_hogar: String(o.oracion_hogar || "").slice(0, 4000),
    fecha_inicio: String(o.fecha_inicio || ""),
    fecha_fin: String(o.fecha_fin || ""),
    activo: o.activo !== false
  };
}
function checkPub(p){
  if(!p.titulo.trim()) return "Falta el título.";
  if(!p.mensaje.trim()) return "Falta el texto.";
  if(!okDate(p.fecha_inicio) || !okDate(p.fecha_fin)) return "Fechas inválidas (AAAA-MM-DD).";
  if(p.fecha_fin < p.fecha_inicio) return "La fecha final es anterior a la inicial.";
  return "";
}
function newId(){
  try { if(typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID(); } catch(e){}
  return "local-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e9).toString(36);
}
function readCache(){
  try {
    const a = JSON.parse(localStorage.getItem(CACHE_KEY) || "[]");
    return Array.isArray(a) ? a.map(cleanPub).filter(p => p.id) : [];
  } catch(e){ return []; }
}
function writeCache(list){
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(list)); } catch(e){}
}

export const PastoralPub = {
  list: readCache(), ready: false, error: "", onChange: null, _client: null,
  get(id){ return this.list.find(p => p.id === String(id)) || null; },
  all(){ return this.list.slice().sort((a, b) => String(a.fecha_inicio).localeCompare(String(b.fecha_inicio))); },
  activeFiesta(today){
    const t = today || todayStr();
    const fs = this.list.filter(p => p.tipo === "fiesta_portada" && pubIsActive(p, t));
    fs.sort((a, b) => String(b.fecha_inicio).localeCompare(String(a.fecha_inicio)));
    return fs[0] || null;
  },
  activeCartas(today){
    const t = today || todayStr();
    return this.list.filter(p => p.tipo === "carta" && pubIsActive(p, t))
      .sort((a, b) => String(a.fecha_inicio).localeCompare(String(b.fecha_inicio)));
  },
  cloudOn(){
    try {
      return !!(CLOUD && CLOUD.SUPABASE_URL && String(CLOUD.SUPABASE_URL).indexOf("https://") === 0
        && CLOUD.SUPABASE_ANON_KEY && CLOUD.SUPABASE_ANON_KEY.length > 20);
    } catch(e){ return false; }
  },
  _notify(){ try { if(this.onChange) this.onChange(); } catch(e){} },
  async load(){
    if(!this.cloudOn()){ this.ready = true; return; }
    try {
      if(!this._client){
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
      }
      const res = await this._client.from(TABLE).select("*").order("fecha_inicio", { ascending: true }).limit(300);
      if(res.error) throw res.error;
      const rows = (res.data || []).map(cleanPub).filter(p => p.id);
      // La nube manda; lo local no publicado se conserva (ids local-*).
      const cloudIds = new Set(rows.map(p => p.id));
      const onlyLocal = this.list.filter(p => p.id.indexOf("local-") === 0 && !cloudIds.has(p.id));
      this.list = rows.concat(onlyLocal);
      writeCache(this.list);
      this.ready = true;
      this._notify();
      try {
        this._client.channel("pastoral-pub")
          .on("postgres_changes", { event: "*", schema: "public", table: TABLE }, () => {
            clearTimeout(this._rt);
            this._rt = setTimeout(() => this.load().catch(() => {}), 1200);
          })
          .subscribe();
      } catch(e){}
    } catch(e){
      this.error = String((e && e.message) || e);
      this.ready = true;
    }
  },
  // Guarda (crear o actualizar). El editor ya verificó la sesión de admin.
  async save(input){
    const p = cleanPub(input || {});
    if(!p.id) p.id = newId();
    const err = checkPub(p);
    if(err) throw new Error(err);
    const i = this.list.findIndex(x => x.id === p.id);
    if(i >= 0) this.list[i] = p; else this.list.push(p);
    writeCache(this.list);
    this._notify();
    if(this.cloudOn()){
      try {
        if(!this._client){
          const mod = await import("https://esm.sh/@supabase/supabase-js@2");
          this._client = mod.createClient(CLOUD.SUPABASE_URL, CLOUD.SUPABASE_ANON_KEY);
        }
        const row = Object.assign({}, p, { creado_en: undefined });
        delete row.creado_en;
        const res = await this._client.from(TABLE).upsert(row, { onConflict: "id" });
        if(res.error) throw new Error("srv");
      } catch(e){
        // Sin red: queda guardado en este dispositivo y se reintenta al recargar.
        this.error = String((e && e.message) || e);
      }
    }
    return { ok: 1, id: p.id };
  },
  async remove(id){
    const sid = String(id || "");
    this.list = this.list.filter(p => p.id !== sid);
    writeCache(this.list);
    this._notify();
    if(this.cloudOn() && sid.indexOf("local-") !== 0){
      try {
        if(!this._client){
          const mod = await import("https://esm.sh/@supabase/supabase-js@2");
          this._client = mod.createClient(CLOUD.SUPABASE_URL, CLOUD.SUPABASE_ANON_KEY);
        }
        await this._client.from(TABLE).delete().eq("id", sid);
      } catch(e){}
    }
    return { ok: 1 };
  }
};
