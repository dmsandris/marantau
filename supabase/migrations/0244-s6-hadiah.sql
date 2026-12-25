-- =====================================================================
-- 0244 · Hadiah tamat S6
--   1. Set Kedai "Asgardian Guard" (5 rupa, tidak dijual). Diberikan saat langkah 75 selesai. Selama belum dimiliki, set ini tidak ada di daftar Kedai pemain itu.
--   2. Enam mini game terbuka di enam pulau sesudah tamat (langkah 75). Kemenangan pertama tiap permainan tiap hari (WIB) = S6MgOli Oli Hitam.
--      Palka penuh: oli dititipkan (data.oli_titip) dan diserahkan saat kartu permainan dibuka lagi dengan palka lapang. Tanpa gold, tanpa jeda gagal.
--      Sumur: satu kata per hari, sama untuk semua kapten (kode 'harian' -> 'hYYYYMMDD').
--   Pembungkus (akhiran _s6k): s6_tuntas, s6_mg_izin, s6_mg_menang, s6_jeda_pasang, s6_sumur_act, s6_sumur_kata, s6_sumur_efek, kd_req_ok, kd_list, kd_rupa_view, kd_set_name, kd_set_info, api_s6. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S6MgOli', '1') on conflict (key) do nothing;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
select x.id, 'rupa', x.slot, 'asgardian_guard', x.name, 'legenda', 0, null, x.info, 'Raja Odinsyah', '{"s6":true,"hint":"Belum terbuka."}'::jsonb, true, true, x.sort
  from (values
  ('lambung_benteng_putih', 'lambung', 'Benteng Putih', 'Pelat putih gading bersusun dengan bingkai emas dan tameng berjajar. Dulu hanya untuk pengawal istana.', 560),
  ('layar_sutra_gading', 'layar', 'Sutra Gading', 'Sutra putih berpinggiran emas, dengan satu perisai di tengahnya.', 561),
  ('panji_perisai_pengawal', 'panji', 'Perisai Pengawal', 'Panji putih pendek dan kaku, bertiang emas.', 562),
  ('jejak_alur_emas', 'jejak', 'Alur Emas', 'Dua garis emas tipis yang tenang di air, lalu hilang.', 563),
  ('datang_gerbang_terbuka', 'kedatangan', 'Gerbang Terbuka', 'Dua daun gerbang emas membuka di atas dermaga saat kapalmu masuk.', 564)
  ) as x(id, slot, name, info, sort)
on conflict (id) do update set rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity, price = excluded.price, info = excluded.info,
  tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive, active = excluded.active, sort = excluded.sort;

create table if not exists game.s6_harian (
  player_id uuid not null references game.players(player_id) on update cascade on delete cascade,
  hari      date not null,
  jenis     text not null,
  oli       int not null default 0,
  created_at timestamptz not null default now(),
  primary key (player_id, hari, jenis)
);
alter table game.s6_harian enable row level security;
revoke all on game.s6_harian from public, anon, authenticated;

do $$
begin
  drop function if exists game.s6_tuntas_s6k(uuid, int, jsonb);          alter function game.s6_tuntas(uuid, int, jsonb) rename to s6_tuntas_s6k;
  drop function if exists game.s6_mg_izin_s6k(uuid, text, text, int);    alter function game.s6_mg_izin(uuid, text, text, int) rename to s6_mg_izin_s6k;
  drop function if exists game.s6_mg_menang_s6k(uuid, game.mg_session);  alter function game.s6_mg_menang(uuid, game.mg_session) rename to s6_mg_menang_s6k;
  drop function if exists game.s6_jeda_pasang_s6k(uuid, text);           alter function game.s6_jeda_pasang(uuid, text) rename to s6_jeda_pasang_s6k;
  drop function if exists game.s6_sumur_act_s6k(uuid, text, text, text); alter function game.s6_sumur_act(uuid, text, text, text) rename to s6_sumur_act_s6k;
  drop function if exists game.s6_sumur_kata_s6k(uuid, text);            alter function game.s6_sumur_kata(uuid, text) rename to s6_sumur_kata_s6k;
  drop function if exists game.s6_sumur_efek_s6k(uuid, text);            alter function game.s6_sumur_efek(uuid, text) rename to s6_sumur_efek_s6k;
  drop function if exists game.kd_req_ok_s6k(uuid, text);                alter function game.kd_req_ok(uuid, text) rename to kd_req_ok_s6k;
  drop function if exists game.kd_list_s6k(uuid);                        alter function game.kd_list(uuid) rename to kd_list_s6k;
  drop function if exists game.kd_rupa_view_s6k(uuid);                   alter function game.kd_rupa_view(uuid) rename to kd_rupa_view_s6k;
  drop function if exists game.kd_set_name_s6k(text);                    alter function game.kd_set_name(text) rename to kd_set_name_s6k;
  drop function if exists game.kd_set_info_s6k(text);                    alter function game.kd_set_info(text) rename to kd_set_info_s6k;
  drop function if exists game.api_s6_s6k(jsonb);                        alter function public.api_s6(jsonb) rename to api_s6_s6k; alter function public.api_s6_s6k(jsonb) set schema game;
end $$;

-- ---------------------------------------------------------------------
-- 1. Set Asgardian Guard
-- ---------------------------------------------------------------------
create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$ select case p_set when 'asgardian_guard' then 'Set Asgardian Guard' else game.kd_set_name_s6k(p_set) end $$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$ select case p_set when 'asgardian_guard' then 'Penjaga Gerbang: kilaunya menyapu seluruh kapal sekaligus, dan bingkai emasnya menghangat saat malam.' else game.kd_set_info_s6k(p_set) end $$;

create or replace function game.kd_req_ok(p_pid uuid, p_id text) returns boolean
language plpgsql stable as $$
begin
  if exists (select 1 from game.kd_items i where i.id = p_id and coalesce(i.req ? 's6', false)) then return game.kd_qty(p_pid, p_id) > 0; end if;
  return game.kd_req_ok_s6k(p_pid, p_id);
end $$;

-- belum dimiliki = tidak ada sama sekali di Kedai (daftar barang maupun daftar set)
create or replace function game.kd_list(p_pid uuid) returns jsonb
language plpgsql as $$
declare v jsonb := game.kd_list_s6k(p_pid);
begin
  if jsonb_typeof(v -> 'items') is distinct from 'array' then return v; end if;
  return v || jsonb_build_object('items', (select coalesce(jsonb_agg(x order by n), '[]'::jsonb) from jsonb_array_elements(v -> 'items') with ordinality t(x, n)
    where not coalesce((x -> 'req') ? 's6', false) or coalesce((x ->> 'qty')::int, 0) > 0));
end $$;
create or replace function game.kd_rupa_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.kd_rupa_view_s6k(p_pid);
begin
  if jsonb_typeof(v -> 'sets') is distinct from 'array' then return v; end if;
  return v || jsonb_build_object('sets', (select coalesce(jsonb_agg(z order by n), '[]'::jsonb) from jsonb_array_elements(v -> 'sets') with ordinality t(z, n)
    where z ->> 'id' <> 'asgardian_guard' or coalesce((z ->> 'owned')::int, 0) > 0));
end $$;

create or replace function game.s6_set_beri(p_pid uuid) returns void
language sql as $$ select game.kd_grant(p_pid, i.id, 1, 's6') from game.kd_items i where i.set_id = 'asgardian_guard' $$;

create or replace function game.s6_tuntas(p_pid uuid, p_n int, p_tambah jsonb) returns jsonb
language plpgsql as $$
declare r jsonb := game.s6_tuntas_s6k(p_pid, p_n, p_tambah);
begin
  if p_n = 75 then perform game.s6_set_beri(p_pid); end if;
  return r;
end $$;

-- ---------------------------------------------------------------------
-- 2. Permainan harian
-- ---------------------------------------------------------------------
create or replace function game.s6_hari() returns date
language sql stable as $$ select (now() at time zone 'Asia/Jakarta')::date $$;
create or replace function game.s6_main_daftar() returns jsonb
language sql immutable as $$ select '{"tupai":["s5_p1","deret"],"batu":["s5_p2","biasa"],"tali":["s5_p3","biasa"],"kadet":["s5_p4","biasa"],"pesta":["s5_p5","biasa"],"sumur":["s5_p6","harian"]}'::jsonb $$;

create or replace function game.s6_main_izin(p_pid uuid, p_jenis text, p_preset text) returns text
language plpgsql stable as $$
declare d jsonb := game.s6_main_daftar() -> p_jenis;
begin
  if d is null or d ->> 1 is distinct from p_preset or game.s6_step(p_pid) < 75 or not game.s6_boleh(p_pid) then return 'Belum ada yang menunggu di sini, Kapten.'; end if;
  return game.s6_di_tempat(p_pid, jsonb_build_object('c', d ->> 0));
end $$;

create or replace function game.s6_oli_beri(p_pid uuid, p_n int) returns int   -- masuk palka sejauh muat; hasilnya jumlah yang masuk
language plpgsql as $$
declare v_muat numeric := coalesce((select size from game.commodities where id = 'oli_hitam'), 1); v int;
begin
  v := least(p_n, greatest(0, floor(game.cargo_free(p_pid) / greatest(v_muat, 0.01)))::int);
  if v > 0 then perform game.adjust_inventory(p_pid, 'oli_hitam', v); end if;
  return coalesce(v, 0);
end $$;

create or replace function game.s6_main_menang(p_pid uuid, p_jenis text) returns jsonb
language plpgsql as $$
declare v_n int := greatest(0, game.cfg_num('S6MgOli', 1))::int; v_masuk int;
begin
  insert into game.s6_harian(player_id, hari, jenis, oli) values (p_pid, game.s6_hari(), p_jenis, v_n) on conflict do nothing;
  if not found or v_n = 0 then return '{"harian":true,"oli":0}'::jsonb; end if;
  v_masuk := game.s6_oli_beri(p_pid, v_n);
  if v_masuk < v_n then
    update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('oli_titip', coalesce((data ->> 'oli_titip')::int, 0) + v_n - v_masuk), updated_at = now() where player_id = p_pid and quest_id = 's6';
  end if;
  perform game.log(p_pid, 'Hadiah permainan di seberang: ' || v_n || ' Oli Hitam' || case when v_masuk < v_n then ' (dititipkan, palka penuh).' else '.' end);
  return jsonb_build_object('harian', true, 'oli', v_n, 'titip', v_masuk < v_n);
end $$;

create or replace function game.s6_main_status(p_pid uuid) returns jsonb   -- membuka kartu permainan: titipan diserahkan lebih dulu bila palka sudah lapang
language plpgsql as $$
declare v_t int; v_m int := 0;
begin
  select coalesce((data ->> 'oli_titip')::int, 0) into v_t from game.player_quests where player_id = p_pid and quest_id = 's6' for update;
  if v_t > 0 and not game.in_transit(p_pid) then
    v_m := game.s6_oli_beri(p_pid, v_t);
    if v_m > 0 then
      update game.player_quests set data = data || jsonb_build_object('oli_titip', v_t - v_m), updated_at = now() where player_id = p_pid and quest_id = 's6';
      perform game.log(p_pid, 'Titipan ' || v_m || ' Oli Hitam masuk palka.');
    end if;
  end if;
  return jsonb_build_object('oli', greatest(0, game.cfg_num('S6MgOli', 1))::int, 'titip', coalesce(v_t, 0) - v_m, 'serah', v_m,
    'sudah', (select coalesce(jsonb_agg(jenis order by jenis), '[]'::jsonb) from game.s6_harian where player_id = p_pid and hari = game.s6_hari()));
end $$;

create or replace function game.s6_mg_izin(p_pid uuid, p_kind text, p_preset text, p_step int) returns text
language plpgsql stable as $$
begin
  if p_step is null and game.s6_step(p_pid) >= 75 then return game.s6_main_izin(p_pid, p_kind, p_preset); end if;
  return game.s6_mg_izin_s6k(p_pid, p_kind, p_preset, p_step);
end $$;
create or replace function game.s6_mg_menang(p_pid uuid, p_s game.mg_session) returns jsonb
language plpgsql as $$
begin
  if p_s.step_ref is null and game.s6_step(p_pid) >= 75 and game.s6_main_daftar() ? p_s.kind then return game.s6_main_menang(p_pid, p_s.kind); end if;
  return game.s6_mg_menang_s6k(p_pid, p_s);
end $$;
create or replace function game.s6_jeda_pasang(p_pid uuid, p_kode text) returns int
language plpgsql as $$ begin if game.s6_step(p_pid) >= 75 then return 0; end if; return game.s6_jeda_pasang_s6k(p_pid, p_kode); end $$;

create or replace function game.s6_kata_harian(p_hari date) returns text   -- berputar melewati seluruh bank sebelum ada yang terulang
language sql immutable as $$
  select b[1 + ((p_hari - date '2026-01-01') % cardinality(b) + cardinality(b)) % cardinality(b)]
    from (select array_agg(k order by md5('sumur' || k)) b from unnest(game.s6_sumur_bank()) k where length(k) = 5) t
$$;
create or replace function game.s6_sumur_kata(p_pid uuid, p_kode text) returns text
language plpgsql volatile as $$
begin
  if p_kode ~ '^h[0-9]{8}$' then
    if p_kode is distinct from 'h' || to_char(game.s6_hari(), 'YYYYMMDD') or game.s6_main_izin(p_pid, 'sumur', 'harian') is not null then return null; end if;
    return game.s6_kata_harian(game.s6_hari());
  end if;
  return game.s6_sumur_kata_s6k(p_pid, p_kode);
end $$;
create or replace function game.s6_sumur_efek(p_pid uuid, p_kode text) returns jsonb
language plpgsql as $$
begin
  if p_kode ~ '^h[0-9]{8}$' then return game.s6_main_menang(p_pid, 'sumur'); end if;
  return game.s6_sumur_efek_s6k(p_pid, p_kode);
end $$;
create or replace function game.s6_sumur_act(p_pid uuid, p_act text, p_kode text, p_tebak text) returns jsonb
language plpgsql as $$
declare w text;
begin
  if p_kode = 'harian' then
    w := game.s6_main_izin(p_pid, 'sumur', 'harian'); if w is not null then raise exception '%', w; end if;
    p_kode := 'h' || to_char(game.s6_hari(), 'YYYYMMDD');
    delete from game.s6_sumur where player_id = p_pid and kode ~ '^h[0-9]{8}$' and kode < p_kode;   -- sumur kemarin sudah kering
  end if;
  return game.s6_sumur_act_s6k(p_pid, p_act, p_kode, p_tebak);
end $$;

create or replace function public.api_s6(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); r jsonb;
begin
  if lower(coalesce(game.arg(a, 0), '')) = 'main' then
    if v_pid is null or game.s6_step(v_pid) < 75 then raise exception 'Aksi tidak dikenal.'; end if;
    return game.s6_main_status(v_pid);
  end if;
  r := game.api_s6_s6k(a);
  if coalesce((r ->> 'pulang')::boolean, false) then r := r || '{"rupa":true}'::jsonb; end if;   -- kartu penutup menyebut set yang baru diterima
  return r;
end $$;
select game.expose('api_s6');

-- yang sudah tamat sebelum migrasi ini
select game.s6_set_beri(player_id) from game.player_quests where quest_id = 's6' and step >= 75 and coalesce((data ->> 'tamat')::boolean, false);

revoke all on function game.s6_tuntas_s6k(uuid, int, jsonb), game.s6_mg_izin_s6k(uuid, text, text, int), game.s6_mg_menang_s6k(uuid, game.mg_session), game.s6_jeda_pasang_s6k(uuid, text), game.s6_sumur_act_s6k(uuid, text, text, text),
  game.s6_sumur_kata_s6k(uuid, text), game.s6_sumur_efek_s6k(uuid, text), game.kd_req_ok_s6k(uuid, text), game.kd_list_s6k(uuid), game.kd_rupa_view_s6k(uuid), game.kd_set_name_s6k(text), game.kd_set_info_s6k(text), game.api_s6_s6k(jsonb),
  game.s6_tuntas(uuid, int, jsonb), game.s6_mg_izin(uuid, text, text, int), game.s6_mg_menang(uuid, game.mg_session), game.s6_jeda_pasang(uuid, text), game.s6_sumur_act(uuid, text, text, text), game.s6_sumur_kata(uuid, text), game.s6_sumur_efek(uuid, text),
  game.kd_req_ok(uuid, text), game.kd_list(uuid), game.kd_rupa_view(uuid), game.s6_set_beri(uuid), game.s6_hari(), game.s6_main_daftar(), game.s6_main_izin(uuid, text, text), game.s6_oli_beri(uuid, int), game.s6_main_menang(uuid, text), game.s6_main_status(uuid), game.s6_kata_harian(date)
  from public, anon, authenticated;
