-- =====================================================================
-- 0279: event Tahun Baru "Mencari Dua Belas Bulan" (1 Jan 00.01 - 4 Jan 07.00 WIB).
--   Gosip lapau -> Nenek Ulin (Bjorneo) -> empat bulan per hari, tiga petunjuk tiap 10 menit
--   -> Tatap langit (tempat, waktu, barang di palka) -> keping dibagikan sekali saat event ditutup.
--
--   TEKA-TEKI DAN JAWABAN TIDAK ADA DI SINI (repo publik). GM menempelnya lewat Panel GM ke game.bl_bulan.
--   Jawaban tidak pernah dikirim ke klien; semua pemeriksaan di server.
--
--   Config: BlOn (0 = mati), BlMulai, BlTutup, BlJadwal (12 waktu WIB dipisah koma), BlMenitPetunjuk, BlKunciMenit (salah),
--   BlDekatMenit (tempat & waktu benar, syarat kurang), BlJatah (penemu per bulan, 0 = tanpa batas), BlKeping (per bulan),
--   BlDibayar (penanda hadiah sudah cair), BlPenguji (FiturPenguji boleh menguji seperti GM).
--   Uji: sebelum BlMulai GM mendapat semua bulan sekaligus; temuannya tidak dihitung dan hangus saat event mulai.
--   Sesudah BlTutup: key 'bulan' hilang dari state, semua aksi ditolak, catatan quest ditandai selesai.
-- Idempoten.
-- =====================================================================
insert into game.config(key, value) values
  ('BlOn', '1'), ('BlPenguji', '0'), ('BlDibayar', '0'),
  ('BlMulai', '2027-01-01T00:01:00+07:00'), ('BlTutup', '2027-01-04T07:00:00+07:00'),
  ('BlJadwal', '2027-01-01T08:00:00+07:00,2027-01-01T12:00:00+07:00,2027-01-01T16:00:00+07:00,2027-01-01T20:00:00+07:00,'
            || '2027-01-02T08:00:00+07:00,2027-01-02T12:00:00+07:00,2027-01-02T16:00:00+07:00,2027-01-02T20:00:00+07:00,'
            || '2027-01-03T08:00:00+07:00,2027-01-03T12:00:00+07:00,2027-01-03T16:00:00+07:00,2027-01-03T20:00:00+07:00'),
  ('BlMenitPetunjuk', '10'), ('BlKunciMenit', '15'), ('BlDekatMenit', '5'), ('BlJatah', '12'), ('BlKeping', '1000')
on conflict (key) do nothing;

-- isi tiap bulan, ditempel GM: {teks, petunjuk:[3], jenis, kota:[..], waktu, barang, jawab:[..], kata:{..}, akhir:[..]}
create table if not exists game.bl_bulan (
  no  int primary key check (no between 1 and 12),
  isi jsonb not null,
  at  timestamptz not null default now()
);
create table if not exists game.bl_temu (
  player_id uuid not null references game.players(player_id) on delete cascade on update cascade,
  no        int not null,
  urutan    int not null,          -- urutan menemukan (0 = GM / uji, tidak dihitung)
  at        timestamptz not null default clock_timestamp(),
  primary key (player_id, no)
);
create index if not exists bl_temu_no on game.bl_temu(no);
create table if not exists game.bl_sumpah (
  player_id uuid not null references game.players(player_id) on delete cascade on update cascade,
  no        int not null,
  kota      text not null,
  at        timestamptz not null default clock_timestamp(),
  primary key (player_id, no)
);
create table if not exists game.bl_siaran (kunci text primary key, at timestamptz not null default now());
alter table game.bl_bulan enable row level security;
alter table game.bl_temu enable row level security;
alter table game.bl_sumpah enable row level security;
alter table game.bl_siaran enable row level security;
revoke all on game.bl_bulan, game.bl_temu, game.bl_sumpah, game.bl_siaran from public, anon, authenticated;

create or replace function game.bl_nama(p_no int) returns text
language sql immutable as $$
  select (array['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'])[p_no]
$$;

create or replace function game.bl_waktu(p_key text) returns timestamptz
language plpgsql stable as $$
begin return nullif(btrim(coalesce(game.cfg(p_key), '')), '')::timestamptz;
exception when others then return null; end $$;

create or replace function game.bl_ms(p_t timestamptz) returns bigint
language sql immutable as $$ select floor(extract(epoch from p_t) * 1000)::bigint $$;

create or replace function game.bl_jadwal() returns table(no int, buka timestamptz)
language sql stable as $$
  select t.n::int, btrim(t.w)::timestamptz
    from unnest(string_to_array(coalesce(game.cfg('BlJadwal'), ''), ',')) with ordinality as t(w, n)
   where btrim(t.w) <> '' and t.n <= 12
$$;

-- off · sepi (belum mulai) · buka · tutup
create or replace function game.bl_fase() returns text
language sql stable as $$
  select case
    when coalesce(game.cfg('BlOn'), '0') <> '1' or game.bl_waktu('BlMulai') is null or game.bl_waktu('BlTutup') is null then 'off'
    when now() >= game.bl_waktu('BlTutup') then 'tutup'
    when now() >= game.bl_waktu('BlMulai') then 'buka'
    else 'sepi' end
$$;

-- GM/penguji sebelum event: semua bulan terbuka, tidak dihitung
create or replace function game.bl_uji(p_pid uuid) returns boolean
language sql stable as $$ select game.bl_fase() = 'sepi' and (game.is_gm(p_pid) or game.fitur_on(p_pid, 'BlPenguji')) $$;

-- tamat Harta Uda Gala, di zaman kini, dan sedang di Mare
create or replace function game.bl_peserta(p_pid uuid) returns boolean
language sql stable as $$
  select (game.is_gm(p_pid) or exists (select 1 from game.player_quests q where q.player_id = p_pid and q.quest_id = 'gala' and q.done_at is not null))
     and coalesce(game.pasir_era(p_pid), 'kini') = 'kini' and game.s5_dunia(p_pid) = 'mare'
$$;

-- temuan yang berlaku: hasil uji sebelum event mulai tidak ikut
create or replace function game.bl_batas() returns timestamptz
language sql stable as $$ select case when now() >= game.bl_waktu('BlMulai') then game.bl_waktu('BlMulai') else '-infinity'::timestamptz end $$;
create or replace function game.bl_punya(p_pid uuid, p_no int) returns boolean
language sql stable as $$ select exists (select 1 from game.bl_temu t where t.player_id = p_pid and t.no = p_no and t.at >= game.bl_batas()) $$;
create or replace function game.bl_penemu(p_no int) returns int
language sql stable as $$ select count(*)::int from game.bl_temu t where t.no = p_no and t.urutan > 0 and t.at >= game.bl_batas() $$;
create or replace function game.bl_penuh(p_no int) returns boolean
language sql stable as $$ select game.cfg_num('BlJatah', 12) > 0 and game.bl_penemu(p_no) >= game.cfg_num('BlJatah', 12) $$;

-- ---------------------------------------------------------------------
-- Jam dunia. Batasnya sama dengan label jam di layar (DAY_PHASES_ di JavaScript.html); malam berlaku sampai sedikit sesudah
-- fajar seperti mancing (0,04). Kelonggaran 0,004 hari-game (±43 detik) untuk selisih tampilan.
-- ---------------------------------------------------------------------
create or replace function game.bl_hari(out awal bigint, out panjang numeric, out f numeric)
language plpgsql stable as $$
declare s bigint := game.cfg_num('WorldStartTimestamp', 0)::bigint; k bigint;
begin
  panjang := greatest(60000, game.cfg_num('GameDayLengthRealMinutes', 60) * 60000);
  k := mod(game.now_ms() - s, panjang::bigint);
  awal := game.now_ms() - k; f := k / panjang;
end $$;
create or replace function game.bl_saat(p_waktu text) returns boolean
language plpgsql stable as $$
declare h record; e constant numeric := 0.004;
begin
  select * into h from game.bl_hari();
  return case coalesce(p_waktu, 'bebas')
    when 'bebas' then true
    when 'malam' then h.f >= 0.72 - e or h.f < 0.04
    when 'senja' then h.f >= 0.55 - e and h.f < 0.72 + e
    when 'siang' then h.f >= 0.07 - e and h.f < 0.55 + e
    when 'fajar' then h.f < 0.07 + e or h.f >= 1 - e
    else false end;
end $$;
-- awal malam yang sedang (atau terakhir) berjalan, dalam ms
create or replace function game.bl_awal_malam() returns bigint
language plpgsql stable as $$
declare h record;
begin
  select * into h from game.bl_hari();
  return (h.awal + (case when h.f < 0.5 then -0.28 else 0.72 end - 0.004) * h.panjang)::bigint;
end $$;

-- rute: persinggahan terakhir persis berurutan, semua (selain yang pertama) pada malam ini
create or replace function game.bl_rute(p_rute jsonb, p_kota jsonb) returns boolean
language plpgsql stable as $$
declare n int := jsonb_array_length(coalesce(p_kota, '[]'::jsonb)); m int := jsonb_array_length(coalesce(p_rute, '[]'::jsonb)); i int; x jsonb; t0 bigint := game.bl_awal_malam();
begin
  if n < 1 or m < n then return false; end if;
  for i in 0 .. n - 1 loop
    x := p_rute -> (m - n + i);
    if x ->> 'k' is distinct from p_kota ->> i then return false; end if;
    if i > 0 and (x ->> 't')::bigint < t0 then return false; end if;
  end loop;
  return true;
end $$;

create or replace function game.bl_siar(p_kunci text, p_tx text) returns void
language plpgsql as $$
declare v_mid bigint; v_msg jsonb;
begin
  insert into game.bl_siaran(kunci) values (p_kunci) on conflict do nothing;
  if not found then return; end if;
  insert into game.mp_chat_channels as ch (channel, last_id) values ('g', 1)
  on conflict (channel) do update set last_id = ch.last_id + 1 returning last_id into v_mid;
  v_msg := jsonb_build_object('id', v_mid, 'p', 'sys', 'n', 'Nenek Ulin', 'a', '', 'ts', game.now_ms(), 'city', 'bjorneo', 'tx', p_tx);
  insert into game.mp_chat(channel, id, msg) values ('g', v_mid, v_msg);
  delete from game.mp_chat where channel = 'g' and id <= v_mid - 60;
  perform game.mp_rt('chat:global', 'chat', v_msg);
exception when others then
  raise warning '[bulan] siar gagal: %', sqlerrm;
end $$;

-- Catat satu temuan. 'baru' · 'sudah' · 'penuh'. Satu kunci untuk semua, jadi jatah tidak pernah terlampaui.
create or replace function game.bl_catat(p_pid uuid, p_no int) returns text
language plpgsql as $$
declare v_urut int := 0; v_nama text; v_jatah int := game.cfg_num('BlJatah', 12)::int; v_hitung boolean := game.bl_fase() = 'buka' and not game.is_gm(p_pid);
begin
  perform pg_advisory_xact_lock(hashtext('bl_temu'));
  if game.bl_punya(p_pid, p_no) then return 'sudah'; end if;
  if v_hitung then
    if game.bl_penuh(p_no) then return 'penuh'; end if;
    v_urut := game.bl_penemu(p_no) + 1;
  end if;
  insert into game.bl_temu(player_id, no, urutan, at) values (p_pid, p_no, v_urut, clock_timestamp())
  on conflict (player_id, no) do update set urutan = excluded.urutan, at = excluded.at;
  perform game.log(p_pid, 'Bulan ' || game.bl_nama(p_no) || ' turun ke haluanmu. Nenek Ulin mencatat namamu di almanaknya.');
  if v_urut = 1 then
    select character_name into v_nama from game.players where player_id = p_pid;
    perform game.bl_siar('temu:' || p_no, 'Kapten ' || v_nama || ' yang pertama melihat ' || game.bl_nama(p_no) || ' turun.');
  end if;
  if v_urut > 0 and v_urut = v_jatah then
    perform game.bl_siar('penuh:' || p_no, game.bl_nama(p_no) || ' sudah pulang. ' || v_jatah || ' kapten mengantarnya.');
  end if;
  return 'baru';
end $$;

-- ---------------------------------------------------------------------
-- Persinggahan (untuk jenis rute): dicatat dari perpindahan posisi, jadi semua cara tiba ikut terbaca.
-- Kegagalan di sini tidak boleh mengganggu pelayaran.
-- ---------------------------------------------------------------------
create or replace function game.bl_tiba() returns trigger
language plpgsql as $$
declare d jsonb; r jsonb;
begin
  begin
    if game.bl_fase() = 'buka' or game.bl_uji(new.player_id) then
      select data into d from game.player_quests where player_id = new.player_id and quest_id = 'bulan';
      if found then
        r := coalesce(d -> 'rute', '[]'::jsonb);
        if r -> -1 ->> 'k' is distinct from new.city_id then
          r := r || jsonb_build_object('k', new.city_id, 't', game.now_ms());
          while jsonb_array_length(r) > 6 loop r := r - 0; end loop;
          update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('rute', r) where player_id = new.player_id and quest_id = 'bulan';
        end if;
      end if;
    end if;
  exception when others then raise warning '[bulan] tiba: %', sqlerrm;
  end;
  return null;
end $$;
drop trigger if exists bl_tiba on game.player_location;
create trigger bl_tiba after update of destination_city_id on game.player_location
  for each row when (old.destination_city_id is not null and new.destination_city_id is null) execute function game.bl_tiba();

-- ---------------------------------------------------------------------
-- Penutupan: bayar semua sekali, tandai catatan quest selesai. GM/uji (urutan 0) tidak ikut.
-- ---------------------------------------------------------------------
create or replace function game.bl_tutup() returns void
language plpgsql as $$
declare x record; v_tiga text[] := '{}'; v_keping bigint := game.cfg_num('BlKeping', 1000)::bigint;
begin
  if game.bl_fase() <> 'tutup' then return; end if;
  update game.config set value = '1' where key = 'BlDibayar' and value = '0';
  if not found then return; end if;
  for x in
    select t.player_id, p.character_name, count(*) n
      from game.bl_temu t join game.players p on p.player_id = t.player_id
     where t.urutan > 0 and t.at >= game.bl_waktu('BlMulai')
     group by t.player_id, p.character_name
     order by count(*) desc, max(t.at), t.player_id
  loop
    perform game.keping_add(x.player_id, x.n * v_keping, 'bulan', 'hadiah Mencari Dua Belas Bulan');
    perform game.log(x.player_id, 'Bulan sudah kembali ke langit. Nenek Ulin membayar jasamu: ' || x.n || ' bulan, ' || (x.n * v_keping) || ' Keping Rantau.');
    if coalesce(array_length(v_tiga, 1), 0) < 3 then v_tiga := v_tiga || (x.character_name || ' (' || x.n || ')'); end if;
  end loop;
  update game.player_quests set done_at = coalesce(done_at, now()), data = coalesce(data, '{}'::jsonb) - 'kunci' - 'kunciJ' - 'rute' where quest_id = 'bulan';
  delete from game.bl_sumpah;
  perform game.bl_siar('tutup', 'Bulan sudah kembali ke langit.'
    || case when array_length(v_tiga, 1) > 0 then ' Pemburu terbaik: ' || array_to_string(v_tiga, ', ') || '. Kepingnya sudah kubagikan.' else '' end);
end $$;

create or replace function game.bl_papan(p_pid uuid) returns jsonb
language sql stable as $$
  with t as (
    select t.player_id, count(*)::int n, row_number() over (order by count(*) desc, max(t.at), t.player_id)::int r
      from game.bl_temu t where t.urutan > 0 and t.at >= game.bl_batas() group by t.player_id)
  select coalesce(jsonb_agg(jsonb_build_object('r', t.r, 'n', coalesce(nullif(btrim(p.character_name), ''), 'Kapten'), 'b', t.n,
                                               'k', t.n * game.cfg_num('BlKeping', 1000)::int, 'aku', t.player_id = p_pid) order by t.r), '[]'::jsonb)
    from t join game.players p on p.player_id = t.player_id where t.r <= 8 or t.player_id = p_pid
$$;

-- Key 'bulan' di getGameState. NULL = tidak berlaku: gosip, bilah, tombol, dan kartu ikut hilang di klien.
create or replace function game.bl_view(p_pid uuid) returns jsonb
language plpgsql as $$
declare
  v_fase text := game.bl_fase(); v_uji boolean; q game.player_quests; v jsonb; b record; v_menit int := greatest(1, game.cfg_num('BlMenitPetunjuk', 10))::int;
  v_bulan jsonb := '[]'::jsonb; v_n int; v_st text; v_next timestamptz; v_berikut timestamptz := game.bl_waktu('BlTutup'); v_lanjut jsonb; v_hari jsonb; v_tgl date;
  v_city text; v_kunci timestamptz; v_kunciJ timestamptz; v_sumpah jsonb; v_lepas int;
begin
  if v_fase = 'off' then return null; end if;
  if v_fase = 'tutup' then
    if coalesce(game.cfg('BlDibayar'), '0') = '0' then perform game.bl_tutup(); end if;
    return null;
  end if;
  v_uji := game.bl_uji(p_pid);
  if (v_fase = 'sepi' and not v_uji) or not game.bl_peserta(p_pid) then return null; end if;

  select * into q from game.player_quests where player_id = p_pid and quest_id = 'bulan';
  v := jsonb_build_object('kenal', q.player_id is not null, 'now', game.bl_ms(clock_timestamp()), 'uji', v_uji,
                          'selesai', game.bl_ms(case when v_uji then game.bl_waktu('BlMulai') else game.bl_waktu('BlTutup') end));
  if q.player_id is null then return v; end if;
  if v_uji then v_berikut := game.bl_waktu('BlMulai'); end if;

  for b in select j.no, j.buka, m.isi from game.bl_jadwal() j join game.bl_bulan m on m.no = j.no where v_uji or now() >= j.buka order by j.no loop
    v_n := case when v_uji then 3 else least(3, floor(extract(epoch from (now() - b.buka)) / 60 / v_menit))::int end;
    v_st := case when game.bl_punya(p_pid, b.no) then 'temu' when game.bl_penuh(b.no) then 'habis' else 'buka' end;
    v_next := case when v_n < 3 then b.buka + make_interval(mins => (v_n + 1) * v_menit) end;
    if v_next is not null and v_st = 'buka' then v_berikut := least(v_berikut, v_next); end if;
    v_bulan := v_bulan || (jsonb_build_object('no', b.no, 'nama', game.bl_nama(b.no), 'st', v_st, 'teks', b.isi ->> 'teks',
      'petunjuk', (select coalesce(jsonb_agg(x order by o), '[]'::jsonb) from jsonb_array_elements(b.isi -> 'petunjuk') with ordinality y(x, o) where o <= v_n),
      'next', case when v_st = 'buka' then game.bl_ms(v_next) end, 'jawab', b.isi ->> 'jenis' = 'jawab')
      || case when v_st = 'temu' and b.isi ? 'akhir' then jsonb_build_object('akhir', b.isi -> 'akhir') else '{}'::jsonb end);
    if not v_uji and now() < b.buka + interval '30 minutes' then perform game.bl_siar('buka:' || b.no, game.bl_nama(b.no) || ' mulai berbisik.'); end if;
  end loop;

  select jsonb_build_object('no', j.no, 'nama', game.bl_nama(j.no), 'buka', game.bl_ms(j.buka)), j.buka into v_lanjut, v_next from game.bl_jadwal() j where j.buka > now() order by j.buka limit 1;
  if v_next is not null and not v_uji then v_berikut := least(v_berikut, v_next); end if;
  -- jadwal hari ini; sesudah bulan terakhir hari ini terbuka lebih dari 3 jam, atau sebelum event, tampilkan hari berikutnya
  select min((j.buka at time zone 'Asia/Jakarta')::date) into v_tgl from game.bl_jadwal() j where j.buka > now() - interval '3 hours';
  v_tgl := coalesce(v_tgl, (select max((j.buka at time zone 'Asia/Jakarta')::date) from game.bl_jadwal() j));
  select jsonb_agg(jsonb_build_object('no', j.no, 'nama', game.bl_nama(j.no), 'buka', game.bl_ms(j.buka),
           'st', case when game.bl_punya(p_pid, j.no) then 'temu' when j.buka > now() then 'nanti' when game.bl_penuh(j.no) then 'habis' else 'buka' end) order by j.no)
    into v_hari from game.bl_jadwal() j where (j.buka at time zone 'Asia/Jakarta')::date = v_tgl;

  v_kunci := (q.data ->> 'kunci')::timestamptz; v_kunciJ := (q.data ->> 'kunciJ')::timestamptz;
  if v_kunci > now() then v := v || jsonb_build_object('kunci', game.bl_ms(v_kunci)); v_berikut := least(v_berikut, v_kunci); end if;
  if v_kunciJ > now() then v := v || jsonb_build_object('kunciJ', game.bl_ms(v_kunciJ)); v_berikut := least(v_berikut, v_kunciJ); end if;

  select jsonb_build_object('no', s.no, 'habis', game.bl_ms(s.at + interval '60 seconds'),
           'n', (select count(*) from game.bl_sumpah o join game.player_location l on l.player_id = o.player_id where o.no = s.no and o.kota = s.kota and l.city_id = o.kota
                   and coalesce(l.destination_city_id, '') = '' and o.at > now() - interval '60 seconds'),
           'kata', m.isi -> 'kata' ->> 'sumpah')
    into v_sumpah from game.bl_sumpah s join game.bl_bulan m on m.no = s.no
   where s.player_id = p_pid and s.at > now() - interval '60 seconds' order by s.at desc limit 1;
  if v_sumpah is not null then v := v || jsonb_build_object('sumpah', v_sumpah); end if;

  v_city := case when game.in_transit(p_pid) then null else game.current_city(p_pid) end;
  if v_city = 'bjorneo' then v := v || jsonb_build_object('papan', game.bl_papan(p_pid)); end if;
  select count(*) into v_lepas from game.bl_temu t where t.player_id = p_pid and t.at >= game.bl_batas();
  return v || jsonb_build_object('bulan', v_bulan, 'lanjut', v_lanjut, 'hari', coalesce(v_hari, '[]'::jsonb), 'punya', v_lepas,
                                 'keping', game.cfg_num('BlKeping', 1000)::int, 'berikut', game.bl_ms(v_berikut));
end $$;

-- ---------------------------------------------------------------------
-- api_bulan: ['status'] · ['temui'] · ['tatap'] · ['jawab', teks]
-- ---------------------------------------------------------------------
create or replace function public.api_bulan(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_me game.players := game.me(true); v_pid uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'status'));
  loc game.player_location; q game.player_quests; v_uji boolean := game.bl_uji(v_pid); v_transit boolean; b record; j text; r text; v_kota jsonb;
  v_temu jsonb := '[]'::jsonb; v_dekat boolean := false; v_penuh text; v_air text; v_sumpah boolean := false; v_n int; o record; v_teks text; v_menit int;
begin
  if v_act = 'status' then return jsonb_build_object('bulan', game.bl_view(v_pid)); end if;
  if v_act not in ('temui', 'tatap', 'jawab') then raise exception 'Aksi tidak dikenal.'; end if;
  if game.bl_fase() <> 'buka' and not v_uji then raise exception 'Bulan sudah kembali ke langit, Kapten.'; end if;
  if not game.bl_peserta(v_pid) then raise exception 'Belum ada urusanmu di sini, Kapten.'; end if;
  select * into loc from game.player_location where player_id = v_pid;
  if jsonb_typeof(loc.pending_encounter) = 'object' then raise exception 'Pertempuran masih berlangsung.'; end if;
  v_transit := coalesce(loc.destination_city_id, '') <> '';

  if v_act = 'temui' then
    if v_transit or loc.city_id <> 'bjorneo' then raise exception 'Nenek Ulin ada di mercusuar Bjorneo.'; end if;
    insert into game.player_quests(player_id, quest_id, step, data)
    values (v_pid, 'bulan', 1, jsonb_build_object('rute', jsonb_build_array(jsonb_build_object('k', loc.city_id, 't', game.now_ms()))))
    on conflict (player_id, quest_id) do nothing;
    return jsonb_build_object('hasil', 'kenal', 'bulan', game.bl_view(v_pid));
  end if;

  select * into q from game.player_quests where player_id = v_pid and quest_id = 'bulan' for update;
  if not found then raise exception 'Kau belum tahu apa yang harus dicari.'; end if;

  if v_act = 'jawab' then
    if v_transit or loc.city_id <> 'bjorneo' then raise exception 'Nenek Ulin ada di mercusuar Bjorneo.'; end if;
    if coalesce((q.data ->> 'kunciJ')::timestamptz, now()) > now() then raise exception 'Nenek Ulin masih memikirkan jawabanmu tadi. Tunggu sebentar.'; end if;
    v_teks := btrim(regexp_replace(lower(left(coalesce(game.arg(a, 1), ''), 80)), '[^a-z ]', '', 'g'));
    if v_teks = '' then raise exception 'Tulis dulu jawabanmu, Kapten.'; end if;
    select m.no, m.isi into b from game.bl_bulan m join game.bl_jadwal() w on w.no = m.no
     where m.isi ->> 'jenis' = 'jawab' and (v_uji or now() >= w.buka) and not game.bl_punya(v_pid, m.no) order by m.no limit 1;
    if not found then raise exception 'Belum ada yang ia tanyakan kepadamu.'; end if;
    if b.isi -> 'jawab' ? v_teks then
      r := game.bl_catat(v_pid, b.no);
      return jsonb_build_object('hasil', case when r = 'penuh' then 'penuh' else 'temu' end, 'temu', case when r = 'penuh' then '[]'::jsonb else jsonb_build_array(b.no) end, 'bulan', game.bl_view(v_pid));
    end if;
    update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('kunciJ', now() + make_interval(mins => greatest(1, game.cfg_num('BlDekatMenit', 5))::int)), updated_at = now()
     where player_id = v_pid and quest_id = 'bulan';
    return jsonb_build_object('hasil', 'salah', 'bulan', game.bl_view(v_pid));
  end if;

  -- tatap langit: satu kali memeriksa semua bulan yang sudah terbuka
  if coalesce((q.data ->> 'kunci')::timestamptz, now()) > now() then raise exception 'Matamu masih silau, Kapten. Tunggu sebentar.'; end if;
  if not exists (select 1 from game.bl_bulan m join game.bl_jadwal() w on w.no = m.no where v_uji or now() >= w.buka) then raise exception 'Belum ada bulan yang berbisik.'; end if;
  for b in select m.no, m.isi from game.bl_bulan m join game.bl_jadwal() w on w.no = m.no where v_uji or now() >= w.buka order by m.no loop
    j := b.isi ->> 'jenis'; v_kota := coalesce(b.isi -> 'kota', '[]'::jsonb);
    if j = 'jawab' or (j <> 'bersama' and game.bl_punya(v_pid, b.no)) then continue; end if;
    if j = 'laut' then
      if not v_transit or loc.city_id is distinct from v_kota ->> 0 or loc.destination_city_id is distinct from v_kota ->> 1 then continue; end if;
    elsif v_transit or loc.city_id is distinct from v_kota ->> -1 then continue;
    end if;
    if not game.bl_saat(b.isi ->> 'waktu') then continue; end if;
    if j <> 'bersama' and game.bl_penuh(b.no) and not v_uji then v_penuh := game.bl_nama(b.no); continue; end if;
    if j = 'pancing' then v_air := coalesce(b.isi -> 'kata' ->> 'air', 'Bayangannya ada di air, bukan di langit.'); continue; end if;
    if coalesce(b.isi ->> 'barang', '') <> '' and game.item_qty(v_pid, b.isi ->> 'barang') < 1 then v_dekat := true; continue; end if;
    if j = 'rute' and not game.bl_rute(q.data -> 'rute', v_kota) then v_dekat := true; continue; end if;
    if j = 'bersama' then
      -- serempak dalam 60 detik di kota yang sama; yang sudah menemukan boleh membantu
      perform pg_advisory_xact_lock(hashtext('bl_temu'));
      insert into game.bl_sumpah(player_id, no, kota, at) values (v_pid, b.no, loc.city_id, clock_timestamp())
      on conflict (player_id, no) do update set kota = excluded.kota, at = excluded.at;
      select count(*) into v_n from game.bl_sumpah s join game.player_location l on l.player_id = s.player_id
       where s.no = b.no and s.kota = loc.city_id and s.at > clock_timestamp() - interval '60 seconds' and l.city_id = s.kota and coalesce(l.destination_city_id, '') = '';
      if v_n >= greatest(1, coalesce((b.isi ->> 'orang')::int, 3)) then
        for o in select s.player_id from game.bl_sumpah s join game.player_location l on l.player_id = s.player_id
                  where s.no = b.no and s.kota = loc.city_id and s.at > clock_timestamp() - interval '60 seconds' and l.city_id = s.kota and coalesce(l.destination_city_id, '') = ''
                  order by s.at loop
          r := game.bl_catat(o.player_id, b.no);
          if o.player_id = v_pid then if r = 'baru' then v_temu := v_temu || to_jsonb(b.no); elsif r = 'penuh' then v_penuh := game.bl_nama(b.no); else v_sumpah := true; end if; end if;
        end loop;
      else v_sumpah := true;
      end if;
      continue;
    end if;
    r := game.bl_catat(v_pid, b.no);
    if r = 'baru' then v_temu := v_temu || to_jsonb(b.no); elsif r = 'penuh' then v_penuh := game.bl_nama(b.no); end if;
  end loop;

  if jsonb_array_length(v_temu) > 0 then return jsonb_build_object('hasil', 'temu', 'temu', v_temu, 'bulan', game.bl_view(v_pid)); end if;
  if v_sumpah then return jsonb_build_object('hasil', 'sumpah', 'bulan', game.bl_view(v_pid)); end if;
  if v_penuh is not null then return jsonb_build_object('hasil', 'penuh', 'nama', v_penuh, 'bulan', game.bl_view(v_pid)); end if;
  if v_air is not null then return jsonb_build_object('hasil', 'air', 'pesan', v_air, 'bulan', game.bl_view(v_pid)); end if;
  v_menit := greatest(1, case when v_dekat then game.cfg_num('BlDekatMenit', 5) else game.cfg_num('BlKunciMenit', 15) end)::int;
  update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('kunci', now() + make_interval(mins => v_menit)), updated_at = now()
   where player_id = v_pid and quest_id = 'bulan';
  return jsonb_build_object('hasil', case when v_dekat then 'dekat' else 'kosong' end, 'bulan', game.bl_view(v_pid));
end $$;
select game.expose('api_bulan');

-- ---------------------------------------------------------------------
-- Jenis pancing: satu tarikan kail (dapat atau lepas) di tempat dan waktu yang benar.
-- ---------------------------------------------------------------------
create or replace function game.bl_pancing(p_pid uuid) returns int
language plpgsql stable as $$
declare b record; l game.player_location; v_uji boolean;
begin
  if p_pid is null then return null; end if;
  v_uji := game.bl_uji(p_pid);
  if (game.bl_fase() <> 'buka' and not v_uji) or not game.bl_peserta(p_pid)
     or not exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 'bulan') then return null; end if;
  select * into l from game.player_location where player_id = p_pid;
  if coalesce(l.destination_city_id, '') <> '' then return null; end if;
  for b in select m.no, m.isi from game.bl_bulan m join game.bl_jadwal() w on w.no = m.no where m.isi ->> 'jenis' = 'pancing' and (v_uji or now() >= w.buka) order by m.no loop
    if l.city_id = b.isi -> 'kota' ->> -1 and game.bl_saat(b.isi ->> 'waktu') and not game.bl_punya(p_pid, b.no)
       and (coalesce(b.isi ->> 'barang', '') = '' or game.item_qty(p_pid, b.isi ->> 'barang') >= 1) then return b.no; end if;
  end loop;
  return null;
end $$;

do $$
begin
  drop function if exists game.api_mgfishreel_bl(jsonb);
  alter function public.api_mgfishreel(jsonb) rename to api_mgfishreel_bl;
  alter function public.api_mgfishreel_bl(jsonb) set schema game;
end $$;
revoke all on function game.api_mgfishreel_bl(jsonb) from public, anon, authenticated;
create or replace function public.api_mgFishReel(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_no int; r jsonb;
begin
  begin v_no := game.bl_pancing(v_pid); exception when others then v_no := null; raise warning '[bulan] pancing: %', sqlerrm; end;   -- diperiksa dulu: umpan bisa terpakai oleh tarikan ini
  r := game.api_mgfishreel_bl(a);
  if v_no is not null then
    begin
      if game.bl_catat(v_pid, v_no) = 'baru' then r := r || jsonb_build_object('bulanTemu', v_no, 'bulan', game.bl_view(v_pid)); end if;
    exception when others then raise warning '[bulan] pancing: %', sqlerrm;
    end;
  end if;
  return r;
end $$;
select game.expose('api_mgfishreel');

-- ---------------------------------------------------------------------
-- api_gmBulan (GM): ['status'] · ['isi', teksJSON] · ['on', '0'|'1'] · ['ulang'] (hapus hasil uji milik GM sendiri)
-- Isi jawaban tidak pernah dikirim balik.
-- ---------------------------------------------------------------------
create or replace function public.api_gmBulan(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_id uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status')); v_isi jsonb; x jsonb; v_no int; v_jenis text;
begin
  if not game.is_gm(v_id) then raise exception 'Perintah ini khusus GM.'; end if;
  if v_act = 'isi' then
    begin v_isi := game.arg(a, 1)::jsonb; exception when others then raise exception 'Teksnya tidak lengkap. Salin ulang seluruh isi berkas, dari [ sampai ].'; end;
    if jsonb_typeof(v_isi) is distinct from 'array' or jsonb_array_length(v_isi) <> 12 then raise exception 'Harus berisi 12 bulan. Salin ulang seluruh isi berkas.'; end if;
    if (select count(distinct (e ->> 'no')::int) from jsonb_array_elements(v_isi) e where (e ->> 'no')::int between 1 and 12) <> 12 then raise exception 'Nomor bulan tidak lengkap 1 sampai 12.'; end if;
    for x in select e from jsonb_array_elements(v_isi) e loop
      v_no := (x ->> 'no')::int; v_jenis := x ->> 'jenis';
      if length(btrim(coalesce(x ->> 'teks', ''))) < 10 or jsonb_typeof(x -> 'petunjuk') is distinct from 'array' or jsonb_array_length(x -> 'petunjuk') <> 3 then raise exception 'Bulan %: teka-teki atau petunjuknya tidak lengkap.', v_no; end if;
      if v_jenis is null or v_jenis not in ('tatap', 'laut', 'pancing', 'rute', 'bersama', 'jawab') then raise exception 'Bulan %: jenis tidak dikenal.', v_no; end if;
      if coalesce(x ->> 'waktu', 'bebas') not in ('bebas', 'malam', 'senja', 'siang', 'fajar') then raise exception 'Bulan %: waktu tidak dikenal.', v_no; end if;
      if v_jenis = 'jawab' then
        if jsonb_typeof(x -> 'jawab') is distinct from 'array' or jsonb_array_length(x -> 'jawab') < 1 then raise exception 'Bulan %: jawabannya kosong.', v_no; end if;
      elsif jsonb_typeof(x -> 'kota') is distinct from 'array' or jsonb_array_length(x -> 'kota') < (case when v_jenis in ('laut', 'rute') then 2 else 1 end)
         or exists (select 1 from jsonb_array_elements_text(x -> 'kota') k where not exists (select 1 from game.cities c where c.city_id = k)) then raise exception 'Bulan %: kotanya tidak dikenal.', v_no;
      end if;
      if coalesce(x ->> 'barang', '') <> '' and not exists (select 1 from game.commodities c where c.id = x ->> 'barang' and c.active) then raise exception 'Bulan %: barangnya tidak dikenal.', v_no; end if;
    end loop;
    insert into game.bl_bulan(no, isi, at) select (e ->> 'no')::int, e - 'no', now() from jsonb_array_elements(v_isi) e
    on conflict (no) do update set isi = excluded.isi, at = excluded.at;
    perform game.log(v_id, 'GM Dua Belas Bulan: isi teka-teki tersimpan.');
  elsif v_act = 'on' then
    perform game.cfg_set('BlOn', case when game.arg(a, 1) = '1' then '1' else '0' end);
    perform game.log(v_id, 'GM Dua Belas Bulan: ' || case when game.arg(a, 1) = '1' then 'dinyalakan.' else 'dimatikan.' end);
  elsif v_act = 'ulang' then
    delete from game.bl_temu where player_id = v_id and urutan = 0;
    delete from game.bl_sumpah where player_id = v_id;
    delete from game.player_quests where player_id = v_id and quest_id = 'bulan';
  elsif v_act <> 'status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return jsonb_build_object('on', coalesce(game.cfg('BlOn'), '0') = '1', 'fase', game.bl_fase(), 'terisi', (select count(*) from game.bl_bulan),
    'mulai', game.bl_ms(game.bl_waktu('BlMulai')), 'tutup', game.bl_ms(game.bl_waktu('BlTutup')), 'dibayar', coalesce(game.cfg('BlDibayar'), '0') = '1',
    'jatah', game.cfg_num('BlJatah', 12)::int, 'peserta', (select count(*) from game.player_quests where quest_id = 'bulan'),
    'temuan', (select coalesce(jsonb_agg(jsonb_build_object('nama', game.bl_nama(j.no), 'n', game.bl_penemu(j.no), 'buka', game.bl_ms(j.buka)) order by j.no), '[]'::jsonb) from game.bl_jadwal() j),
    'bulan', game.bl_view(v_id));
end $$;
select game.expose('api_gmbulan');

revoke all on function game.bl_nama(int), game.bl_waktu(text), game.bl_ms(timestamptz), game.bl_jadwal(), game.bl_fase(), game.bl_uji(uuid), game.bl_peserta(uuid), game.bl_batas(),
  game.bl_punya(uuid, int), game.bl_penemu(int), game.bl_penuh(int), game.bl_hari(), game.bl_saat(text), game.bl_awal_malam(), game.bl_rute(jsonb, jsonb), game.bl_siar(text, text),
  game.bl_catat(uuid, int), game.bl_tiba(), game.bl_tutup(), game.bl_papan(uuid), game.bl_view(uuid), game.bl_pancing(uuid) from public, anon, authenticated;
