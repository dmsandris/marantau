-- =====================================================================
-- 0213 · Mini quest "Panggilan Ratu Marlya" (event waktu terbatas)
--   Konsep: claude/KONSEP-Panggilan-Ratu-Marlya.md.
--   Peserta: kapten yang sudah tamat Quest 3 (Warwerwor). Tanpa gold: hadiah poin + Keping Rantau.
--   Alur: gosip lapau -> Marlya di Marie Regal -> 9 kabar (satu per satu, lapor balik) -> bekal istana.
--   Disimpan di game.player_quests (quest_id = 'marlya'): step 1 = kabar, 2 = bekal, 3 = tuntas.
--   Config: MrOn (0 = mati), MrMulai, MrSelesai, MrDibayar (penanda hadiah tiga teratas sudah cair),
--   MrPenguji (GM & FiturPenguji bisa main sebelum MrMulai).
--   Pasokan barang istimewa dimatikan GM lewat Panel Kelangkaan Barang (0135); quest ini tidak mengubahnya.
--   State klien: key 'marlya' (0010). Aman diulang.
-- =====================================================================

insert into game.config(key, value) values ('MrOn', '1'), ('MrPenguji', '0'), ('MrDibayar', '0') on conflict (key) do nothing;
-- Jadwal ditetapkan SEKALI pada deploy pertama: mulai 30 menit sesudah deploy (waktu uji GM).
-- Tutup 24 Des 23.59 WIB; bila deploy pertama sudah lewat 23 Des 18.00 WIB, diundur ke 25 Des 23.59 WIB.
insert into game.config(key, value) values
  ('MrMulai', to_char((now() + interval '30 minutes') at time zone 'Asia/Jakarta', 'YYYY-MM-DD"T"HH24:MI:SS"+07:00"')),
  ('MrSelesai', case when now() > timestamptz '2026-12-23T18:00:00+07:00' then '2026-12-25T23:59:59+07:00' else '2026-12-24T23:59:59+07:00' end)
on conflict (key) do nothing;

-- Sembilan orang yang dikabari. kel 1 = Mare Nusantara, kel 2 = pulau tersembunyi (selalu sesudahnya).
create or replace function game.mr_orang() returns table(id text, nama text, kota text, peran text, fem int, kel int, jawab text)
language sql immutable as $$
  values
    ('rizal',  'Uda Rizal',  'sunda_empire',  'bankir',     0, 1, '"Marlya yang suruh? Baiklah. Brankas ambo kunci dua kali, tapi meriam pelabuhan ambo buka. Sampaikan: Sunda siap."'),
    ('jufri',  'Bang Jufri', 'joungjava',     'saudagar',   0, 1, '"Perang lagi? Ya sudah. Lapak kugulung, gerobak kupinjamkan buat angkut peluru. Bilang pada Ratu, Joungjava ikut."'),
    ('popon',  'Ceu Popon',  'bjorneo',       'tukang',     1, 1, '"Aduh, Gusti. Palu saya sudah mau istirahat. Tapi kalau Ratu yang minta, lambung kalian saya pertebal. Bjorneo siap."'),
    ('made',   'Bli Made',   'skitraw',       'pustakawan', 0, 1, '"Saya sudah baca peta lama utara. Arusnya licik, tapi bisa dibaca. Sampaikan pada Ratu, catatannya saya siapkan."'),
    ('ronny',  'Om Ronny',   'toogood',       'gudang',     0, 1, '"Ssst. Jangan keras-keras. Gudang belakang masih penuh barang yang tak pernah tercatat. Bilang ke Ratu, pakai saja."'),
    ('rajo',   'Datuk Rajo', 'ikn',           'tukang',     0, 1, '"Paku, papan, tali. Itu jawabanku. Garuda boleh retak, tukangnya belum. Katakan pada Ratumu, IKN siap menempa."'),
    ('clara',  'Nona Clara', 'paradiso',      'pustakawan', 1, 2, '"Paradiso bukan cuma meja judi, Kapten. Nama para pemberani sudah saya catat satu-satu. Sampaikan: daftarnya siap."'),
    ('liong',  'Pak Liong',  'gading_island', 'tukang',     0, 2, '"Perahu lampion tak dibuat untuk perang. Tapi bisa membawa obor di malam gelap. Katakan, Gading tidak tinggal diam."'),
    ('varkam', 'Mas Varkam', 'otoland',       'gudang',     0, 2, '"Garam kami awetkan untuk musim susah. Rupanya musimnya sudah datang. Sampaikan, gudang Otoland terbuka."')
$$;

-- Bekal istana: Oli Hitam wajib (50), lima barang istimewa (maks 75 per jenis).
create or replace function game.mr_bekal() returns table(item text, butuh int, wajib boolean, urut int)
language sql immutable as $$
  values ('oli_hitam', 50, true, 1), ('keris', 75, false, 2), ('emas', 75, false, 3),
         ('jackdaniels', 75, false, 4), ('jhonnywalker', 75, false, 5), ('kayu_cendana', 75, false, 6)
$$;

create or replace function game.mr_uji(p_pid uuid) returns boolean
language sql stable as $$ select game.is_gm(p_pid) or game.fitur_on(p_pid, 'MrPenguji') $$;

-- 'off' | 'tunggu' | 'buka' | 'tutup'
create or replace function game.mr_fase(p_pid uuid) returns text
language plpgsql stable as $$
begin
  if coalesce(game.cfg('MrOn'), '0') <> '1' then return 'off'; end if;
  if now() > game.cfg('MrSelesai')::timestamptz then return 'tutup'; end if;
  if now() < game.cfg('MrMulai')::timestamptz and not game.mr_uji(p_pid) then return 'tunggu'; end if;
  return 'buka';
end $$;

create or replace function game.mr_peserta(p_pid uuid) returns boolean
language sql stable as $$
  select exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 'warwerwor' and done_at is not null)
$$;

-- Pengumuman di chat Dunia atas nama Ratu Marlya (gagal mengumumkan tidak membatalkan aksi pemain)
create or replace function game.mr_siar(p_tx text) returns void
language plpgsql as $$
declare v_mid bigint; v_msg jsonb;
begin
  insert into game.mp_chat_channels as ch (channel, last_id) values ('g', 1)
  on conflict (channel) do update set last_id = ch.last_id + 1 returning last_id into v_mid;
  v_msg := jsonb_build_object('id', v_mid, 'p', 'sys', 'n', 'Ratu Marlya', 'a', '', 'ts', game.now_ms(), 'city', 'marie_regal', 'tx', p_tx);
  insert into game.mp_chat(channel, id, msg) values ('g', v_mid, v_msg);
  delete from game.mp_chat where channel = 'g' and id <= v_mid - 60;
  perform game.mp_rt('chat:global', 'chat', v_msg);
exception when others then
  raise warning '[marlya] siar: %', sqlerrm;
end $$;

-- Papan Pemberani: poin terbanyak, lalu yang lebih dulu mencapainya. GM tidak ikut.
create or replace function game.mr_peringkat() returns table(peringkat int, pid uuid, nama text, poin int)
language sql stable as $$
  select (row_number() over (order by (q.data ->> 'poin')::int desc, (q.data ->> 't_poin')::bigint, p.player_id))::int,
         p.player_id, p.character_name, (q.data ->> 'poin')::int
    from game.player_quests q join game.players p on p.player_id = q.player_id
   where q.quest_id = 'marlya' and not game.is_gm(p.player_id)
$$;

-- Sesudah ditutup: hadiah tiga teratas cair SEKALI (+1500 / +1000 / +500 keping) dan diumumkan.
create or replace function game.mr_tutup() returns void
language plpgsql as $$
declare r record; v_nama text[] := '{}';
begin
  if coalesce(game.cfg('MrOn'), '0') <> '1' or now() <= game.cfg('MrSelesai')::timestamptz then return; end if;
  update game.config set value = '1' where key = 'MrDibayar' and value = '0';
  if not found then return; end if;
  for r in select * from game.mr_peringkat() where peringkat <= 3 order by peringkat loop
    perform game.keping_add(r.pid, (array[1500, 1000, 500])[r.peringkat], 'marlya', 'Panggilan Ratu Marlya: peringkat ' || r.peringkat);
    v_nama := v_nama || (r.peringkat || '. ' || r.nama);
  end loop;
  if cardinality(v_nama) > 0 then
    perform game.mr_siar('Panggilan Ratu Marlya ditutup. Para pemberani terdepan: ' || array_to_string(v_nama, ', ') || '. Istana mengingat nama kalian.');
  end if;
end $$;

-- Key 'marlya' di getGameState. NULL = tidak berlaku (gosip & tombol ikut hilang di klien).
-- Lokasi orang yang dicari TIDAK dikirim: hanya nama, plus 'sini' bila pemain sedang di pulau salah satu nama.
create or replace function game.mr_view(p_pid uuid) returns jsonb
language plpgsql as $$
declare v_fase text := game.mr_fase(p_pid); q game.player_quests; v jsonb; v_city text; v_st text; v_target text; o record;
begin
  if v_fase = 'tutup' then perform game.mr_tutup(); return null; end if;
  if v_fase <> 'buka' or not game.mr_peserta(p_pid) then return null; end if;
  v_city := game.current_city(p_pid);
  v := jsonb_build_object('selesai', (extract(epoch from game.cfg('MrSelesai')::timestamptz) * 1000)::bigint,
                          'step', 0, 'gosip', true, 'poin', 0, 'kabar', 0, 'total', (select count(*) from game.mr_orang()));
  select * into q from game.player_quests where player_id = p_pid and quest_id = 'marlya';
  if found then
    v_st := q.data ->> 'st';
    v := v || jsonb_build_object('step', q.step, 'gosip', false, 'st', v_st,
                                 'poin', (q.data ->> 'poin')::int, 'kabar', jsonb_array_length(q.data -> 'kabar'));
    if q.step = 1 then
      v_target := q.data -> 'urutan' ->> (q.data ->> 'ke')::int;
      v := v || jsonb_build_object('nama', (select jsonb_agg(m.nama order by m.id) from game.mr_orang() m));
      if v_st = 'cari' then v := v || jsonb_build_object('target', (select m.nama from game.mr_orang() m where m.id = v_target)); end if;
      select * into o from game.mr_orang() m where m.kota = v_city;
      if found then
        v := v || jsonb_build_object('sini', jsonb_build_object('kota', o.kota, 'peran', o.peran, 'nama', o.nama, 'fem', o.fem,
                                                               'target', v_st = 'cari' and o.id = v_target));
      end if;
    else
      v := v || jsonb_build_object('bekal', (select jsonb_agg(jsonb_build_object('item', b.item, 'nama', c.name, 'butuh', b.butuh, 'wajib', b.wajib,
                      'sudah', coalesce((q.data -> 'setor' ->> b.item)::int, 0), 'punya', coalesce(game.item_qty(p_pid, b.item), 0)) order by b.urut)
                    from game.mr_bekal() b join game.commodities c on c.id = b.item));
    end if;
  end if;
  if v_city = 'marie_regal' then
    v := v || jsonb_build_object('papan', (select coalesce(jsonb_agg(jsonb_build_object('n', p.nama, 'p', p.poin, 'aku', p.pid = p_pid) order by p.peringkat), '[]'::jsonb)
                                             from game.mr_peringkat() p where p.peringkat <= 10 or p.pid = p_pid));
  end if;
  return v;
end $$;

-- ---------------------------------------------------------------------
-- api_marlya([aksi, item])
--   status | jawab (Marie Regal) | sampaikan (pulau orang itu) | lapor (Marie Regal) | setor <item> (Marie Regal)
-- ---------------------------------------------------------------------
create or replace function public.api_marlya(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_me game.players := game.me(true); v_pid uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'status'));
  q game.player_quests; v_city text; v_ms bigint := game.now_ms(); o record; b record;
  v_urut jsonb; v_ke int; v_poin int; v_keping int := 0; v_tambah int := 0; v_ambil int; v_sudah int; v_data jsonb; v_extra jsonb := '{}'::jsonb;
begin
  if v_act <> 'status' then
    if game.mr_fase(v_pid) <> 'buka' then raise exception 'Panggilan itu tidak sedang berlaku, Kapten.'; end if;
    if not game.mr_peserta(v_pid) then raise exception 'Panggilan ini untuk kapten yang sudah mengenal Ratu Marlya.'; end if;
    if game.in_transit(v_pid) then raise exception 'Merapatlah dulu, Kapten.'; end if;
    v_city := game.current_city(v_pid);
    if v_act <> 'sampaikan' and v_city is distinct from 'marie_regal' then raise exception 'Ratu Marlya menunggumu di istana Marie Regal.'; end if;
    select * into q from game.player_quests where player_id = v_pid and quest_id = 'marlya' for update;

    if v_act = 'jawab' then
      if q.player_id is null then
        select jsonb_agg(m.id order by m.kel, md5(v_pid::text || m.id)) into v_urut from game.mr_orang() m;
        insert into game.player_quests(player_id, quest_id, step, data, started_at, updated_at)
        values (v_pid, 'marlya', 1, jsonb_build_object('urutan', v_urut, 'ke', 0, 'st', 'cari', 'kabar', '[]'::jsonb, 'setor', '{}'::jsonb, 'poin', 10, 't_poin', v_ms), now(), now())
        on conflict (player_id, quest_id) do nothing;
        if found then v_keping := 250; v_tambah := 10; end if;
      end if;

    elsif v_act = 'sampaikan' then
      if q.player_id is null or q.step <> 1 or q.data ->> 'st' <> 'cari' then raise exception 'Tidak ada kabar yang harus disampaikan sekarang.'; end if;
      select * into o from game.mr_orang() m where m.id = q.data -> 'urutan' ->> (q.data ->> 'ke')::int;
      if v_city is distinct from o.kota then raise exception 'Orang yang kau cari tidak ada di sini.'; end if;
      update game.player_quests set updated_at = now(),
             data = data || jsonb_build_object('st', 'lapor', 'kabar', (data -> 'kabar') || to_jsonb(o.id), 'poin', (data ->> 'poin')::int + 15, 't_poin', v_ms)
       where player_id = v_pid and quest_id = 'marlya';
      v_keping := 200; v_tambah := 15;
      v_extra := jsonb_build_object('orang', jsonb_build_object('nama', o.nama, 'peran', o.peran, 'fem', o.fem, 'kota', o.kota, 'jawab', o.jawab));

    elsif v_act = 'lapor' then
      if q.player_id is null or q.step <> 1 or q.data ->> 'st' <> 'lapor' then raise exception 'Belum ada yang perlu dilaporkan.'; end if;
      v_ke := (q.data ->> 'ke')::int + 1;
      if v_ke >= jsonb_array_length(q.data -> 'urutan') then
        update game.player_quests set step = 2, updated_at = now(), data = data || jsonb_build_object('st', null, 'ke', v_ke)
         where player_id = v_pid and quest_id = 'marlya';
      else
        update game.player_quests set updated_at = now(), data = data || jsonb_build_object('st', 'cari', 'ke', v_ke)
         where player_id = v_pid and quest_id = 'marlya';
      end if;

    elsif v_act = 'setor' then
      if q.player_id is null or q.step < 2 then raise exception 'Selesaikan dulu sembilan kabar, Kapten.'; end if;
      select * into b from game.mr_bekal() x where x.item = game.arg(a, 1);
      if not found then raise exception 'Istana tidak meminta barang itu.'; end if;
      v_sudah := coalesce((q.data -> 'setor' ->> b.item)::int, 0);
      if v_sudah >= b.butuh then raise exception 'Bekal itu sudah penuh.'; end if;
      v_ambil := least(b.butuh - v_sudah, coalesce(game.item_qty(v_pid, b.item), 0));
      if v_ambil <= 0 then raise exception 'Palkamu tidak membawa barang itu.'; end if;
      perform game.adjust_inventory(v_pid, b.item, -v_ambil);
      v_data := q.data || jsonb_build_object('setor', (q.data -> 'setor') || jsonb_build_object(b.item, v_sudah + v_ambil));
      if v_sudah + v_ambil >= b.butuh then
        v_tambah := case when b.wajib then 60 else 20 end; v_keping := 350;
        v_data := v_data || jsonb_build_object('poin', (v_data ->> 'poin')::int + v_tambah, 't_poin', v_ms);
      end if;
      update game.player_quests set data = v_data, updated_at = now(),
             step = case when b.wajib and v_sudah + v_ambil >= b.butuh then 3 else step end,
             done_at = case when b.wajib and v_sudah + v_ambil >= b.butuh then now() else done_at end
       where player_id = v_pid and quest_id = 'marlya';
      v_extra := jsonb_build_object('setor', jsonb_build_object('item', b.item, 'qty', v_ambil, 'penuh', v_sudah + v_ambil >= b.butuh, 'wajib', b.wajib));
      if b.wajib and v_sudah + v_ambil >= b.butuh and not game.is_gm(v_pid) then
        perform game.mr_siar('Kapten ' || v_me.character_name || ' menuntaskan Panggilan Ratu Marlya. Istana mencatat namanya.');
      end if;

    elsif v_act <> 'status' then
      raise exception 'Aksi tidak dikenal.';
    end if;

    if v_keping > 0 then perform game.keping_add(v_pid, v_keping, 'marlya', 'Panggilan Ratu Marlya: ' || v_act); end if;
  end if;

  return v_extra || jsonb_build_object('marlya', game.mr_view(v_pid), 'dapat', jsonb_build_object('keping', v_keping, 'poin', v_tambah),
                                       'keping', (select keping from game.players where player_id = v_pid));
end $$;
select game.expose('api_marlya');
