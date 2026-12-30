-- =====================================================================
-- 0274 · Saga 7 Tahap B7: Buku Catatan Teplon. Tertutup di belakang S7bOpen.
--   Sesudah tamat (langkah 80), Ki Dorus di Rantai Lama menyimpan bukunya. Membukanya = berkunjung ke ketiga pulau sebagai kenangan: malam sebelum semuanya terjadi (babak ucapan 1).
--   Pintu masuk: aksi "kenangan" (hanya dari Rantai Lama). Pintu keluar: aksi "kenangan_tutup", dari mana saja dan kapan saja, juga di jalan dan juga bila gerbangnya ditutup lagi.
--   Penanda s7kng di s5_state.data. Tanggal pembekuan Runtunan Pesanan Harian (s7masuk, s7keluar) tidak disentuh, jadi kenangan tidak bisa dipakai menyimpan runtunan.
--   Tiga permainan harian, satu di tiap pulau: pintu (Atlantis), kayuh (Zunglaland), hanyut (Elephant Valley). Hadiah memakai jalur permainan harian Saga 6 (0244: s6_harian, S6MgOli, titipan bila palka penuh). Tanpa gold.
--     harian_mulai mencatat jam mulai, harian_usai menolak yang lebih cepat daripada permainannya sendiri.
--   Pembungkus (akhiran _s7k): s7_babak, s7_view, s7_pulangkan, api_s7. Aman diulang.
-- =====================================================================
do $$
declare k record;
begin
  for k in select * from (values ('game.s7_babak', 'uuid'), ('game.s7_view', 'uuid'), ('game.s7_pulangkan', 'uuid, text'), ('public.api_s7', 'jsonb')) v(f, arg) loop
    if position('_s7k(' in pg_get_functiondef(to_regprocedure(k.f || '(' || k.arg || ')'))) > 0 then continue; end if;   -- berkas ini diulang sendirian: sudah terbungkus
    execute format('drop function if exists game.%I(%s)', split_part(k.f, '.', 2) || '_s7k', k.arg);
    execute format('alter function %s(%s) rename to %I', k.f, k.arg, split_part(k.f, '.', 2) || '_s7k');
    if k.f like 'public.%' then execute format('alter function public.%I(%s) set schema game', split_part(k.f, '.', 2) || '_s7k', k.arg); end if;
  end loop;
end $$;

create or replace function game.s7_kenangan(p_pid uuid) returns boolean
language sql stable as $$ select game.s7_di_hilang(p_pid) and game.s5_sdata(p_pid) ? 's7kng' $$;
create or replace function game.s7_buku_ada(p_pid uuid) returns boolean
language sql stable as $$ select game.s7_eligible(p_pid) and game.fitur_on(p_pid, 'S7bOpen') and game.s7_step(p_pid) >= 80 $$;
-- permainan: pulau tempatnya dan lama bermain paling singkat (detik)
create or replace function game.s7_harian_daftar() returns jsonb
language sql immutable as $$ select '{"pintu":["s5_h1",45],"kayuh":["s5_h2",35],"hanyut":["s5_h3",18]}'::jsonb $$;

create or replace function game.s7_babak(p_pid uuid) returns jsonb
language plpgsql stable as $$
begin
  if game.s7_kenangan(p_pid) then return '[1,1,1]'::jsonb; end if;
  return game.s7_babak_s7k(p_pid);
end $$;

create or replace function game.s7_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s7_view_s7k(p_pid);   -- di dalamnya s7_view_s7b( (dibaca 0268)
begin
  if game.s7_kenangan(p_pid) then
    return coalesce(v, '{}'::jsonb) || jsonb_build_object('kenangan', true, 'sudah', (select coalesce(jsonb_agg(substr(jenis, 4) order by jenis), '[]'::jsonb) from game.s6_harian where player_id = p_pid and hari = game.s6_hari() and jenis like 's7\_%'));
  end if;
  if v is not null and game.s7_buku_ada(p_pid) then return v || '{"buku":true}'::jsonb; end if;
  return v;
end $$;

create or replace function game.s7_pulangkan(p_pid uuid, p_kota text default null) returns boolean
language plpgsql as $$
begin
  if not game.s7_kenangan(p_pid) then return game.s7_pulangkan_s7k(p_pid, p_kota); end if;
  perform game.s7_taruh(p_pid, 'mare', 'rantai_lama', null, array['s7kng', 's7main']);
  return true;
end $$;

create or replace function public.api_s7(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), '')); v_j text; d jsonb; m jsonb; w text;
begin
  if v_pid is null or v_act not in ('kenangan', 'kenangan_tutup', 'harian_mulai', 'harian_usai') then return game.api_s7_s7k(a); end if;   -- di dalamnya api_s7_s7c( dan api_s7_s7b( (dibaca 0268, 0269)
  if v_act = 'kenangan_tutup' then
    if game.s7_kenangan(v_pid) then perform game.s7_pulangkan(v_pid); end if;   -- dua ketukan: yang kedua tidak berakibat apa-apa
    return jsonb_build_object('s7', game.s7_view(v_pid));
  end if;
  if not game.s7_buku_ada(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act = 'kenangan' then
    if game.s7_kenangan(v_pid) then return jsonb_build_object('s7', game.s7_view(v_pid)); end if;
    if exists (select 1 from game.player_location where player_id = v_pid and jsonb_typeof(pending_encounter) = 'object') then raise exception 'Hadapi dulu yang menghadang, Kapten.'; end if;
    w := game.s7_di_tempat(v_pid, '{"c":"rantai_lama"}'::jsonb); if w is not null then raise exception '%', w; end if;
    perform game.s7_taruh(v_pid, 'hilang', 's5_h1', '{"s7kng":true,"s7asal":"rantai_lama"}'::jsonb, array['s7main', 's7gm', 's7babak']);
    return jsonb_build_object('s7', game.s7_view(v_pid));
  end if;

  if not game.s7_kenangan(v_pid) then raise exception 'Bukunya sudah tertutup, Kapten.'; end if;
  v_j := lower(btrim(coalesce(game.arg(a, 1), ''))); d := game.s7_harian_daftar() -> v_j; if d is null then raise exception 'Permainan itu tidak dikenal.'; end if;
  w := game.s7_di_tempat(v_pid, jsonb_build_object('c', d ->> 0)); if w is not null then raise exception '%', w; end if;
  if v_act = 'harian_mulai' then
    m := game.s6_main_status(v_pid);   -- titipan yang dulu tidak muat diserahkan lebih dulu
    perform game.s5_sdata_set(v_pid, jsonb_build_object('s7main', jsonb_build_object('j', v_j, 'at', game.now_ms())));
    return jsonb_build_object('s7', game.s7_view(v_pid), 'serah', coalesce((m ->> 'serah')::int, 0));
  end if;
  perform 1 from game.s5_state where player_id = v_pid for update; m := game.s5_sdata(v_pid) -> 's7main';
  if m is null or m ->> 'j' is distinct from v_j or game.now_ms() - (m ->> 'at')::bigint < (d ->> 1)::int * 1000 then raise exception 'Permainannya belum selesai, Kapten.'; end if;
  perform game.s5_sdata_set(v_pid, null, array['s7main']);
  m := game.s6_main_menang(v_pid, 's7_' || v_j);
  return jsonb_build_object('s7', game.s7_view(v_pid), 'oli', coalesce((m ->> 'oli')::int, 0), 'titip', coalesce((m ->> 'titip')::boolean, false));
end $$;
select game.expose('api_s7');

revoke all on function game.s7_kenangan(uuid), game.s7_buku_ada(uuid), game.s7_harian_daftar(), game.s7_babak(uuid), game.s7_view(uuid), game.s7_pulangkan(uuid, text), game.s7_babak_s7k(uuid), game.s7_view_s7k(uuid), game.s7_pulangkan_s7k(uuid, text), game.api_s7_s7k(jsonb) from public, anon, authenticated;
