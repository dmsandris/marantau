-- =====================================================================
-- Gelanggang Valodoom = kapal terapung (KONSEP-Gelanggang-Valodoom-Kapal-Terapung, tahap 1).
-- Sakelar ValodoomOn '0' (bawaan): pemain tidak melihat perubahan apa pun.
-- ValodoomOn '1' + cerita JD selesai (Jhonpeace terusir): kapten melihat kapal terapung, dan titik
-- jd_colosseum TETAP terbuka sesudah JdAkhir (fase 'off'). GM boleh melihatnya sesudah cerita selesai
-- walau sakelar masih '0', untuk uji.
-- Aman diulang: dua fungsi di bawah menggantikan 0163 / 0174, yang dijalankan lebih dulu tiap deploy.
-- =====================================================================
insert into game.config(key, value) values ('ValodoomOn', '0') on conflict (key) do nothing;

create or replace function game.valodoom_selesai() returns boolean
language sql stable as $$ select exists (select 1 from game.jd_global where id = 1 and selesai_at is not null) $$;

create or replace function game.valodoom_umum() returns boolean
language sql stable as $$ select coalesce(game.cfg('ValodoomOn'), '0') = '1' and game.valodoom_selesai() $$;

-- titik terlihat dan boleh dituju: selama event (0163), ditambah sesudahnya bila Valodoom dibuka
create or replace function game.jd_col_terbuka() returns boolean
language plpgsql stable as $$
begin
  return game.jd_fase() not in ('off', 'gosipA', 'gosipB') or game.valodoom_umum();
exception when others then
  return false;
end $$;

-- izin merapat: aturan 0174, ditambah Valodoom yang sudah dibuka
create or replace function game.jd_izin_col(p_pid uuid) returns boolean
language sql stable as $$ select game.jd_step(p_pid) >= 8 or game.jd_fase() = 'selesai' or game.valodoom_umum() $$;

-- ---------------------------------------------------------------------
-- api_valodoom([aksi, ...])
--   ['status']     {aktif, on, selesai, gm}
--   ['dinding']    Dinding Nama (juga sesudah JdAkhir, saat api_jdAkhir sudah menolak)
--   ['on', 0|1]    khusus GM
-- ---------------------------------------------------------------------
create or replace function public.api_valodoom(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_me game.players := game.me(true); v_id uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'status'));
  v_gm boolean := game.is_gm(v_id);
begin
  if v_act = 'on' then
    if not v_gm then raise exception 'Perintah ini khusus GM.'; end if;
    perform game.cfg_set('ValodoomOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act = 'dinding' then
    if not (v_gm or game.valodoom_umum()) then raise exception 'Gelanggang belum dibuka.'; end if;
    -- daftar dibekukan sekali bila masih kosong: jangan sebelum cerita selesai
    if not game.valodoom_selesai() then return jsonb_build_object('n', 0, 'saya', null, 'nama', '[]'::jsonb); end if;
    -- game.jd_dinding_view (0174) menolak sesudah JdAkhir (fase 'off'), jadi daftar dibaca langsung
    perform game.jd_dinding_isi();
    return jsonb_build_object(
      'n', (select count(*) from game.jd_dinding),
      'saya', (select kapal from game.jd_dinding where player_id = v_id),
      'nama', (select coalesce(jsonb_agg(kapal order by lower(kapal), player_id), '[]'::jsonb)
                 from (select kapal, player_id from game.jd_dinding order by lower(kapal), player_id limit 300) x));
  elsif v_act <> 'status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return jsonb_build_object(
    'aktif', game.valodoom_umum() or (v_gm and game.valodoom_selesai()),
    'on', coalesce(game.cfg('ValodoomOn'), '0') = '1', 'selesai', game.valodoom_selesai(), 'gm', v_gm);
end $$;
select game.expose('api_valodoom');
