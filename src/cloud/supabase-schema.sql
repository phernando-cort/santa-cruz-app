-- Santa Cruz · backend compartido (Supabase) — esquema mínimo.
-- Ejecutar UNA vez en Supabase → SQL Editor → New query → Run.
--
-- Modelo: UNA tabla para las 16 colecciones de la app
-- (0 bulletins, 1 documents, 2 messages, 3 intenciones, 4 directory, 5 news,
--  6 ministry, 7 parishPrayers, 8 cantos, 9 videos, 10 givingUpdates,
--  11 givingGoals, 12 muro, 13 config, 14 editors, 15 users).
-- Clave primaria (c, par, rid) = (colección, parroquia, id del registro).

create table if not exists public.parish_records (
  c          integer not null,
  par        text    not null default '',
  rid        text    not null,
  body       jsonb   not null default '{}'::jsonb,
  ts         bigint  not null default 0,
  updated_at timestamptz not null default now(),
  primary key (c, par, rid)
);

create index if not exists idx_parish_records_par_ts
  on public.parish_records (c, par, ts desc);

-- Para recibir DELETE por Realtime con el registro completo:
alter table public.parish_records replica identity full;

-- Lectura/escritura pública (demo parroquial, igual que el servidor Perchance):
-- cualquiera puede leer y publicar; el borrado y la gestión de cuentas
-- se controlan en el cliente (solo admin/editores ven los botones).
-- Si quieres endurecerlo (p.ej. solo admin borra), pide el modo estricto.
alter table public.parish_records enable row level security;

drop policy if exists "public read"   on public.parish_records;
drop policy if exists "public insert" on public.parish_records;
drop policy if exists "public update" on public.parish_records;
drop policy if exists "public delete" on public.parish_records;

create policy "public read"   on public.parish_records for select using (true);
create policy "public insert" on public.parish_records for insert with check (true);
create policy "public update" on public.parish_records for update using (true) with check (true);
create policy "public delete" on public.parish_records for delete using (true);

-- Activar Realtime en esta tabla (si ya está añadida, esta línea da aviso y no pasa nada):
do $$
begin
  begin
    execute 'alter publication supabase_realtime add table public.parish_records';
  exception when duplicate_object then
    null;
  end;
end $$;

-- ============================================================
-- Contenidos editables del sitio (para que el editor corrija todo).
-- Ejecutar también UNA vez (si ya ejecutaste la parte de arriba, pega
-- solo desde aquí). Clave -> JSON. RLS pública (modelo demo parroquial).
-- ============================================================
create table if not exists public.site_content (
  key        text    not null primary key,
  body       jsonb   not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;

drop policy if exists "public read"   on public.site_content;
drop policy if exists "public insert" on public.site_content;
drop policy if exists "public update" on public.site_content;
drop policy if exists "public delete" on public.site_content;

create policy "public read"   on public.site_content for select using (true);
create policy "public insert" on public.site_content for insert with check (true);
create policy "public update" on public.site_content for update using (true) with check (true);
create policy "public delete" on public.site_content for delete using (true);

alter table public.site_content replica identity full;

do $$
begin
  begin
    execute 'alter publication supabase_realtime add table public.site_content';
  exception when duplicate_object then
    null;
  end;
end $$;

-- ============================================================
-- Cartas pastorales programadas + fiestas de portada (Estudio).
-- Ejecutar UNA vez (pega solo desde aquí si ya ejecutaste lo de arriba).
-- Tabla: `publicaciones_pastorales` — la app muestra en portada las que
-- estén activas y con fecha de hoy entre fecha_inicio y fecha_fin.
-- RLS pública de lectura (igual que parish_records/site_content, modelo
-- demo parroquial): cualquiera lee; la escritura queda protegida en el
-- cliente por el hash de administrador (ADMIN_SHA256 en
-- src/cloud-config.js): solo `src/estudio.html` y `src/admin.html` con
-- sesión de admin publican. Respaldo offline: localStorage.
-- ============================================================
create table if not exists public.publicaciones_pastorales (
  id            uuid        not null primary key default gen_random_uuid(),
  tipo          text        not null check (tipo in ('carta', 'fiesta_portada')),
  titulo        text        not null,
  subtitulo     text        not null default '',
  mensaje       text        not null default '',
  oracion_hogar text        not null default '',
  tema_visual   text        not null default 'ordinario'
    check (tema_visual in ('navidad', 'cuaresma', 'pascua', 'patronal', 'ordinario')),
  fecha_inicio  date        not null,
  fecha_fin     date        not null check (fecha_fin >= fecha_inicio),
  activo        boolean     not null default true,
  creado_en     timestamptz not null default now()
);

create index if not exists idx_pubpast_tipo_fechas
  on public.publicaciones_pastorales (tipo, activo, fecha_inicio, fecha_fin);

alter table public.publicaciones_pastorales enable row level security;

drop policy if exists "public read"   on public.publicaciones_pastorales;
drop policy if exists "public insert" on public.publicaciones_pastorales;
drop policy if exists "public update" on public.publicaciones_pastorales;
drop policy if exists "public delete" on public.publicaciones_pastorales;

create policy "public read"   on public.publicaciones_pastorales for select using (true);
create policy "public insert" on public.publicaciones_pastorales for insert with check (true);
create policy "public update" on public.publicaciones_pastorales for update using (true) with check (true);
create policy "public delete" on public.publicaciones_pastorales for delete using (true);

alter table public.publicaciones_pastorales replica identity full;

do $$
begin
  begin
    execute 'alter publication supabase_realtime add table public.publicaciones_pastorales';
  exception when duplicate_object then
    null;
  end;
end $$;

-- ============================================================
-- Visitas diarias de la app (estadísticas del administrador).
-- Ejecutar UNA vez (pega solo desde aquí si ya ejecutaste lo de arriba).
-- Una fila = un dispositivo abrió la app ese día (fecha + id anónimo del
-- teléfono; nada personal). La app hace upsert sola al abrirse; el panel
-- de Administración (Más → 🔐) cuenta filas por fecha.
-- RLS: lectura y registro públicos (modelo demo parroquial); sin update
-- ni delete por anon.
-- ============================================================
create table if not exists public.visitas_app (
  fecha          date        not null,
  dispositivo    text        not null,
  primera_vista  timestamptz not null default now(),
  primary key (fecha, dispositivo)
);

create index if not exists idx_visitas_fecha
  on public.visitas_app (fecha desc);

alter table public.visitas_app enable row level security;

drop policy if exists "public read"   on public.visitas_app;
drop policy if exists "public insert" on public.visitas_app;

create policy "public read"   on public.visitas_app for select using (true);
create policy "public insert" on public.visitas_app for insert with check (true);
