-- =====================================================================
-- 0217: quest singkat "Buru Mata-mata JD" (24 Des).
--   Paman Ocid (Kepala Intelijen Mare, Gedung Kubah) -> gelombang berjadwal -> petunjuk tiap 10 menit
--   -> Geledah (Pasar/Galangan/Perpustakaan/Gudang) -> kejar-kejaran -> hadiah dibayar di akhir.
--   Cara main sengaja tidak diberitahukan ke pemain. Lokasi diundi server, tidak pernah dikirim ke klien.
--
--   Config: MmOn (0 = mati), MmGelombang (daftar waktu WIB dipisah koma), MmMenit, MmKunciMenit,
--   MmDibayar (penanda hadiah sudah cair), MmPenguji (GM & FiturPenguji dapat gelombang uji
--   sebelum gelombang pertama; tidak dihitung dan tidak dibayar).
-- Idempoten.
-- =====================================================================
insert into game.config(key, value) values
  ('MmOn', '1'), ('MmPenguji', '0'), ('MmDibayar', '0'), ('MmMenit', '45'), ('MmKunciMenit', '15'),
  ('MmGelombang', '2026-12-24T09:00:00+07:00,2026-12-24T11:00:00+07:00,2026-12-24T13:00:00+07:00,2026-12-24T15:00:00+07:00')
on conflict (key) do nothing;

-- tempat persembunyian tiap gelombang (0 = gelombang uji)
create table if not exists game.mm_gelombang (
  no      int primary key,
  kota    text not null,
  tempat  text not null,
  mulai   timestamptz not null
);
alter table game.mm_gelombang enable row level security;

create table if not exists game.mm_tangkap (
  player_id uuid not null references game.players(player_id) on delete cascade on update cascade,
  no        int not null,
  urutan    int not null,      -- urutan menangkap dalam gelombang (0 = GM / uji, tidak dihitung)
  detik     int not null,      -- lama sejak gelombang mulai
  at        timestamptz not null default now(),
  primary key (player_id, no)
);
alter table game.mm_tangkap enable row level security;

-- pulau, gedung yang ada di sana, petunjuk samar, petunjuk lebih jelas
create or replace function game.mm_pulau()
returns table(kota text, gedung text[], samar text, jelas text)
language sql immutable as $$
  values
  ('sunda_empire', '{market,ship,library,cargo}'::text[], 'Ia memilih negeri yang pedagangnya bicara seperti sedang berpidato di depan raja.', 'Pusat dagang yang menyebut dirinya kekaisaran.'),
  ('joungjava',    '{market,ship,library,cargo}', 'Sepatunya pulang membawa lumpur sawah dan bau uang tua.', 'Lumbung besar yang banknya berpilar.'),
  ('bjorneo',      '{market,ship,library,cargo}', 'Ia pergi jauh, ke tempat sungai lebih lebar daripada jalan.', 'Tanah kayu ulin, dengan pusaran mengintai di lepas pantainya.'),
  ('skitraw',      '{market,ship,library,cargo}', 'Ia berdiri dekat meja tempat perintah ditulis lalu dilupakan.', 'Ibu kota yang galangannya riuh dengan logat ambo.'),
  ('toogood',      '{market,ship,library,cargo}', 'Orang yang dicari justru merasa aman di sana.', 'Sarang penyamun tempat kapal hitam biasa sandar.'),
  ('ikn',          '{market,ship,library,cargo}', 'Kota yang pernah dijanjikan sebagai masa depan.', 'Di bawah sayap burung raksasa dari batu.'),
  ('paradiso',     '{market,ship,library,cargo}', 'Di sana orang bisa kalah sambil tersenyum.', 'Pulau surga yang meja judinya tak pernah tidur.'),
  ('gading_island','{market,ship,library,cargo}', 'Malam di sana lebih terang daripada siangnya.', 'Pulau lampion.'),
  ('otoland',      '{market,ship,library,cargo}', 'Di sana angin tidak pernah menganggur.', 'Pulau kincir, tempat garam diawetkan.'),
  ('empeer_depeer','{market,ship,library,cargo}', 'Terlalu dekat dengan kursiku. Itu yang membuatku kesal.', 'Pulau berkubah ini sendiri, di bawah Jam Agung.'),
  ('freeyork',     '{market,ship,library,cargo}', 'Ujung bajunya hangus kena percikan.', 'Tanah pandai besi, tempat kapal legenda ditempa.'),
  ('karang_garam', '{market,ship,library,cargo}', 'Ia bersembunyi di tempat laut bisa dipijak bila surut.', 'Gugusan karang tempat Ama Kerang menyelam.'),
  ('marie_regal',  '{market,ship,library,cargo}', 'Berani sekali: ia menggambar di hadapan yang hendak digambarnya.', 'Ibu kota mesin, di bawah paruh pelikan.'),
  ('rantai_lama',  '{library,cargo}', 'Tempat itu dulu menjual sesuatu yang tak boleh dijual.', 'Pelabuhan hantu dengan tiang-tiang pasung.'),
  ('sowtour',      '{market,library,cargo}', 'Ia pergi ke kota yang pernah kehilangan cahayanya.', 'Kota menara tempat cermin dijaga.')
$$;

create or replace function game.mm_petunjuk_gedung(p_g text, p_lv int) returns text
language sql immutable as $$
  select case p_g
    when 'market'  then case when p_lv = 1 then 'Ia suka keramaian yang penuh tawar-menawar.' else 'Cari di antara timbangan para pedagang.' end
    when 'ship'    then case when p_lv = 1 then 'Bajunya berbau ter dan serbuk kayu.' else 'Cari di bawah lunas kapal yang sedang diperbaiki.' end
    when 'library' then case when p_lv = 1 then 'Ia betah di tempat yang menyuruh orang diam.' else 'Cari di antara rak-rak buku.' end
    else                case when p_lv = 1 then 'Ia tidur di antara barang milik orang lain.' else 'Cari di balik tumpukan peti titipan.' end
  end
$$;

create or replace function game.mm_waktu() returns table(no int, mulai timestamptz, habis timestamptz)
language sql stable as $$
  select t.n::int, btrim(t.w)::timestamptz,
         btrim(t.w)::timestamptz + make_interval(mins => greatest(1, game.cfg_num('MmMenit', 45))::int)
    from unnest(string_to_array(coalesce(game.cfg('MmGelombang'), ''), ',')) with ordinality as t(w, n)
   where btrim(t.w) <> ''
$$;

create or replace function game.mm_uji(p_pid uuid) returns boolean
language sql stable as $$ select game.is_gm(p_pid) or game.fitur_on(p_pid, 'MmPenguji') $$;

create or replace function game.mm_peserta(p_pid uuid) returns boolean
language sql stable as $$
  select game.is_gm(p_pid)
      or exists(select 1 from game.player_quests q where q.player_id = p_pid and q.quest_id = 'warwerwor' and q.done_at is not null)
$$;

-- batas akhir: gelombang terakhir habis + 10 menit (kejar-kejaran yang masih berlangsung)
create or replace function game.mm_akhir() returns timestamptz
language sql stable as $$ select max(w.habis) + interval '10 minutes' from game.mm_waktu() w $$;

create or replace function game.mm_fase() returns text
language sql stable as $$
  select case when coalesce(game.cfg('MmOn'), '0') <> '1' or game.mm_akhir() is null then 'off'
              when now() > game.mm_akhir() then 'tutup' else 'buka' end
$$;

create or replace function game.mm_siar(p_tx text) returns void
language plpgsql as $$
declare v_mid bigint; v_msg jsonb;
begin
  insert into game.mp_chat_channels as ch (channel, last_id) values ('g', 1)
  on conflict (channel) do update set last_id = ch.last_id + 1 returning last_id into v_mid;
  v_msg := jsonb_build_object('id', v_mid, 'p', 'sys', 'n', 'Paman Ocid', 'a', '', 'ts', game.now_ms(), 'city', 'empeer_depeer', 'tx', p_tx);
  insert into game.mp_chat(channel, id, msg) values ('g', v_mid, v_msg);
  delete from game.mp_chat where channel = 'g' and id <= v_mid - 60;
  perform game.mp_rt('chat:global', 'chat', v_msg);
exception when others then
  raise warning '[matamata] siar gagal: %', sqlerrm;
end $$;

-- Undi satu persembunyian. Diutamakan pulau yang bisa dijangkau minimal separuh peserta dan belum dipakai.
create or replace function game.mm_undi(p_no int, p_mulai timestamptz) returns void
language plpgsql as $$
declare v_kota text; v_gedung text[]; v_tempat text; v_n int;
begin
  select count(*) into v_n from game.player_quests where quest_id = 'warwerwor' and done_at is not null;
  select t.kota, t.gedung into v_kota, v_gedung
    from game.mm_pulau() t
    join game.cities c on c.city_id = t.kota
   where t.kota not in (select g.kota from game.mm_gelombang g where g.no > 0 and g.no <> p_no)
   order by ((select count(*) from game.player_quests q
               where q.quest_id = 'warwerwor' and q.done_at is not null and game.city_open(q.player_id, t.kota)) * 2 >= v_n) desc,
            random()
   limit 1;
  if v_kota is null then return; end if;
  v_tempat := v_gedung[1 + floor(random() * array_length(v_gedung, 1))::int];
  insert into game.mm_gelombang(no, kota, tempat, mulai) values (p_no, v_kota, v_tempat, p_mulai) on conflict (no) do nothing;
end $$;

-- Gelombang yang sedang berjalan untuk pemain ini (null = tidak ada). Persembunyian diundi saat pertama dibutuhkan.
create or replace function game.mm_sesi(p_pid uuid) returns game.mm_gelombang
language plpgsql as $$
declare w record; g game.mm_gelombang;
begin
  select * into w from game.mm_waktu() t where now() >= t.mulai and now() < t.habis order by t.no desc limit 1;
  if found then
    select * into g from game.mm_gelombang where no = w.no;
    if not found then
      perform pg_advisory_xact_lock(hashtext('mm_undi'));
      perform game.mm_undi(w.no, w.mulai);
      select * into g from game.mm_gelombang where no = w.no;
    end if;
    g.mulai := w.mulai;   -- jadwal mengikuti config
    return g;
  end if;
  if game.mm_uji(p_pid) and now() < (select min(t.mulai) from game.mm_waktu() t) then
    select * into g from game.mm_gelombang where no = 0;
    if found and now() < g.mulai + make_interval(mins => greatest(1, game.cfg_num('MmMenit', 45))::int) then return g; end if;
  end if;
  return null;
end $$;

-- Tutup quest: bayar semua hadiah sekali. GM tidak ikut hitungan.
create or replace function game.mm_tutup() returns void
language plpgsql as $$
declare x record; v_siar text[] := '{}';
begin
  if game.mm_fase() <> 'tutup' then return; end if;
  update game.config set value = '1' where key = 'MmDibayar' and value = '0';
  if not found then return; end if;
  for x in
    with t as (
      select t.player_id, t.no, t.urutan, t.detik from game.mm_tangkap t
       where t.no > 0 and t.urutan > 0 and not game.is_gm(t.player_id)),
    o as (
      select player_id, count(*) n, sum(detik) total, min(detik) cepat,
             sum(case urutan when 1 then 100 when 2 then 70 when 3 then 50 else 30 end)::int poin,
             sum(case urutan when 1 then 1200 when 2 then 800 when 3 then 500 else 200 end)::int tangkap
        from t group by player_id),
    elang as (
      select player_id, row_number() over (order by poin desc, total, player_id) r from o),
    cepat as (
      select player_id from o order by cepat, total, player_id limit 1),
    jeli as (
      select o.player_id from o
        join game.player_quests q on q.player_id = o.player_id and q.quest_id = 'matamata'
       where coalesce((q.data ->> 'salah')::int, 0) = 0
       order by o.n desc, o.total, o.player_id limit 1)
    select o.player_id, p.character_name, e.r, o.tangkap,
           case e.r when 1 then 2000 when 2 then 1500 when 3 then 900 else 0 end as elang,
           case when o.player_id = (select player_id from cepat) then 1000 else 0 end as cepat,
           case when o.player_id = (select player_id from jeli) then 1000 else 0 end as jeli
      from o join elang e using (player_id) join game.players p on p.player_id = o.player_id
     order by e.r
  loop
    perform game.keping_add(x.player_id, x.tangkap + x.elang + x.cepat + x.jeli, 'matamata', 'hadiah Buru Mata-mata');
    perform game.log(x.player_id, 'Paman Ocid membayar jasamu: ' || (x.tangkap + x.elang + x.cepat + x.jeli) || ' Keping Rantau'
      || case x.r when 1 then ' · Mata Elang' when 2 then ' · Mata Elang kedua' when 3 then ' · Mata Elang ketiga' else '' end
      || case when x.cepat > 0 then ' · Tercepat' else '' end
      || case when x.jeli > 0 then ' · Paling Jeli' else '' end || '.');
    if x.r <= 3 then v_siar := v_siar || ('Kapten ' || x.character_name); end if;
  end loop;
  if array_length(v_siar, 1) > 0 then
    perform game.mm_siar('Perburuan mata-mata selesai. Mata paling tajam: ' || array_to_string(v_siar, ', ') || '. Terima kasih, Kapten sekalian.');
  end if;
end $$;

create or replace function game.mm_papan(p_pid uuid) returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('n', x.n, 'p', x.p, 'aku', x.player_id = p_pid) order by x.p desc, x.total, x.player_id), '[]'::jsonb)
    from (select t.player_id, coalesce(nullif(btrim(p.character_name), ''), 'Kapten') n, sum(t.detik) total,
                 sum(case t.urutan when 1 then 100 when 2 then 70 when 3 then 50 else 30 end)::int p
            from game.mm_tangkap t join game.players p on p.player_id = t.player_id
           where t.no > 0 and t.urutan > 0 and not game.is_gm(t.player_id)
           group by t.player_id, p.character_name) x
$$;

-- Key 'matamata' di getGameState. NULL = tidak berlaku (gosip & tombol ikut hilang di klien).
-- tambahan 24 Des: jam 18, 20, 22. Hadiah akhir tetap sekali, sesudah gelombang terakhir.
-- Hanya bila hadiah belum dibayar (kalau sudah, gelombang tambahan tidak akan terbayar).
update game.config set value = value || ',2026-12-24T18:00:00+07:00,2026-12-24T20:00:00+07:00,2026-12-24T22:00:00+07:00'
 where key = 'MmGelombang'
   and value = '2026-12-24T09:00:00+07:00,2026-12-24T11:00:00+07:00,2026-12-24T13:00:00+07:00,2026-12-24T15:00:00+07:00'
   and coalesce(game.cfg('MmDibayar'), '0') = '0';

-- jeda salah geledah 15 menit (dulu 30)
update game.config set value = '15' where key = 'MmKunciMenit' and value = '30';

-- akhir kunci salah geledah. Kunci lama (30 menit) ikut diperpendek tanpa mengubah data pemain.
create or replace function game.mm_kunci(d jsonb) returns timestamptz
language sql stable as $$
  select (d ->> 'kunci')::timestamptz - make_interval(mins => greatest(0,
    coalesce((d ->> 'kunci_menit')::int, 30) - greatest(1, game.cfg_num('MmKunciMenit', 15))::int))
$$;
revoke all on function game.mm_kunci(jsonb) from public, anon, authenticated;

create or replace function game.mm_view(p_pid uuid) returns jsonb
language plpgsql as $$
declare
  v_fase text := game.mm_fase(); q game.player_quests; g game.mm_gelombang; v jsonb; v_city text;
  v_menit int; v_lv int; v_hint jsonb := '[]'::jsonb; v_next timestamptz; o record; v_tangkap boolean; v_kunci boolean;
begin
  if v_fase = 'tutup' and coalesce(game.cfg('MmDibayar'), '0') = '0' then perform game.mm_tutup(); end if;
  if v_fase <> 'buka' or not game.mm_peserta(p_pid) then return null; end if;
  v_city := case when game.in_transit(p_pid) then null else game.current_city(p_pid) end;
  select * into q from game.player_quests where player_id = p_pid and quest_id = 'matamata';
  v := jsonb_build_object('selesai', (extract(epoch from game.mm_akhir()) * 1000)::bigint, 'kenal', q.player_id is not null);
  if v_city = 'empeer_depeer' then v := v || jsonb_build_object('papan', game.mm_papan(p_pid)); end if;
  g := game.mm_sesi(p_pid);
  select min(t.mulai) into v_next from game.mm_waktu() t where t.mulai > now();
  -- jam gelombang berikutnya: Paman Ocid menyuruh kapten kembali pada jam itu
  if v_next is not null then v := v || jsonb_build_object('lanjut', (extract(epoch from v_next) * 1000)::bigint); end if;
  if q.player_id is null then
    return v;
  end if;
  if g.no is null then
    return v || jsonb_build_object('berikut', case when v_next is null then null else (extract(epoch from v_next) * 1000)::bigint end,
                                   'lewat', (select count(*) from game.mm_waktu() t where t.habis <= now()));
  end if;
  v_menit := floor(extract(epoch from (now() - g.mulai)) / 60)::int;
  v_lv := least(3, greatest(0, v_menit / 10));
  select * into o from game.mm_pulau() t where t.kota = g.kota;
  v_hint := jsonb_build_array(o.samar);
  if v_lv >= 1 then v_hint := v_hint || to_jsonb(game.mm_petunjuk_gedung(g.tempat, 1)); end if;
  if v_lv >= 2 then v_hint := v_hint || to_jsonb(o.jelas); end if;
  if v_lv >= 3 then v_hint := v_hint || to_jsonb(game.mm_petunjuk_gedung(g.tempat, 2)); end if;
  v_tangkap := exists(select 1 from game.mm_tangkap t where t.player_id = p_pid and t.no = g.no);
  v_kunci := coalesce((q.data ->> 'kunci_no')::int, -1) = g.no and coalesce(game.mm_kunci(q.data), now()) > now();
  v_next := case
    when v_lv < 3 then g.mulai + make_interval(mins => (v_lv + 1) * 10)
    else g.mulai + make_interval(mins => greatest(1, game.cfg_num('MmMenit', 45))::int) end;
  if v_kunci then v_next := least(v_next, game.mm_kunci(q.data)); end if;
  return v || jsonb_build_object('no', g.no, 'petunjuk', v_hint, 'tangkap', v_tangkap, 'kunci', v_kunci,
                                 'kunciSisa', case when v_kunci then ceil(extract(epoch from (game.mm_kunci(q.data) - now())))::int end,
                                 'berikut', (extract(epoch from v_next) * 1000)::bigint);
end $$;

create or replace function public.api_mata(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_me game.players := game.me(true); v_pid uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'status'));
  v_tempat text := lower(coalesce(game.arg(a, 1), '')); q game.player_quests; g game.mm_gelombang;
  v_city text; v_salah int; ship jsonb; amm numeric; enc jsonb; v_enc jsonb; v_pertama timestamptz;
begin
  if v_act <> 'status' then
    if game.mm_fase() <> 'buka' then raise exception 'Urusan itu sudah ditutup, Kapten.'; end if;
    if not game.mm_peserta(v_pid) then raise exception 'Belum ada urusanmu di sini, Kapten.'; end if;
    if game.in_transit(v_pid) then raise exception 'Merapatlah dulu, Kapten.'; end if;
    v_city := game.current_city(v_pid);
  end if;

  if v_act = 'temui' then
    if v_city is distinct from 'empeer_depeer' then raise exception 'Paman Ocid ada di Gedung Kubah.'; end if;
    insert into game.player_quests(player_id, quest_id, step) values (v_pid, 'matamata', 1) on conflict (player_id, quest_id) do nothing;
    -- gelombang uji untuk GM/penguji, hanya sebelum gelombang pertama
    select min(t.mulai) into v_pertama from game.mm_waktu() t;
    if game.mm_uji(v_pid) and now() < v_pertama and (game.mm_sesi(v_pid)).no is null then
      delete from game.mm_tangkap where no = 0;
      delete from game.mm_gelombang where no = 0;
      perform game.mm_undi(0, now());
    end if;

  elsif v_act = 'geledah' then
    if v_tempat not in ('market', 'ship', 'library', 'cargo') then raise exception 'Tidak ada yang bisa digeledah di situ.'; end if;
    select * into q from game.player_quests where player_id = v_pid and quest_id = 'matamata' for update;
    if not found then raise exception 'Kau belum tahu siapa yang harus dicari.'; end if;
    g := game.mm_sesi(v_pid);
    if g.no is null then raise exception 'Belum ada jejak yang bisa diikuti.'; end if;
    if exists(select 1 from game.mm_tangkap t where t.player_id = v_pid and t.no = g.no) then
      raise exception 'Mata-mata itu sudah kau tangkap.';
    end if;
    if coalesce((q.data ->> 'kunci_no')::int, -1) = g.no and coalesce(game.mm_kunci(q.data), now()) > now() then
      raise exception 'Kabar geledahanmu masih jadi buah bibir. Tunggu sampai pelabuhan lupa.';
    end if;
    if jsonb_typeof((select pending_encounter from game.player_location where player_id = v_pid)) = 'object' then
      raise exception 'Pertempuran masih berlangsung.';
    end if;
    if v_city is distinct from g.kota or v_tempat <> g.tempat then
      v_salah := coalesce((q.data ->> 'salah')::int, 0) + case when g.no > 0 then 1 else 0 end;
      update game.player_quests set data = q.data || jsonb_build_object('salah', v_salah, 'kunci_no', g.no,
               'kunci_menit', greatest(1, game.cfg_num('MmKunciMenit', 15))::int,
               'kunci', now() + make_interval(mins => greatest(1, game.cfg_num('MmKunciMenit', 15))::int)), updated_at = now()
       where player_id = v_pid and quest_id = 'matamata';
      return jsonb_build_object('hasil', 'kosong', 'matamata', game.mm_view(v_pid));
    end if;

    ship := coalesce(game.ship_json(v_pid), '{}'::jsonb);
    amm := game.voy_num(ship -> 'MaxCannonAmmo');
    if amm = 0 then amm := game.cfg_num('CombatBaseAmmo', 3); end if;
    v_enc := jsonb_build_object(
      'matamata', true, 'gel', g.no,
      'enemyLevel', 1, 'enemyName', 'Perahu Mata-mata JD',
      'enemyMaxHp', 100, 'enemyHp', 100, 'dmgTaken', 1.2,
      'maxAmmo', amm, 'ammoRemaining', amm, 'round', 1, 'rolledAt', game.iso(now()),
      'greet', 'Sial, ketahuan! Gambar ini harus sampai ke utara!',
      'noLoot', true, 'noRam', true, 'noRamMsg', 'Tabrak, dan gambar buktinya ikut tenggelam. Lumpuhkan saja.',
      'noTalk', true, 'noTalkMsg', 'Mata-mata itu tidak mau berunding.',
      'retreatOk', true, 'retreatMsg', 'Kau melepas kejaran. Ia kembali bersembunyi di tempat yang sama.',
      'softSink', true, 'softSinkMsg', 'Ia menggores lambungmu lalu menyelinap balik ke pelabuhan. Masih bisa dikejar lagi.',
      'wonMsg', 'Layarnya robek dan gambar pertahanan itu jatuh ke tanganmu. Paman Ocid akan senang.');
    update game.player_location set destination_city_id = v_city, depart_at = now() - interval '1 second', arrive_at = now(),
           pending_encounter = v_enc
     where player_id = v_pid;
    return jsonb_build_object('hasil', 'kejar', 'encounter', v_enc, 'voyage', game.voyage_state(v_pid), 'matamata', game.mm_view(v_pid));

  elsif v_act <> 'status' then
    raise exception 'Aksi tidak dikenal.';
  end if;

  return jsonb_build_object('matamata', game.mm_view(v_pid));
end $$;
select game.expose('api_mata');

-- ---------------------------------------------------------------------
-- quest_combat_end: catat tangkapan (pembungkus terluar)
-- ---------------------------------------------------------------------
do $$
begin
  if position('quest_combat_end_mm' in pg_get_functiondef('game.quest_combat_end(uuid,jsonb,text)'::regprocedure)) = 0 then
    drop function if exists game.quest_combat_end_mm(uuid, jsonb, text);
    alter function game.quest_combat_end(uuid, jsonb, text) rename to quest_combat_end_mm;
  end if;
end $$;
revoke all on function game.quest_combat_end_mm(uuid, jsonb, text) from public, anon, authenticated;

create or replace function game.mm_catat(p_pid uuid, p_no int) returns void
language plpgsql as $$
declare g game.mm_gelombang; v_urut int := 0; v_habis timestamptz; v_nama text;
begin
  select * into g from game.mm_gelombang where no = p_no;
  if not found then return; end if;
  if p_no > 0 then
    select t.mulai, t.habis into g.mulai, v_habis from game.mm_waktu() t where t.no = p_no;
    -- kejar-kejaran yang dimulai di ujung gelombang masih dihitung selama 10 menit
    if v_habis is null or now() > v_habis + interval '10 minutes' or game.mm_fase() <> 'buka' then return; end if;
  end if;
  perform pg_advisory_xact_lock(hashtext('mm_tangkap'));
  if exists(select 1 from game.mm_tangkap t where t.player_id = p_pid and t.no = p_no) then return; end if;
  if p_no > 0 and not game.is_gm(p_pid) then
    select count(*) + 1 into v_urut from game.mm_tangkap t where t.no = p_no and t.urutan > 0;
  end if;
  insert into game.mm_tangkap(player_id, no, urutan, detik)
  values (p_pid, p_no, v_urut, greatest(0, floor(extract(epoch from (now() - g.mulai))))::int);
  perform game.log(p_pid, 'Mata-mata JD tertangkap. Gambar pertahanan kita aman di palkamu.');
  if v_urut = 1 then
    select character_name into v_nama from game.players where player_id = p_pid;
    perform game.mm_siar('Kapten ' || v_nama || ' menangkap mata-mata lebih dulu. Yang lain, jangan kalah cepat.');
  end if;
end $$;

create or replace function game.quest_combat_end(p_pid uuid, p_enc jsonb, p_result text) returns void
language plpgsql as $$
begin
  perform game.quest_combat_end_mm(p_pid, p_enc, p_result);
  begin
    if p_enc ->> 'matamata' = 'true' and p_result = 'won' then
      perform game.mm_catat(p_pid, (p_enc ->> 'gel')::int);
    end if;
  exception when others then
    raise warning '[matamata] catat gagal: %', sqlerrm;
  end;
end $$;

revoke all on function game.mm_pulau() from public, anon, authenticated;
revoke all on function game.mm_sesi(uuid) from public, anon, authenticated;
revoke all on function game.mm_view(uuid) from public, anon, authenticated;
revoke all on function game.mm_undi(int, timestamptz) from public, anon, authenticated;
revoke all on function game.mm_tutup() from public, anon, authenticated;
revoke all on function game.mm_siar(text) from public, anon, authenticated;
revoke all on function game.mm_catat(uuid, int) from public, anon, authenticated;
revoke all on function game.mm_papan(uuid) from public, anon, authenticated;
