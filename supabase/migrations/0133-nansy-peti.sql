-- =====================================================================
-- 0133 · Buku Miss Nansy: "Peti yang Menunggu" (mini quest penutup Buku Pancing Legenda)
--
-- Penyerahan buku tetap lewat tab Buku Legenda (api_legendBook ['stumpy']), tapi kini memulai
-- mini quest, bukan langsung memberi gold:
--   1 felyx panik, memberi Tanda Terima          -> bawa ke coco epan (Javasche Bank, Joungjava)
--   2 coco epan tidak percaya begitu saja         -> minta validasi Paman Ocid (Arsip & Jam Agung, em pe'er de pe'er)
--   3 bantu Paman Ocid menyusun gudang arsip      -> Bukti Verifikasi (tangkapan 40 tahun lalu itu benar)
--   4 coco epan menangis, minta waktu 2 hari game -> kembali lagi
--   5 coco epan minta maaf, memberi Dokumen       -> bawa ke felyx
--   6 felyx membuka peti harta: 5.000.000 gold (NansyPetiGold)
-- Sesudahnya felyx menjual kopi Gading Island untuk kapten ini (paling banyak 7 karung per hari game).
--
-- quest_id 'nansy' di game.player_quests; state klien di key 'nansy' (hanya bila sudah dimulai).
-- Mini game Tata Gudang memakai pemeriksa yang sama dengan TheDuneks (game.dn_check_susun).
-- Aman diulang.
-- =====================================================================

create or replace function game.lgn_step(p_pid uuid) returns int
language sql stable as $$ select coalesce((select step from game.player_quests where player_id = p_pid and quest_id = 'nansy'), 0) $$;

create or replace function game.lgn_kopi_maks() returns int language sql immutable as $$ select 7 $$;
create or replace function game.lgn_tunggu_hari() returns int language sql immutable as $$ select 2 $$;

-- Gudang arsip Paman Ocid. Bentuk & aturan sama persis dengan level 'gading' TheDuneks (sudah terbukti bisa diselesaikan),
-- hanya isinya yang berganti: roda gigi & bandul Jam Agung (berat), berkas kertas (kain), botol tinta (basah),
-- kaca jam (rapuh), dan tiga peti yang harus siap di pintu: jam saku, peti catatan 40 tahun lalu, gulungan peta.
create or replace function game.lgn_level() returns jsonb
language sql immutable as $LV$ select '{"w":6,"h":4,"rules":["berat","basah","rapuh","besok"],"mode":"susun","par":16,"theme":"arsip","items":[
  {"id":"o1","k":"rodagigi","shape":[[0,0],[1,0]],"tags":["berat"]},
  {"id":"o2","k":"rodagigi","shape":[[0,0],[1,0]],"tags":["berat"]},
  {"id":"o3","k":"bandul","shape":[[0,0]],"tags":["berat"]},
  {"id":"o4","k":"berkas","shape":[[0,0],[1,0]],"tags":["kain"]},
  {"id":"o5","k":"berkas","shape":[[0,0],[1,0]],"tags":["kain"]},
  {"id":"o6","k":"tinta","shape":[[0,0]],"tags":["basah"]},
  {"id":"o7","k":"tinta","shape":[[0,0]],"tags":["basah"]},
  {"id":"o8","k":"lensa","shape":[[0,0]],"tags":["rapuh"]},
  {"id":"o9","k":"lensa","shape":[[0,0]],"tags":["rapuh"]},
  {"id":"o10","k":"jamsaku","shape":[[0,0]],"tags":["rapuh","besok"]},
  {"id":"o11","k":"lampau","shape":[[0,0],[1,0],[1,1]],"tags":["besok"]},
  {"id":"o12","k":"gulungan","shape":[[0,0],[0,1]],"tags":["besok"]},
  {"id":"o13","k":"bukubesar","shape":[[0,0],[1,0],[0,1],[1,1]],"tags":[]}]}'::jsonb $LV$;

-- Kopi yang dijual felyx: harga Stumpy = harga dasar komoditas (tanpa pengaruh stok pasar)
create or replace function game.lgn_kopi_list() returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'price', c.base::bigint, 'desc', c.flavor, 'henti', game.premium_henti(c.id)) order by c.base desc), '[]'::jsonb)
    from game.commodities c where c.id in ('kopi_bourbon_chiroso', 'kopi_flores_bajawa', 'kopi_sumatera_gayo') and c.active
$$;

create or replace function game.lgn_kopi_used(p_pid uuid) returns int
language sql stable as $$
  select case when (q.data ->> 'kopiHari')::int = game.game_day() then coalesce((q.data ->> 'kopiN')::int, 0) else 0 end
    from game.player_quests q where q.player_id = p_pid and q.quest_id = 'nansy'
$$;

-- State klien (key 'nansy'). null = belum dimulai / zaman lain.
create or replace function game.lgn_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v int; d jsonb; v_hari int;
begin
  if p_pid is null then return null; end if;
  if coalesce(game.pasir_era(p_pid), 'kini') <> 'kini' then return null; end if;
  select step, data into v, d from game.player_quests where player_id = p_pid and quest_id = 'nansy';
  if v is null or v < 1 then return null; end if;
  d := coalesce(d, '{}'::jsonb); v_hari := coalesce((d ->> 'hari')::int, 0);
  return jsonb_build_object('step', v,
    'siap', v = 4 and game.game_day() >= v_hari,
    'hariLagi', case when v = 4 then greatest(0, v_hari - game.game_day()) end,
    'tutup', game.lg_saga3_jalan(p_pid),
    'kopiMaks', case when v >= 6 then game.lgn_kopi_maks() end,
    'kopiSisa', case when v >= 6 then greatest(0, game.lgn_kopi_maks() - coalesce(game.lgn_kopi_used(p_pid), 0)) end,
    'kopi', case when v >= 6 then game.lgn_kopi_list() end);
exception when others then return null;
end $$;

-- ---------------------------------------------------------------------
-- api_legendBook: bungkus versi 0083
--   ['stumpy']            -> serahkan buku 21/21 ke felyx (tab Buku Legenda). Mulai mini quest (langkah 1).
--   ['nansy', aksi, ...]  -> 'coco' | 'level' | 'gudang', layout | 'felyx'
--   ['kopi', id, qty]     -> beli kopi dari felyx (sesudah tamat, maks 7 per hari game)
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.api_legendbook_lg(jsonb);
  alter function public.api_legendbook(jsonb) rename to api_legendbook_lg;
  alter function public.api_legendbook_lg(jsonb) set schema game;
end $$;
revoke all on function game.api_legendbook_lg(jsonb) from public, anon, authenticated;

create or replace function public.api_legendBook(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me game.players := game.me(); v_pid uuid := v_me.player_id; v_city text; v_act text := coalesce(game.arg(a, 0), '');
  v_sub text; v int; d jsonb; v_gold bigint; v_err text; c game.commodities; v_qty int; v_sisa int; v_total bigint; v_need numeric; r jsonb;
begin
  if v_act not in ('stumpy', 'nansy', 'kopi') then
    r := game.api_legendbook_lg(a);
    if v_act = '' then r := r || jsonb_build_object('nansy', game.lgn_view(v_pid)); end if;
    return r;
  end if;
  if not game.lg_unlocked(v_pid) then raise exception 'Buku Pancing Legenda belum ada di tanganmu, Kapten.'; end if;
  v_city := game.current_city(v_pid);
  if game.in_transit(v_pid) then raise exception 'Merapatlah dulu, Kapten.'; end if;
  if coalesce(game.pasir_era(v_pid), 'kini') <> 'kini' then raise exception 'Aksi tidak dikenal.'; end if;
  v := game.lgn_step(v_pid);

  -- 1) Serahkan buku ke felyx
  if v_act = 'stumpy' then
    if game.lg_n(v_pid) < 21 then raise exception 'Masih ada halaman yang kosong, Kapten.'; end if;
    if v_city <> 'gading_island' then raise exception 'Bawa bukunya ke Kedai Stumpy di Gading Island.'; end if;
    if game.lg_saga3_jalan(v_pid) then raise exception 'Kedai Stumpy sedang tutup, Kapten.'; end if;
    insert into game.lg_tutup(player_id) values (v_pid) on conflict do nothing;
    if not found or v >= 1 then raise exception 'Buku itu sudah di tangan felyx, Kapten.'; end if;
    insert into game.player_quests(player_id, quest_id, step, data) values (v_pid, 'nansy', 1, '{}'::jsonb)
      on conflict (player_id, quest_id) do update set step = 1;
    perform game.log(v_pid, 'Di Kedai Stumpy, felyx menerima Buku Pancing Legenda 21 halaman dengan tangan gemetar. Ia menuliskan tanda terima untuk coco epan.');
    perform game.sys_chat('Syahbandar', 'Kapten ' || coalesce(v_me.character_name, '?') || ' menyelesaikan Buku Pancing Legenda Miss Nansy. 21 halaman.', v_city);
    return jsonb_build_object('ok', true, 'nansy', game.lgn_view(v_pid));
  end if;

  -- 2) Kopi Stumpy
  if v_act = 'kopi' then
    if v < 6 then raise exception 'felyx belum membuka rak kopinya untukmu, Kapten.'; end if;
    if v_city <> 'gading_island' then raise exception 'Kopi felyx hanya ada di Kedai Stumpy.'; end if;
    if game.lg_saga3_jalan(v_pid) then raise exception 'Kedai Stumpy sedang tutup, Kapten.'; end if;
    v_qty := game.arg_int(a, 2);
    if v_qty is null or v_qty <= 0 then raise exception 'Jumlah tidak valid.'; end if;
    select * into c from game.commodities where id = game.arg(a, 1) and id in ('kopi_bourbon_chiroso', 'kopi_flores_bajawa', 'kopi_sumatera_gayo') and active;
    if not found then raise exception 'felyx tidak menjual itu.'; end if;
    if game.premium_henti(c.id) then raise exception 'Karung itu sedang kosong, Kapten. Pasokannya terhenti; felyx pun tak kebagian.'; end if;
    select data into d from game.player_quests where player_id = v_pid and quest_id = 'nansy' for update;
    v_sisa := game.lgn_kopi_maks() - coalesce(game.lgn_kopi_used(v_pid), 0);
    if v_sisa <= 0 then raise exception 'Karung hari ini sudah habis, Kapten. felyx menyimpan lagi untukmu besok.'; end if;
    if v_qty > v_sisa then raise exception 'Hari ini felyx hanya menyisakan % karung untukmu.', v_sisa; end if;
    v_total := c.base::bigint * v_qty;
    if v_me.gold < v_total then raise exception 'Gold tidak cukup. Butuh %, kamu punya %.', v_total, v_me.gold; end if;
    v_need := v_qty * c.size;
    if v_need > game.cargo_free(v_pid) then raise exception 'Kapasitas cargo tidak cukup. Butuh % ruang, sisa %.', trim_scale(v_need), trim_scale(greatest(0, game.cargo_free(v_pid))); end if;
    update game.players set gold = gold - v_total where player_id = v_pid;
    perform game.adjust_inventory(v_pid, c.id, v_qty);
    perform game.inv_add_cost(v_pid, c.id, v_qty, v_total);
    update game.inventory set src_city = 'gading_island' where player_id = v_pid and item_id = c.id;
    update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('kopiHari', game.game_day(), 'kopiN', game.lgn_kopi_maks() - v_sisa + v_qty)
     where player_id = v_pid and quest_id = 'nansy';
    perform game.log(v_pid, 'felyx menimbang ' || v_qty || ' karung ' || c.name || ' untukmu (' || v_total || ' gold).');
    return jsonb_build_object('ok', true, 'qty', v_qty, 'name', c.name, 'total', v_total, 'newGold', v_me.gold - v_total, 'nansy', game.lgn_view(v_pid));
  end if;

  -- 3) Langkah mini quest
  v_sub := coalesce(game.arg(a, 1), '');
  if v < 1 then raise exception 'Aksi tidak dikenal.'; end if;

  if v_sub = 'coco' then
    if v_city <> 'joungjava' then raise exception 'coco epan ada di Javasche Bank, Kapten.'; end if;
    if v = 1 then
      update game.player_quests set step = 2 where player_id = v_pid and quest_id = 'nansy';
      perform game.log(v_pid, 'coco epan membaca tanda terima felyx lama sekali. "Empat puluh tahun lalu?" Ia minta bukti dari Paman Ocid.');
    elsif v = 3 then
      update game.player_quests set step = 4, data = coalesce(data, '{}'::jsonb) || jsonb_build_object('hari', game.game_day() + game.lgn_tunggu_hari())
       where player_id = v_pid and quest_id = 'nansy';
      perform game.log(v_pid, 'coco epan membaca bukti Paman Ocid, lalu melepas monokelnya dan menangis. Ia meminta waktu dua hari.');
    elsif v = 4 then
      select data into d from game.player_quests where player_id = v_pid and quest_id = 'nansy';
      if game.game_day() < coalesce((d ->> 'hari')::int, 0) then raise exception 'coco epan belum siap menemuimu, Kapten. Pintu ruang kerjanya masih tertutup.'; end if;
      update game.player_quests set step = 5 where player_id = v_pid and quest_id = 'nansy';
      perform game.log(v_pid, 'coco epan meminta maaf karena membuatmu menunggu, lalu menyerahkan dokumen bersegel untuk felyx.');
    else
      raise exception 'coco epan sedang sibuk menghitung, Kapten.';
    end if;
    return jsonb_build_object('ok', true, 'nansy', game.lgn_view(v_pid));
  end if;

  if v_sub = 'level' then
    if v <> 2 or v_city <> 'empeer_depeer' then raise exception 'Aksi tidak dikenal.'; end if;
    return jsonb_build_object('level', game.lgn_level());
  end if;

  if v_sub = 'gudang' then
    if v <> 2 then raise exception 'Gudang arsip sudah rapi, Kapten.'; end if;
    if v_city <> 'empeer_depeer' then raise exception 'Paman Ocid ada di Arsip & Jam Agung.'; end if;
    v_err := game.dn_check_susun(game.lgn_level(), game.arg_json(a, 2));
    if v_err is not null then raise exception 'Belum rapi, Kapten. %', v_err; end if;
    update game.player_quests set step = 3 where player_id = v_pid and quest_id = 'nansy';
    perform game.log(v_pid, 'Paman Ocid menyerahkan Bukti Verifikasi: tangkapan 40 tahun lalu itu benar milikmu.');
    return jsonb_build_object('ok', true, 'nansy', game.lgn_view(v_pid));
  end if;

  if v_sub = 'felyx' then
    if v <> 5 then raise exception 'Aksi tidak dikenal.'; end if;
    if v_city <> 'gading_island' then raise exception 'felyx ada di Kedai Stumpy, Kapten.'; end if;
    if game.lg_saga3_jalan(v_pid) then raise exception 'Kedai Stumpy sedang tutup, Kapten.'; end if;
    update game.player_quests set step = 6 where player_id = v_pid and quest_id = 'nansy' and step = 5;
    if not found then raise exception 'Peti itu sudah dibuka, Kapten.'; end if;
    v_gold := game.cfg_num('NansyPetiGold', 5000000)::bigint;
    update game.players set gold = gold + v_gold where player_id = v_pid;
    perform game.log(v_pid, 'felyx membuka peti harta Miss Nansy di balik meja Stumpy. "Sudah bertahun-tahun peti ini menunggu pemiliknya yang berhak, Kapten." (+' || v_gold || ' gold)');
    perform game.sys_chat('Syahbandar', 'Peti di balik meja Kedai Stumpy akhirnya dibuka. Kapten ' || coalesce(v_me.character_name, '?') || ' pemiliknya yang berhak.', v_city);
    return jsonb_build_object('ok', true, 'gold', v_gold, 'newGold', v_me.gold + v_gold, 'nansy', game.lgn_view(v_pid));
  end if;

  raise exception 'Aksi tidak dikenal.';
end $$;
select game.expose('api_legendbook');

insert into game.config(key, value) values ('NansyPetiGold', '5000000') on conflict (key) do nothing;
