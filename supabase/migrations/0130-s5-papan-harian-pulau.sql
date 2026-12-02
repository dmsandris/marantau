-- =====================================================================
-- 0130  Saga 5: Papan Tugas Balai Penguasa, jatah per HARI NYATA + tugas menyesuaikan pulau terbuka
--   * Jatah dihitung saat tugas DIAMBIL (bukan saat selesai) dan direset 00:00 WIB (game.hr_today), bukan hari game.
--     Setiap tugas hanya bisa diambil sekali per hari nyata. Membatalkan antaran tidak mengembalikan jatah.
--   * Pulau terbuka n = jumlah pulau Asgard (s5_p1..s5_p6) di s5_buka. Papan terbuka sejak n = 3.
--       - Antaran: satu tugas per pulau tujuan terbuka (selain Jotunjumbo); jatah antaran/hari = jumlah tujuan terbuka.
--       - Bounty: tiap tugas punya min_pulau (serpent 3, megalodon 3, kraken 4, scylla 5, leviathan 6);
--         jatah bounty/hari = max(1, n / 2).
--   * Tambah antaran ke Valhalalo (s5_p5) dan Glamorheim (s5_p6).
--   * View papan: tgl, resetMs, pulau, per tugas 'sudah' dan bounty 'kunci' (min_pulau belum tercapai).
--   Aksi tetap lewat api_s5: papan_ambil, papan_antar, papan_batal, papan_setor.
--   Pembungkus (akhiran _s5pb): s5_act (s5_view tidak berubah: memanggil s5_papan_view versi baru).
-- Aman diulang.
-- =====================================================================

alter table game.s5_tugas add column if not exists min_pulau int not null default 0;

insert into game.s5_tugas(id, jenis, tujuan, monster, n, upah, sort) values
  ('ant_p5', 'antaran', 's5_p5', null, 1, 260000, 40),
  ('ant_p6', 'antaran', 's5_p6', null, 1, 320000, 50)
on conflict (id) do nothing;

update game.s5_tugas set min_pulau = 3 where id in ('bnt_serpent', 'bnt_megalodon');
update game.s5_tugas set min_pulau = 4 where id = 'bnt_kraken';
update game.s5_tugas set min_pulau = 5 where id = 'bnt_scylla';
update game.s5_tugas set min_pulau = 6 where id = 'bnt_leviathan';

-- Jumlah pulau Asgard yang sudah terbuka bagi pemain (tanpa titik laut s5_t*)
create or replace function game.s5_pulau_n(p_pid uuid) returns int
language sql stable as $$
  select count(*)::int from unnest(game.s5_buka(p_pid)) b where b like 's5\_p%'
$$;

create or replace function game.s5_papan_maks_ant(p_pid uuid) returns int
language sql stable as $$
  select count(*)::int from game.s5_tugas t where t.jenis = 'antaran' and t.tujuan = any (game.s5_buka(p_pid))
$$;

create or replace function game.s5_papan_maks_bnt(p_pid uuid) returns int
language sql stable as $$
  select least(greatest(1, game.s5_pulau_n(p_pid) / 2),
               greatest(1, (select count(*)::int from game.s5_tugas t where t.jenis = 'bounty' and t.min_pulau <= game.s5_pulau_n(p_pid))))
$$;

-- Keadaan papan per pemain (s5_state.data.papan), direset tiap hari nyata WIB.
-- Tugas yang sedang dipegang (ant / bnt) tetap terbawa lewat pergantian hari.
create or replace function game.s5_papan(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare p jsonb := coalesce(game.s5_sdata(p_pid) -> 'papan', '{}'::jsonb); v_tgl text := game.hr_today()::text;
begin
  if coalesce(p ->> 'tgl', '') <> v_tgl then
    p := jsonb_build_object('tgl', v_tgl, 'nAnt', 0, 'nBnt', 0, 'ambil', '[]'::jsonb, 'ant', p -> 'ant', 'bnt', p -> 'bnt');
  end if;
  return p;
end $$;

create or replace function game.s5_papan_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare p jsonb := game.s5_papan(p_pid); v_buka text[] := game.s5_buka(p_pid); v_n int := game.s5_pulau_n(p_pid);
        v_ambil jsonb := coalesce(p -> 'ambil', '[]'::jsonb);
begin
  return jsonb_build_object(
    'tgl', p ->> 'tgl', 'resetMs', game.hr_reset_in_ms(), 'pulau', v_n,
    'nAnt', coalesce((p ->> 'nAnt')::int, 0), 'nBnt', coalesce((p ->> 'nBnt')::int, 0),
    'maksAnt', game.s5_papan_maks_ant(p_pid), 'maksBnt', game.s5_papan_maks_bnt(p_pid),
    'ant', p -> 'ant', 'bnt', p -> 'bnt',
    'muat', game.s5_muat(p_pid), 'free', game.cargo_free(p_pid), 'cap', coalesce(game.effective_cargo(p_pid), 0),
    'antaran', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'tujuan', t.tujuan, 'upah', t.upah,
                           'sudah', v_ambil ? t.id) order by t.sort)
                         from game.s5_tugas t where t.jenis = 'antaran' and t.tujuan = any (v_buka)), '[]'::jsonb),
    'bounty', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'monster', t.monster, 'n', t.n, 'upah', t.upah,
                           'nama', (select m.nama from game.s5_monsters m where m.id = t.monster),
                           'sudah', v_ambil ? t.id, 'kunci', t.min_pulau > v_n, 'min', t.min_pulau) order by t.sort)
                        from game.s5_tugas t where t.jenis = 'bounty'), '[]'::jsonb));
end $$;

do $$
begin
  drop function if exists game.s5_act_s5pb(uuid, jsonb);
  alter function game.s5_act(uuid, jsonb) rename to s5_act_s5pb;
end $$;
revoke all on function game.s5_act_s5pb(uuid, jsonb) from public, anon, authenticated;

create or replace function game.s5_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare
  v_act text := lower(coalesce(game.arg(a, 0), 'status')); v_id text := coalesce(game.arg(a, 1), '');
  p jsonb; t game.s5_tugas; v_muat int; v_gold bigint := 0; v_msg text;
begin
  if v_act not in ('papan_ambil', 'papan_antar', 'papan_batal', 'papan_setor') then
    return game.s5_act_s5pb(p_pid, a);
  end if;
  if not game.s5_eligible(p_pid) or not game.s5_papan_buka(p_pid) then raise exception 'Papan Tugas belum terbuka bagimu, Kapten.'; end if;
  if game.in_transit(p_pid) then raise exception 'Merapat dulu di pelabuhan, Kapten.'; end if;
  perform 1 from game.s5_state where player_id = p_pid for update;
  p := game.s5_papan(p_pid);

  if v_act = 'papan_ambil' then
    select * into t from game.s5_tugas where id = v_id;
    if not found then raise exception 'Tugas itu tidak ada di papan.'; end if;
    if game.current_city(p_pid) is distinct from 's5_p2' then raise exception 'Papan Tugas ada di Balai Jotunjumbo.'; end if;
    if coalesce(p -> 'ambil', '[]'::jsonb) ? t.id then
      raise exception 'Tugas itu sudah kauambil hari ini, Kapten. Papan diperbarui pukul 00:00 WIB.';
    end if;
    if t.jenis = 'antaran' then
      if p -> 'ant' is not null and jsonb_typeof(p -> 'ant') = 'object' then raise exception 'Kau masih membawa satu antaran, Kapten.'; end if;
      if not (t.tujuan = any (game.s5_buka(p_pid))) then raise exception 'Jalan ke sana belum terbuka bagimu.'; end if;
      if coalesce((p ->> 'nAnt')::int, 0) >= game.s5_papan_maks_ant(p_pid) then
        raise exception 'Jatah antaran hari ini sudah habis, Kapten. Papan diperbarui pukul 00:00 WIB.';
      end if;
      v_muat := game.s5_muat(p_pid);
      if game.cargo_free(p_pid) < v_muat then raise exception 'Palkamu belum cukup lapang, Kapten. Muatan ini butuh % ruang.', v_muat; end if;
      perform game.item_adjust(p_pid, 's5_muatan', v_muat);
      p := p || jsonb_build_object('ant', jsonb_build_object('id', t.id, 'tujuan', t.tujuan, 'upah', t.upah, 'muat', v_muat),
                                   'nAnt', coalesce((p ->> 'nAnt')::int, 0) + 1,
                                   'ambil', coalesce(p -> 'ambil', '[]'::jsonb) || to_jsonb(t.id));
      v_msg := 'Muatan dinaikkan ke lambungmu. Upah dibayar yang menerima.';
    else
      if t.min_pulau > game.s5_pulau_n(p_pid) then raise exception 'Tugas itu baru dibuka bila lebih banyak pulau sudah kaujelajahi, Kapten.'; end if;
      if p -> 'bnt' is not null and jsonb_typeof(p -> 'bnt') = 'object' then raise exception 'Kau masih memegang satu tugas bounty, Kapten.'; end if;
      if coalesce((p ->> 'nBnt')::int, 0) >= game.s5_papan_maks_bnt(p_pid) then
        raise exception 'Jatah bounty hari ini sudah habis, Kapten. Papan diperbarui pukul 00:00 WIB.';
      end if;
      p := p || jsonb_build_object('bnt', jsonb_build_object('id', t.id, 'monster', t.monster, 'n', t.n, 'prog', 0, 'upah', t.upah),
                                   'nBnt', coalesce((p ->> 'nBnt')::int, 0) + 1,
                                   'ambil', coalesce(p -> 'ambil', '[]'::jsonb) || to_jsonb(t.id));
      v_msg := 'Tugas dicatat. Kalahkan mereka dengan melawan, bukan lari.';
    end if;

  elsif v_act = 'papan_antar' then   -- jatah sudah terhitung saat diambil
    if p -> 'ant' is null or jsonb_typeof(p -> 'ant') <> 'object' then raise exception 'Kau tidak membawa antaran.'; end if;
    if game.current_city(p_pid) is distinct from (p -> 'ant' ->> 'tujuan') then raise exception 'Bukan di sini penerimanya, Kapten.'; end if;
    v_gold := (p -> 'ant' ->> 'upah')::bigint;
    update game.inventory set qty = 0 where player_id = p_pid and item_id = 's5_muatan';
    update game.players set gold = gold + v_gold where player_id = p_pid;
    p := p - 'ant';
    perform game.log(p_pid, 'Papan Tugas: antaran diterima (+' || v_gold || ' gold).');
    v_msg := 'Antaran diterima. Upah dibayarkan.';

  elsif v_act = 'papan_setor' then
    if p -> 'bnt' is null or jsonb_typeof(p -> 'bnt') <> 'object' then raise exception 'Kau tidak memegang tugas bounty.'; end if;
    if game.current_city(p_pid) is distinct from 's5_p2' then raise exception 'Setor di Balai Jotunjumbo.'; end if;
    if coalesce((p -> 'bnt' ->> 'prog')::int, 0) < (p -> 'bnt' ->> 'n')::int then raise exception 'Tugasnya belum selesai, Kapten.'; end if;
    v_gold := (p -> 'bnt' ->> 'upah')::bigint;
    update game.players set gold = gold + v_gold where player_id = p_pid;
    p := p - 'bnt';
    perform game.log(p_pid, 'Papan Tugas: bounty disetor (+' || v_gold || ' gold).');
    v_msg := 'Bounty disetor. Upah dibayarkan.';

  else  -- papan_batal: jatah hari ini tidak dikembalikan
    if p -> 'ant' is null or jsonb_typeof(p -> 'ant') <> 'object' then raise exception 'Tidak ada antaran yang dibatalkan.'; end if;
    update game.inventory set qty = 0 where player_id = p_pid and item_id = 's5_muatan';
    p := p - 'ant';
    v_msg := 'Antaran dibatalkan. Jatah hari ini tidak kembali; papan diperbarui pukul 00:00 WIB.';
  end if;

  perform game.s5_papan_simpan(p_pid, p);
  return jsonb_build_object('s5', game.s5_view(p_pid), 'papan', true, 'gold', v_gold, 'pesan', v_msg,
    'newGold', (select gold from game.players where player_id = p_pid));
end $$;
revoke all on function game.s5_act(uuid, jsonb) from public, anon, authenticated;
