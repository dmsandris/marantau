-- =====================================================================
-- 0147 · Asgard Hidup — Dwarf: tiga Mpu, Dotty Kelana, Lapis Rune, Asah Tombak.
-- Rancangan: claude/KONSEP-Asgard-Hidup-6-Pulau.md bagian 0-1. Hanya untuk kapten yang tamat Saga 5 dan berada di Asgard.
--   * Mpu Eitri (s5_p1), Mpu Alvis (s5_p6), Mpu Fjalar (s5_p5): reparasi 3x (tetap), Lapis Rune, Asah Tombak.
--   * Dotty Kelana: pindah tiap hari game ke s5_p2 -> s5_p3 -> s5_p4. Layanan: Tambal Darurat saja
--     (kondisi naik sampai 50% dari kondisi maks; tarif sama dengan reparasi 3x untuk bagian yang ditambal; 1x per hari game).
--   * Lapis Rune: serangan monster ke kapalmu -25%. Asah Tombak: serangan kapalmu ke monster +25%.
--     Masing-masing 250.000, berlaku sampai akhir hari game saat dibeli, boleh aktif bersamaan.
--     Berlaku untuk monster Asgard yang bertemu selama buff aktif (dinilai saat pencegatan terjadi).
--   * Tarif reparasi di Asgard TIDAK bisa ditekan: Resep Ramuan Sinshe Tan (-25%) dan Catatan Insinyur Dok Garuda (-10%)
--     diabaikan di tiga Mpu (aturan C).
-- Gerbang: AsDwarfOpen (+ FiturPenguji). Endpoint baru: api_asgard.
-- Pembungkus (akhiran _as): voy_repair_quote, voy_roll_encounter. Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('AsDwarfOpen', '0'),
  ('AsLapisHarga', '250000'),
  ('AsAsahHarga', '250000'),
  ('AsTambalPersen', '50')
on conflict (key) do nothing;

create table if not exists game.as_buff (
  player_id uuid not null references game.players(player_id) on update cascade on delete cascade,
  kode      text not null,                 -- 'lapis' | 'asah'
  hari      int  not null,                 -- hari game saat dibeli (aktif sampai hari itu berakhir)
  primary key (player_id, kode)
);
alter table game.as_buff enable row level security;

create table if not exists game.as_harian (
  player_id uuid not null references game.players(player_id) on update cascade on delete cascade,
  kode      text not null,                 -- 'tambal'
  hari      int  not null,
  kali      int  not null default 0,
  primary key (player_id, kode)
);
alter table game.as_harian enable row level security;

-- Posisi Dotty Kelana hari ini: s5_p2 -> s5_p3 -> s5_p4 berputar menurut hari game
create or replace function game.as_dotty_kota() returns text
language sql stable as $$
  select (array['s5_p2', 's5_p3', 's5_p4'])[(game.game_day() % 3) + 1]
$$;

create or replace function game.as_buff_aktif(p_pid uuid, p_kode text) returns boolean
language sql stable as $$
  select exists (select 1 from game.as_buff where player_id = p_pid and kode = p_kode and hari = game.game_day())
$$;

-- ---------------------------------------------------------------------
-- Aturan C: tarif reparasi di tiga Mpu tidak bisa ditekan buku apa pun
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.voy_repair_quote_as(uuid, text);
  alter function game.voy_repair_quote(uuid, text) rename to voy_repair_quote_as;
end $$;
revoke all on function game.voy_repair_quote_as(uuid, text) from public, anon, authenticated;

create or replace function game.voy_repair_quote(p_pid uuid, p_city text) returns jsonb
language plpgsql stable as $$
declare q jsonb; mul numeric := 1;
begin
  q := game.voy_repair_quote_as(p_pid, p_city);
  if game.s5_city(p_city) and game.s5_dwarf(p_city) then
    if game.ship_book_effect(p_pid, 'gd_ramuan') then mul := mul * 0.75; end if;
    if game.ship_book_effect(p_pid, 'pa_insinyur') then mul := mul * 0.9; end if;
    if mul < 1 and (q ->> 'cost') is not null then
      q := q || jsonb_build_object('cost', game.voy_round((q ->> 'cost')::numeric / mul));
    end if;
  end if;
  return q;
end $$;

-- ---------------------------------------------------------------------
-- Lapis Rune & Asah Tombak: dipasang pada pencegatan monster Asgard
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.voy_roll_encounter_as(uuid, text);
  alter function game.voy_roll_encounter(uuid, text) rename to voy_roll_encounter_as;
end $$;
revoke all on function game.voy_roll_encounter_as(uuid, text) from public, anon, authenticated;

create or replace function game.voy_roll_encounter(p_pid uuid, p_dest text) returns jsonb
language plpgsql volatile as $$
declare e jsonb := game.voy_roll_encounter_as(p_pid, p_dest);
begin
  if e is null or coalesce(e ->> 'monster', '') = '' then return e; end if;
  begin
    if game.as_buff_aktif(p_pid, 'lapis') then
      e := e || jsonb_build_object('lapis', true,
        'atkPct', round(coalesce((e ->> 'atkPct')::numeric, 3) * 0.75, 4));
    end if;
    if game.as_buff_aktif(p_pid, 'asah') then
      e := e || jsonb_build_object('asah', true,
        'dmgTaken', round(coalesce((e ->> 'dmgTaken')::numeric, 1) * 1.25, 6));
    end if;
  exception when others then
    raise warning '[as buff] gagal: %', sqlerrm;
  end;
  return e;
end $$;

-- ---------------------------------------------------------------------
-- Status layanan untuk klien
-- ---------------------------------------------------------------------
create or replace function game.as_status(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v_city text := game.current_city(p_pid); v_mpu boolean := game.s5_dwarf(v_city); v_dotty boolean := v_city = game.as_dotty_kota();
  v_tambal jsonb := null; mx numeric; cur numeric; tgt numeric; q jsonb; cost numeric; v_kali int;
begin
  if v_dotty then
    mx := game.voy_max_cond(p_pid);
    select least(coalesce(condition, mx), mx) into cur from game.ships where player_id = p_pid;
    tgt := game.voy_round(mx * greatest(1, least(100, game.cfg_num('AsTambalPersen', 50))) / 100);
    select coalesce((select kali from game.as_harian where player_id = p_pid and kode = 'tambal' and hari = game.game_day()), 0) into v_kali;
    q := game.voy_repair_quote(p_pid, 's5_p1');   -- tarif 3x galangan Asgard, dihitung dari sisa kondisi
    v_tambal := jsonb_build_object('kondisi', game.voy_round(cur), 'maks', mx, 'target', tgt, 'sudah', v_kali >= 1);
    if cur < tgt and (q ->> 'missing')::numeric > 0 then
      cost := game.voy_round((q ->> 'cost')::numeric * (tgt - cur) / (q ->> 'missing')::numeric);
      v_tambal := v_tambal || jsonb_build_object('biaya', cost, 'naik', game.voy_round(tgt - cur));
    end if;
  end if;
  return jsonb_build_object(
    'mpu', v_mpu, 'dotty', v_dotty, 'dottyDi', game.as_dotty_kota(), 'dottyNama', game.city_name(game.as_dotty_kota()),
    'harga', jsonb_build_object('lapis', game.cfg_num('AsLapisHarga', 250000)::bigint, 'asah', game.cfg_num('AsAsahHarga', 250000)::bigint),
    'lapis', game.as_buff_aktif(p_pid, 'lapis'), 'asah', game.as_buff_aktif(p_pid, 'asah'),
    'menit', game.minutes_to_next_day(), 'tambal', v_tambal);
end $$;

-- ---------------------------------------------------------------------
-- api_asgard(aksi)  aksi: 'layanan' (status) | 'lapis' | 'asah' | 'tambal'
-- ---------------------------------------------------------------------
create or replace function public.api_asgard(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_act text := lower(coalesce(game.arg(a, 0), 'layanan')); v_me game.players; v_pid uuid; v_city text;
  v_harga bigint; v_st jsonb; v_cost bigint; v_naik numeric; v_tgt numeric; v_kali int;
begin
  v_me := game.me(true); v_pid := v_me.player_id;
  -- tidak membocorkan: di luar Asgard / belum tamat / fitur tertutup = endpoint tak dikenal
  if not game.s5_di_seberang(v_pid) or not game.s5_tamat(v_pid) or not game.fitur_on(v_pid, 'AsDwarfOpen') then
    raise exception 'Aksi tidak dikenal.';
  end if;
  if v_act not in ('layanan', 'lapis', 'asah', 'tambal') then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act = 'layanan' then return jsonb_build_object('as', game.as_status(v_pid)); end if;

  if game.in_transit(v_pid) then raise exception 'Merapat dulu di pelabuhan, Kapten.'; end if;
  v_city := game.current_city(v_pid);

  if v_act in ('lapis', 'asah') then
    if not game.s5_dwarf(v_city) then raise exception 'Layanan ini hanya ada di Mpu Eitri, Mpu Alvis, dan Mpu Fjalar, Kapten.'; end if;
    if game.as_buff_aktif(v_pid, v_act) then raise exception 'Efeknya masih berlaku sampai akhir hari game ini, Kapten.'; end if;
    v_harga := game.cfg_num(case when v_act = 'lapis' then 'AsLapisHarga' else 'AsAsahHarga' end, 250000)::bigint;
    if v_me.gold < v_harga then raise exception 'Gold tidak cukup. Butuh %, kamu punya %.', v_harga, v_me.gold; end if;
    update game.players set gold = gold - v_harga where player_id = v_pid;
    insert into game.as_buff(player_id, kode, hari) values (v_pid, v_act, game.game_day())
      on conflict (player_id, kode) do update set hari = excluded.hari;
    perform game.log(v_pid, case when v_act = 'lapis' then 'Lapis Rune dipasang di lambungmu (' else 'Tombak-tombakmu diasah (' end
      || v_harga || ' gold). Berlaku sampai akhir hari game ini.');
    return jsonb_build_object('ok', true, 'newGold', v_me.gold - v_harga, 'as', game.as_status(v_pid));
  end if;

  -- tambal: Dotty Kelana
  if v_city is distinct from game.as_dotty_kota() then raise exception 'Dotty Kelana tidak berlabuh di sini hari ini, Kapten.'; end if;
  select coalesce((select kali from game.as_harian where player_id = v_pid and kode = 'tambal' and hari = game.game_day()), 0) into v_kali;
  if v_kali >= 1 then raise exception 'Dotty sudah menambal kapalmu hari ini. Datanglah di hari game berikutnya.'; end if;
  v_st := game.as_status(v_pid) -> 'tambal';
  if (v_st ->> 'biaya') is null then raise exception 'Kondisi kapalmu sudah di atas batas tambalan, Kapten.'; end if;
  v_cost := (v_st ->> 'biaya')::bigint; v_tgt := (v_st ->> 'target')::numeric; v_naik := (v_st ->> 'naik')::numeric;
  if v_me.gold < v_cost then raise exception 'Gold tidak cukup. Butuh %, kamu punya %.', v_cost, v_me.gold; end if;
  update game.ships set condition = v_tgt where player_id = v_pid;
  update game.players set gold = gold - v_cost where player_id = v_pid;
  insert into game.as_harian(player_id, kode, hari, kali) values (v_pid, 'tambal', game.game_day(), 1)
    on conflict (player_id, kode) do update set hari = excluded.hari, kali = 1;
  perform game.log(v_pid, 'Dotty Kelana menambal lambungmu sampai kondisi ' || v_tgt || ' (+' || v_naik || ') seharga ' || v_cost || ' gold.');
  return jsonb_build_object('ok', true, 'newGold', v_me.gold - v_cost, 'newCondition', v_tgt, 'as', game.as_status(v_pid));
end $$;
select game.expose('api_asgard');
