-- =====================================================================
-- 0230: quest singkat "Besi yang Belum Dingin" (25 Des, 10.00-17.30 WIB).
--   Tassyaaa (FreeYork): tiga kali tempa pengait. Mutu tertinggi menang; bila sama, yang lebih awal.
--   Skor sendiri langsung terlihat, peringkat dibuka saat quest ditutup.
--   Kapten yang belum bisa ke FreeYork menyetor 20 Besi di galangan Sunda Empire (dibayar langsung).
--   Skor TIDAK dipercaya dari klien: klien mengirim catatan tekan-lepas, server menghitung ulang (bd_hitung).
--
--   Config: BdOn (0 = mati), BdGosip, BdMulai, BdTutup, BdAkhir (papan hasil hilang), BdCoba, BdBesi, BdSetorKeping,
--   BdHadiah (juara 1,2,3), BdBonusTinggi (juara mutu), BdBonusCepat (tempaan tercepat bermutu >= BdCepatMin),
--   BdDibayar (penanda sudah cair), BdPenguji (GM & FiturPenguji: tempa uji sebelum BdMulai, tidak dihitung).
--
--   Ikut di sini: hari tenang JD (JdTenang) juga tanpa bajak laut acak.
-- Idempoten.
-- =====================================================================
insert into game.config(key, value) values
  ('BdOn', '1'), ('BdPenguji', '0'), ('BdDibayar', '0'),
  ('BdGosip', '2026-12-25T05:00:00+07:00'), ('BdMulai', '2026-12-25T10:00:00+07:00'),
  ('BdTutup', '2026-12-25T17:30:00+07:00'), ('BdAkhir', '2026-12-26T00:00:00+07:00'),
  ('BdCoba', '3'), ('BdBesi', '20'), ('BdSetorKeping', '200'),
  ('BdHadiah', '2500,1800,1000'), ('BdBonusTinggi', '1000'), ('BdBonusCepat', '1000'), ('BdCepatMin', '70')
on conflict (key) do nothing;

create table if not exists game.bd_tempa (
  player_id uuid not null references game.players(player_id) on delete cascade on update cascade,
  ke        int not null,              -- 1..BdCoba; 0 = tempa uji (GM), tidak dihitung
  mulai     timestamptz not null default clock_timestamp(),
  selesai   timestamptz,               -- null = ditinggal, tetap memakan satu kesempatan
  skor      int,
  tik       int,                       -- lama tempa, 1 tik = 10 ms, sejak ububan pertama ditahan
  log       jsonb,
  primary key (player_id, ke)
);
alter table game.bd_tempa enable row level security;

create table if not exists game.bd_setor (
  player_id uuid primary key references game.players(player_id) on delete cascade on update cascade,
  at        timestamptz not null default now()
);
alter table game.bd_setor enable row level security;

create or replace function game.bd_jam(p_key text) returns timestamptz
language sql stable as $$ select nullif(btrim(coalesce(game.cfg(p_key), '')), '')::timestamptz $$;

create or replace function game.bd_ms(p_t timestamptz) returns bigint
language sql immutable as $$ select (extract(epoch from p_t) * 1000)::bigint $$;

create or replace function game.bd_uji(p_pid uuid) returns boolean
language sql stable as $$ select game.is_gm(p_pid) or game.fitur_on(p_pid, 'BdPenguji') $$;

-- off · sepi (belum ada gosip) · tunggu · buka · hasil
create or replace function game.bd_fase() returns text
language sql stable as $$
  select case
    when coalesce(game.cfg('BdOn'), '0') <> '1' or game.bd_jam('BdMulai') is null or game.bd_jam('BdTutup') is null then 'off'
    when now() >= coalesce(game.bd_jam('BdAkhir'), game.bd_jam('BdTutup')) then 'off'
    when now() >= game.bd_jam('BdTutup') then 'hasil'
    when now() >= game.bd_jam('BdMulai') then 'buka'
    when now() >= coalesce(game.bd_jam('BdGosip'), game.bd_jam('BdMulai')) then 'tunggu'
    else 'sepi' end
$$;

-- ---------------------------------------------------------------------
-- Hitung ulang satu tempaan. Aturan HARUS sama dengan TEMPA_INTI di web/src/LimaTanganGames.html
-- (tes 0230 membandingkan keduanya). Semua bilangan bulat; panas dalam persepuluhribu.
--   log = [[tik, kode], ...]   kode 1 = ububan ditahan, 0 = dilepas, 2 = ketuk palu / celup
-- ---------------------------------------------------------------------
create or replace function game.bd_hitung(p_log jsonb) returns jsonb
language plpgsql immutable as $$
declare
  c_maks constant int := 12000;   -- 2 menit
  v_n int; i int; tt int[]; kk int[]; v_t int; v_k int; sampai int;
  t int := 0; ph int := 1; h int := 1800; n int := 0; tep int := 0; dek int := 0; burns int := 0; cold int := 0;
  terbakar boolean := false; bell boolean := false; sw int := 0; akhir_ketuk int := -999; ct int := 0; q int; selesai boolean := false;
  pos int; w int; v_skor int;
begin
  if p_log is null or jsonb_typeof(p_log) <> 'array' then return null; end if;
  v_n := jsonb_array_length(p_log);
  if v_n < 1 or v_n > 1500 then return null; end if;
  begin
    select array_agg((e ->> 0)::int order by o), array_agg((e ->> 1)::int order by o) into tt, kk
      from jsonb_array_elements(p_log) with ordinality x(e, o);
  exception when others then return null; end;
  if tt[1] is distinct from 0 or kk[1] is distinct from 1 then return null; end if;   -- jam mulai saat ububan pertama ditahan
  for i in 1 .. v_n + 1 loop
    if i <= v_n then
      v_t := tt[i]; v_k := kk[i];
      if v_t is null or v_k is null or v_t < t or v_t > c_maks or v_k not in (0, 1, 2) then return null; end if;
      sampai := v_t;
    else sampai := c_maks; end if;
    while t < sampai and not selesai loop
      t := t + 1;
      if ph <= 2 then
        h := least(10600, greatest(0, h + case when bell then 50 else -6 end));
        if h > 10000 and not terbakar then terbakar := true; burns := burns + 1; end if;
        if h < 9700 then terbakar := false; end if;
        if ph = 2 then sw := sw + 1; end if;
      else
        ct := ct + 1;
        if ct > 63 then
          h := h - 20;
          if h < 2000 then q := 0; selesai := true; end if;
        end if;
      end if;
      if t >= c_maks and not selesai then q := coalesce(q, 0); selesai := true; end if;
    end loop;
    exit when i > v_n;
    if selesai then return null; end if;              -- ada catatan sesudah tempaan berakhir
    if v_k = 1 then bell := true;
    elsif v_k = 0 then bell := false;
    elsif ph = 1 then
      if h between 7200 and 10000 then ph := 2; sw := 0; end if;
    elsif t - akhir_ketuk >= 30 then
      akhir_ketuk := t;
      if ph = 2 then
        pos := round(abs(sin(2 * pi() * (sw % 145) / 145.0::float8)) * 10000)::int;
        w := 1400 + 2600 * least(5500, greatest(0, h - 3000)) / 5500;
        if h < 3000 then cold := cold + 1;
        elsif pos * 10 <= w * 4 then tep := tep + 1;
        elsif pos <= w then dek := dek + 1; end if;
        n := n + 1; h := greatest(0, h - 1100);
        if n >= 8 then ph := 3; h := greatest(h, 10000); ct := 0; end if;
      else
        q := case when h between 6000 and 7800 then 20 when h between 5200 and 8600 then 10 else 0 end;
        selesai := true;
      end if;
    end if;
  end loop;
  v_skor := tep * 8 + dek * 5 + coalesce(q, 0) - burns * 10 - cold * 5 + case when burns = 0 and cold = 0 then 16 else 0 end;
  return jsonb_build_object('skor', least(100, greatest(0, v_skor)), 'tik', t, 'tepat', tep, 'dekat', dek, 'celup', coalesce(q, 0),
                            'terbakar', burns, 'dingin', cold, 'ketuk', n);
end $$;

-- Peringkat: tempaan terbaik tiap kapten (skor, lalu yang lebih awal). GM dan tempa uji tidak ikut; pengait retak (< 50) tidak ikut.
create or replace function game.bd_papan() returns table(r int, player_id uuid, nama text, skor int, tik int)
language sql stable as $$
  select (row_number() over (order by b.skor desc, b.selesai, b.player_id))::int, b.player_id,
         coalesce(nullif(btrim(p.character_name), ''), 'Kapten'), b.skor, b.tik
    from (select distinct on (t.player_id) t.player_id, t.skor, t.tik, t.selesai from game.bd_tempa t
           where t.ke > 0 and t.skor >= 50 and not game.is_gm(t.player_id)
           order by t.player_id, t.skor desc, t.selesai) b
    join game.players p on p.player_id = b.player_id
$$;

create or replace function game.bd_tercepat() returns table(player_id uuid, nama text, skor int, tik int)
language sql stable as $$
  select t.player_id, coalesce(nullif(btrim(p.character_name), ''), 'Kapten'), t.skor, t.tik
    from game.bd_tempa t join game.players p on p.player_id = t.player_id
   where t.ke > 0 and t.skor >= game.cfg_num('BdCepatMin', 70) and not game.is_gm(t.player_id)
   order by t.tik, t.selesai, t.player_id limit 1
$$;

-- Hadiah satu kapten menurut hasil akhir (juara + bonus mutu tertinggi + bonus tercepat)
create or replace function game.bd_hadiah(p_pid uuid) returns int
language sql stable as $$
  select (coalesce((select nullif(btrim((string_to_array(game.cfg('BdHadiah'), ','))[b.r]), '')::int
                           + case when b.r = 1 then game.cfg_num('BdBonusTinggi', 0) else 0 end
                      from game.bd_papan() b where b.player_id = p_pid and b.r <= 3), 0)
        + coalesce((select game.cfg_num('BdBonusCepat', 0) from game.bd_tercepat() c where c.player_id = p_pid), 0))::int
$$;

-- Tutup quest: bayar sekali.
create or replace function game.bd_tutup() returns void
language plpgsql as $$
declare x record; v_siar text; v_cepat text;
begin
  if coalesce(game.cfg('BdOn'), '0') <> '1' or game.bd_jam('BdTutup') is null or now() < game.bd_jam('BdTutup') then return; end if;
  update game.config set value = '1' where key = 'BdDibayar' and value = '0';
  if not found then return; end if;
  for x in select h.player_id, game.bd_hadiah(h.player_id) keping
             from (select b.player_id from game.bd_papan() b where b.r <= 3 union select c.player_id from game.bd_tercepat() c) h
            order by 1 loop
    if x.keping > 0 then
      perform game.keping_add(x.player_id, x.keping, 'besi', 'hadiah Besi yang Belum Dingin');
      perform game.log(x.player_id, 'Tassyaaa membuka catatan tungku. Hadiahmu: ' || x.keping || ' Keping Rantau.');
    end if;
  end loop;
  select string_agg('Kapten ' || b.nama || ' (' || b.skor || ')', ', ' order by b.r) into v_siar from game.bd_papan() b where b.r <= 3;
  select 'Kapten ' || c.nama into v_cepat from game.bd_tercepat() c;
  if v_siar is not null then
    begin
      perform game.bd_siar('Tungku FreeYork ditutup. Mutu terbaik: ' || v_siar || '.' || coalesce(' Palu tercepat: ' || v_cepat || '.', ''));
    exception when others then raise warning '[besi] siar gagal: %', sqlerrm; end;
  end if;
end $$;

create or replace function game.bd_siar(p_tx text) returns void
language plpgsql as $$
declare v_mid bigint; v_msg jsonb;
begin
  insert into game.mp_chat_channels as ch (channel, last_id) values ('g', 1)
  on conflict (channel) do update set last_id = ch.last_id + 1 returning last_id into v_mid;
  v_msg := jsonb_build_object('id', v_mid, 'p', 'sys', 'n', 'Tassyaaa', 'a', '', 'ts', game.now_ms(), 'city', 'freeyork', 'tx', p_tx);
  insert into game.mp_chat(channel, id, msg) values ('g', v_mid, v_msg);
  delete from game.mp_chat where channel = 'g' and id <= v_mid - 60;
  perform game.mp_rt('chat:global', 'chat', v_msg);
end $$;

-- Key 'besi' di getGameState. NULL = tidak berlaku (gosip & tombol ikut hilang di klien).
create or replace function game.bd_view(p_pid uuid) returns jsonb
language plpgsql as $$
declare v jsonb; v_fase text; v_uji boolean; v_city text; v_akses boolean; v_pakai int; v_coba int := greatest(1, game.cfg_num('BdCoba', 3))::int;
begin
  if coalesce(game.cfg('BdDibayar'), '1') = '0' and now() >= game.bd_jam('BdTutup') then perform game.bd_tutup(); end if;
  v_fase := game.bd_fase();
  v_uji := v_fase in ('sepi', 'tunggu') and game.bd_uji(p_pid);
  if v_fase = 'off' or (v_fase = 'sepi' and not v_uji) then return null; end if;
  v_city := case when game.in_transit(p_pid) then null else game.current_city(p_pid) end;
  v_akses := coalesce(v_city = 'freeyork', false) or coalesce(game.city_open(p_pid, 'freeyork'), false);
  select count(*) into v_pakai from game.bd_tempa where player_id = p_pid and ke > 0;
  v := jsonb_build_object('fase', case when v_fase = 'sepi' then 'tunggu' else v_fase end, 'uji', v_uji, 'akses', v_akses,
    'gosip', v_fase in ('tunggu', 'buka'),
    'mulai', game.bd_ms(game.bd_jam('BdMulai')), 'tutup', game.bd_ms(game.bd_jam('BdTutup')),
    'akhir', game.bd_ms(coalesce(game.bd_jam('BdAkhir'), game.bd_jam('BdTutup'))),
    'coba', v_coba, 'sisa', greatest(0, v_coba - v_pakai),
    'riwayat', (select coalesce(jsonb_agg(jsonb_build_object('ke', t.ke, 'skor', t.skor, 'tik', t.tik) order by t.ke), '[]'::jsonb)
                  from game.bd_tempa t where t.player_id = p_pid and (t.ke > 0 or v_uji)));
  if v_city = 'sunda_empire' and not v_akses then
    v := v || jsonb_build_object('setor', exists(select 1 from game.bd_setor where player_id = p_pid),
      'butuh', game.cfg_num('BdBesi', 20)::int, 'punya', coalesce(game.item_qty(p_pid, 'besi'), 0));
  end if;
  if v_fase = 'hasil' then
    v := v || jsonb_build_object(
      'papan', (select coalesce(jsonb_agg(jsonb_build_object('r', b.r, 'n', b.nama, 's', b.skor, 't', b.tik, 'aku', b.player_id = p_pid) order by b.r), '[]'::jsonb)
                  from game.bd_papan() b where b.r <= 10 or b.player_id = p_pid),
      'cepat', (select jsonb_build_object('n', c.nama, 's', c.skor, 't', c.tik, 'aku', c.player_id = p_pid) from game.bd_tercepat() c),
      'hadiah', game.bd_hadiah(p_pid));
  end if;
  return v;
end $$;

create or replace function public.api_besi(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_me game.players := game.me(true); v_pid uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'status'));
  v_fase text; v_uji boolean; v_ke int; v_coba int := greatest(1, game.cfg_num('BdCoba', 3))::int; t game.bd_tempa; v_h jsonb; v_hasil jsonb; v_n int;
begin
  if v_act = 'mulai' then
    v_fase := game.bd_fase();
    v_uji := v_fase in ('sepi', 'tunggu') and game.bd_uji(v_pid);
    if v_fase <> 'buka' and not v_uji then
      raise exception '%', case when v_fase = 'tunggu' then 'Tungkunya belum panas, Kapten.' else 'Tungkunya sudah ditutup, Kapten.' end;
    end if;
    if game.in_transit(v_pid) or game.current_city(v_pid) is distinct from 'freeyork' then raise exception 'Tungkunya ada di FreeYork, Kapten.'; end if;
    if coalesce(game.pasir_era(v_pid), 'kini') <> 'kini' then raise exception 'Tungku itu belum menyala di zaman ini.'; end if;
    if v_uji then
      v_ke := 0;
      delete from game.bd_tempa where player_id = v_pid and ke = 0;
    else
      -- tempaan paling lama 2 menit: yang mulai sesudah ini tidak akan sempat dicatat
      if now() > game.bd_jam('BdTutup') - interval '3 minutes' then raise exception 'Tassyaaa sedang memadamkan tungku. Terlambat, Kapten.'; end if;
      select coalesce(max(ke), 0) + 1 into v_ke from game.bd_tempa where player_id = v_pid and ke > 0;
      if v_ke > v_coba then raise exception 'Batang besimu sudah habis, Kapten.'; end if;
    end if;
    insert into game.bd_tempa(player_id, ke) values (v_pid, v_ke);
    v_hasil := jsonb_build_object('ke', v_ke);
  elsif v_act = 'selesai' then
    v_ke := game.arg_int(a, 1)::int;
    select * into t from game.bd_tempa where player_id = v_pid and ke = v_ke for update;
    if not found then raise exception 'Tempaan itu tidak tercatat.'; end if;
    if t.selesai is null then       -- kiriman ulang (jaringan putus) mengembalikan hasil yang sama
      if t.ke > 0 and now() >= game.bd_jam('BdTutup') then raise exception 'Catatan tungku sudah ditutup.'; end if;
      v_h := game.bd_hitung(game.arg_json(a, 2));
      -- tik klien tidak pernah lebih banyak daripada waktu nyata sejak tempaan dimulai
      if v_h is null or clock_timestamp() - t.mulai < make_interval(secs => greatest(0, (v_h ->> 'tik')::int / 100.0 - 1)) then
        raise exception 'Catatan tempaan tidak sah.';
      end if;
      update game.bd_tempa set selesai = clock_timestamp(), skor = (v_h ->> 'skor')::int, tik = (v_h ->> 'tik')::int, log = game.arg_json(a, 2)
       where player_id = v_pid and ke = v_ke returning * into t;
      if t.ke > 0 then perform game.log(v_pid, 'Tungku FreeYork: pengait ke-' || t.ke || ', mutu ' || t.skor || '.'); end if;
    end if;
    v_hasil := jsonb_build_object('ke', t.ke, 'skor', t.skor, 'tik', t.tik);
  elsif v_act = 'setor' then
    if game.bd_fase() <> 'buka' then raise exception 'Kiriman besi belum dibuka atau sudah ditutup, Kapten.'; end if;
    if game.in_transit(v_pid) or game.current_city(v_pid) is distinct from 'sunda_empire' then raise exception 'Besi dikumpulkan di galangan Sunda Empire.'; end if;
    if coalesce(game.pasir_era(v_pid), 'kini') <> 'kini' then raise exception 'Belum ada yang mengumpulkan besi di zaman ini.'; end if;
    if game.city_open(v_pid, 'freeyork') then raise exception 'FreeYork butuh tanganmu, bukan besimu, Kapten.'; end if;
    if exists(select 1 from game.bd_setor where player_id = v_pid) then raise exception 'Besimu sudah diterima, Kapten.'; end if;
    v_n := greatest(1, game.cfg_num('BdBesi', 20))::int;
    if coalesce(game.item_qty(v_pid, 'besi'), 0) < v_n then raise exception 'Besi di palkamu belum cukup.'; end if;
    perform game.adjust_inventory(v_pid, 'besi', -v_n);
    insert into game.bd_setor(player_id) values (v_pid);
    perform game.keping_add(v_pid, game.cfg_num('BdSetorKeping', 200)::bigint, 'besi', 'setor besi untuk FreeYork');
    perform game.log(v_pid, v_n || ' Besi dikirim ke tungku FreeYork.');
    v_hasil := jsonb_build_object('keping', game.cfg_num('BdSetorKeping', 200)::int, 'jumlah', v_n);
  elsif v_act <> 'status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return jsonb_build_object('hasil', v_hasil, 'besi', game.bd_view(v_pid),
                            'keping', (select keping from game.players where player_id = v_pid));
end $$;
select game.expose('api_besi');

revoke all on function game.bd_view(uuid) from public, anon, authenticated;
revoke all on function game.bd_tutup() from public, anon, authenticated;
revoke all on function game.bd_siar(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Hari tenang JD: laut benar-benar tenang. Bajak laut acak ikut libur; bos dan pencegatan quest tidak disentuh.
-- Salinan 0214 + satu penjaga di awal. Harus tetap memanggil voy_roll_encounter_bay (dibaca 0202).
-- ---------------------------------------------------------------------
create or replace function game.voy_roll_encounter(p_pid uuid, p_dest text) returns jsonb
language plpgsql volatile as $$
declare v jsonb; b jsonb; asal text;
begin
  v := game.voy_roll_encounter_bay(p_pid, p_dest);
  begin
    if jsonb_typeof(v) = 'object' and v ->> 'randomPirate' = 'true' and game.jd_fase() = 'tenang' then return null; end if;
    if game.jd_fase() in ('cegat1', 'cegat2', 'serbu', 'gelanggang')
       and (v is null or jsonb_typeof(v) <> 'object' or v ->> 'jd' = 'true' or v ->> 'randomPirate' = 'true') then
      select city_id into asal from game.player_location where player_id = p_pid;
      if asal is distinct from p_dest and not game.jd_rute_aman(p_pid, asal, p_dest) and game.jd_bay_muncul(p_pid) then
        b := game.jd_bay_enc(p_pid);
        if b is not null then
          insert into game.jd_bayangan as t (player_id, temu, hari, hari_game) values (p_pid, 1, game.jd_hari(), game.game_day())
          on conflict (player_id) do update set temu = t.temu + 1, hari = excluded.hari, hari_game = excluded.hari_game;
          return b;
        end if;
      end if;
    end if;
  exception when others then
    raise warning '[jd bayangan] gagal: %', sqlerrm;
  end;
  return v;
end $$;
