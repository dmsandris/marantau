-- 0260 · Tentara galangan (permintaan pemilik 28 Des 2026). Selama Panggung Agung diserbu, tukang galangan di delapan
-- pelabuhan Mare Nusantara bisa direkrut: 500 Beras + 100 Arak (palka), dinding terkikis 5% HP penuh, dicatat sebagai
-- kontribusi Colosseum kapten. Tiap tukang hanya sekali untuk seluruh server (siapa cepat dia dapat); sesudahnya kartunya
-- kembali biasa. Gerbang config: JdTentaraOn (bawaan '0', dibuka GM dari panel). JdTentaraMaks = jatah per kapten per hari game (0 = bebas).
-- Sekaligus: kolam keping penutup Murka JD 10.000 -> 50.000 (gold tetap 30 juta, rumus bagi tetap).

insert into game.config(key, value) values
  ('JdTentaraOn',     '0'),
  ('JdTentaraMaks',   '1'),
  ('JdTentaraPersen', '5'),
  ('JdTentaraBeras',  '500'),
  ('JdTentaraArak',   '100'),
  ('JdTentaraKota',   'sunda_empire,joungjava,bjorneo,skitraw,toogood,ikn,paradiso,marie_regal')
on conflict (key) do nothing;

update game.config set value = '50000' where key = 'JdHadiahKeping' and value = '10000';

create table if not exists game.jd_tentara (
  city_id   text primary key,                                   -- satu tukang per pelabuhan, sekali saja
  player_id uuid references game.players(player_id) on delete set null on update cascade,
  dmg       bigint not null default 0,
  hari      bigint not null default 0,                          -- hari game saat direkrut (dasar jatah)
  at        timestamptz not null default now()
);
alter table game.jd_tentara enable row level security;

create or replace function game.jd_tentara_serbu() returns boolean
language sql stable as $$
  select coalesce((select g.lumbung_putus_at is not null and g.col_nol_at is null and g.col_hp > 0 from game.jd_global g where g.id = 1), false)
     and game.jd_fase() not in ('off', 'gosipA', 'gosipB', 'selesai') and not game.jd_usai()
$$;

-- syarat tempat: merapat di salah satu pelabuhan tentara, di zaman kini
create or replace function game.jd_tentara_kota(p_pid uuid) returns text
language plpgsql stable as $$
declare v_city text := game.current_city(p_pid);
begin
  if game.in_transit(p_pid) or game.s5_di_seberang(p_pid) or coalesce(game.pasir_era(p_pid), 'kini') <> 'kini' then return null; end if;
  if v_city = any (string_to_array(replace(coalesce(game.cfg('JdTentaraKota'), ''), ' ', ''), ',')) then return v_city; end if;
  return null;
end $$;

-- jatah hari game ini sudah terpakai?
create or replace function game.jd_tentara_jatah_habis(p_pid uuid) returns boolean
language sql stable as $$
  select game.cfg_num('JdTentaraMaks', 1) > 0
     and (select count(*) from game.jd_tentara where player_id = p_pid and hari = game.game_day()) >= game.cfg_num('JdTentaraMaks', 1)
$$;

create or replace function game.jd_tentara_view(p_pid uuid, p_gm boolean) returns jsonb
language plpgsql stable as $$
declare v_on boolean := coalesce(game.cfg('JdTentaraOn'), '0') = '1'; v_city text;
begin
  if not game.jd_tentara_serbu() or not (v_on or p_gm) then return jsonb_build_object('tampil', false); end if;
  v_city := game.jd_tentara_kota(p_pid);
  if v_city is null or exists (select 1 from game.jd_tentara where city_id = v_city)
     or (v_on and (game.jd_step(p_pid) < 8 or game.jd_tentara_jatah_habis(p_pid))) then
    return jsonb_build_object('tampil', false);
  end if;
  return jsonb_build_object('tampil', true, 'uji', not v_on, 'kota', v_city,
    'beras', game.item_qty(p_pid, 'beras'), 'arak', game.item_qty(p_pid, 'rum'),
    'butuhBeras', game.cfg_num('JdTentaraBeras', 500)::int, 'butuhArak', game.cfg_num('JdTentaraArak', 100)::int);
end $$;

create or replace function game.jd_tentara_rekrut(p_pid uuid) returns jsonb
language plpgsql as $$
declare g game.jd_global; v_city text; v_dmg bigint;
        v_beras int := greatest(0, game.cfg_num('JdTentaraBeras', 500))::int;
        v_arak int := greatest(0, game.cfg_num('JdTentaraArak', 100))::int;
begin
  if coalesce(game.cfg('JdTentaraOn'), '0') <> '1' then raise exception 'Tentara galangan belum dibuka, Kapten.'; end if;
  -- kunci dinding lebih dulu (urutan sama dengan serbuan): perekrutan antre satu-satu
  select * into g from game.jd_global where id = 1 for update;
  if not game.jd_tentara_serbu() then raise exception 'Tidak ada serbuan yang sedang berlangsung, Kapten.'; end if;
  if game.jd_step(p_pid) < 8 then raise exception 'Lapor dulu pada zafachmie, Kapten.'; end if;
  v_city := game.jd_tentara_kota(p_pid);
  if v_city is null then raise exception 'Tidak ada tentara galangan di sini, Kapten.'; end if;
  if game.jd_tentara_jatah_habis(p_pid) then
    raise exception 'Satu tentara saja tiap hari game, Kapten. Tunggu hari game berikutnya.';
  end if;
  insert into game.jd_tentara(city_id, player_id, hari) values (v_city, p_pid, game.game_day()) on conflict (city_id) do nothing;
  if not found then raise exception 'Tukang galangan di sini sudah berangkat bersama kapten lain.'; end if;
  if game.item_qty(p_pid, 'beras') < v_beras or game.item_qty(p_pid, 'rum') < v_arak then
    raise exception 'Bekal belum cukup, Kapten: perlu % Beras dan % Arak di palka.', v_beras, v_arak;
  end if;
  perform game.adjust_inventory(p_pid, 'beras', -v_beras);
  perform game.adjust_inventory(p_pid, 'rum', -v_arak);

  v_dmg := least(g.col_hp, round(coalesce(g.col_maks, g.col_hp) * greatest(0, game.cfg_num('JdTentaraPersen', 5)) / 100.0))::bigint;
  update game.jd_global set col_hp = col_hp - v_dmg where id = 1;
  insert into game.jd_peserta(player_id) values (p_pid) on conflict (player_id) do nothing;
  update game.jd_peserta set dmg_col = dmg_col + v_dmg, updated_at = now() where player_id = p_pid;
  update game.jd_tentara set dmg = v_dmg where city_id = v_city;
  perform game.jd_col_titik();
  if g.col_hp - v_dmg <= 0 then perform game.jd_col_nol(); end if;
  return jsonb_build_object('ok', true, 'kota', v_city);
end $$;

create or replace function game.jd_tentara_gm() returns jsonb
language sql stable as $$
  select jsonb_build_object('on', coalesce(game.cfg('JdTentaraOn'), '0') = '1', 'maks', greatest(0, game.cfg_num('JdTentaraMaks', 1))::int,
    'serbu', game.jd_tentara_serbu(),
    'daftar', (select jsonb_agg(jsonb_build_object('kota', coalesce(c.name, k.id), 'dipakai', t.city_id is not null,
                        'kapten', coalesce(nullif(p.character_name, ''), p.username)) order by k.no)
                 from unnest(string_to_array(replace(coalesce(game.cfg('JdTentaraKota'), ''), ' ', ''), ',')) with ordinality k(id, no)
                 left join game.cities c on c.city_id = k.id
                 left join game.jd_tentara t on t.city_id = k.id
                 left join game.players p on p.player_id = t.player_id))
$$;

revoke all on function game.jd_tentara_serbu() from public, anon, authenticated;
revoke all on function game.jd_tentara_kota(uuid) from public, anon, authenticated;
revoke all on function game.jd_tentara_jatah_habis(uuid) from public, anon, authenticated;
revoke all on function game.jd_tentara_view(uuid, boolean) from public, anon, authenticated;
revoke all on function game.jd_tentara_rekrut(uuid) from public, anon, authenticated;
revoke all on function game.jd_tentara_gm() from public, anon, authenticated;

-- ['status'] | ['rekrut'] | GM: ['gm'] · ['on', '1'|'0'] · ['maks', n]
create or replace function public.api_jdTentara(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me game.players := game.me(); v_pid uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'status'));
        v_gm boolean := game.is_gm(game.uid());
begin
  perform game.jd_cek();
  if v_act = 'status' then return game.jd_tentara_view(v_pid, v_gm); end if;
  if v_act = 'rekrut' then return game.jd_tentara_rekrut(v_pid); end if;
  if v_act not in ('gm', 'on', 'maks') then raise exception 'Aksi tidak dikenal.'; end if;
  if not v_gm then raise exception 'Perintah ini khusus GM.'; end if;
  if v_act = 'on' then
    perform game.cfg_set('JdTentaraOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
    if game.arg(a, 1) in ('1', 'true') and game.jd_tentara_serbu() and game.gm_sekali('tentara') then     -- diumumkan sekali: kesempatan sama
      perform game.sys_chat('Kabar Laut', 'Tukang galangan di delapan pelabuhan Mare Nusantara siap menyerbu Panggung Agung. Bekali mereka '
        || game.cfg_num('JdTentaraBeras', 500)::int || ' Beras dan ' || game.cfg_num('JdTentaraArak', 100)::int || ' Arak. Siapa cepat, dia dapat.');
    end if;
  elsif v_act = 'maks' then
    perform game.cfg_set('JdTentaraMaks', case when game.arg(a, 1) = '0' then '0' else '1' end);
  end if;
  return game.jd_tentara_gm();
end $$;
select game.expose('api_jdtentara');
