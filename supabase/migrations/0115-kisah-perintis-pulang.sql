-- =====================================================================
-- Kisah Lapau Bab II-V + Set "Perintis Pulang" (desain: KONSEP-Kisah-Lapau-Bab-2-sampai-5-Set-Perintis-Pulang v2.1)
--   II  Malam Sebelum Chafik Lahir   (Lunas Itiak Pulang, Barisan Itiak Pulang)  gerbang: Q1 (gala) tamat
--   III Kedai Kopi di Pulau Sudyrman (Layar Karung Kopi, Aroma Kedai Senja)      gerbang: Q6 (cocoepan) tamat
--   IV  Surat untuk Andry            (Lentera Pelikan, Segel Lilin Pelikan)      gerbang: Q7 (tigasilang) tamat
--   V   Tujuh Pulau, Delapan Nama    (Tujuh Pulau Satu Kosong, Panji Delapan)    gerbang: Q9 (duatangan) + Bab II-IV tamat
-- Barang inti tidak dijual (hadiah tamat bab). Satu pelengkap per bab (khusus pembaca).
-- Kesaktian Set: 4 inti. Kesaktian Penuh "Nama di Air": 4 inti + 4 pelengkap (8/8).
-- Bab terbit lewat game.config 'KisahBabTerbit' (angka bab tertinggi yang terbuka; bawaan 1).
-- Idempoten.
-- =====================================================================

alter table game.ks_progress add column if not exists data jsonb not null default '{}'::jsonb;

-- ---------------------------------------------------------------------
-- Barang Kedai
-- ---------------------------------------------------------------------
insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, info, tokoh, req, exclusive, active, sort) values
  ('kisah_malam_chafik', 'kisah', null, null, 'Malam Sebelum Chafik Lahir', 'agung', 1250,
     'Pak Tua Karto bercerita tentang satu malam ketika Uda Gala muda berlayar pulang.', 'Pak Tua Karto', null, false, true, 401),
  ('kisah_kedai_kopi', 'kisah', null, null, 'Kedai Kopi di Pulau Sudyrman', 'agung', 1350,
     'coco epan menyeduh dua cangkir dan bercerita tentang kedai enam meja.', 'coco epan', null, false, true, 402),
  ('kisah_surat_andry', 'kisah', null, null, 'Surat untuk Andry', 'agung', 1450,
     'zafachmie menitipkan surat ke-21. Pelikan pulang membawa balasan yang tak terbaca.', 'zafachmie', null, false, true, 403),
  ('kisah_tujuh_pulau', 'kisah', null, null, 'Tujuh Pulau, Delapan Nama', 'agung', 1500,
     'Kak Dayang membuka Kidung Tujuh Pulau: tujuh nama, tetapi barisnya dihitung delapan.', 'Kak Dayang', null, false, true, 404),
  -- barang inti (hadiah tamat bab, tidak dijual)
  ('lunas_itiak',      'rupa', 'lambung', 'perintis_pulang', 'Lunas Itiak Pulang', 'agung', 1800,
     'Lambung jati tua berukir itik pulang patang; satu papan baru yang lebih terang ditambal paku tembaga.',
     null, '{"kisah":"malam_chafik","kisahName":"Malam Sebelum Chafik Lahir"}', true, true, 360),
  ('layar_karung',     'rupa', 'layar',   'perintis_pulang', 'Layar Karung Kopi', 'agung', 1800,
     'Layar goni bekas karung kopi: krim di puncak, hitam seduhan di tepi, satu tambalan kosong.',
     null, '{"kisah":"kedai_kopi","kisahName":"Kedai Kopi di Pulau Sudyrman"}', true, true, 361),
  ('haluan_pelikan',   'rupa', 'haluan',  'perintis_pulang', 'Lentera Pelikan', 'agung', 1800,
     'Pelikan perunggu berlumut di haluan, paruhnya memegang lentera kaca bergores tiga silang.',
     null, '{"kisah":"surat_andry","kisahName":"Surat untuk Andry"}', true, true, 362),
  ('aura_tujuh_pulau', 'rupa', 'aura',    'perintis_pulang', 'Tujuh Pulau, Satu Kosong', 'agung', 1800,
     'Tujuh pulau mungil mengorbit kapal; cincin kedelapan menyala dengan warna kapalmu saat merapat.',
     null, '{"kisah":"tujuh_pulau","kisahName":"Tujuh Pulau, Delapan Nama"}', true, true, 363),
  -- pelengkap (khusus pembaca, 1 per bab)
  ('jejak_itiak',      'rupa', 'jejak',      null, 'Barisan Itiak Pulang', 'biasa', 1000,
     'Lima itik kecil berenang berbaris di belakang buritan, menghilang pelan saat kapal berhenti.',
     null, '{"kisah":"malam_chafik","kisahName":"Malam Sebelum Chafik Lahir"}', false, true, 364),
  ('datang_senja',     'rupa', 'kedatangan', null, 'Aroma Kedai Senja', 'langka', 1500,
     'Saat tiba, tirai uap hangat turun, denting cangkir terdengar, papan dermaga berbalik dari TUTUP ke BUKA.',
     null, '{"kisah":"kedai_kopi","kisahName":"Kedai Kopi di Pulau Sudyrman"}', false, true, 365),
  ('lambang_segel',    'rupa', 'lambang',    null, 'Segel Lilin Pelikan', 'agung', 1800,
     'Segel lilin hitam bercap pelikan melayang di atas tiang, retak tipis lalu menyatu.',
     null, '{"kisah":"surat_andry","kisahName":"Surat untuk Andry"}', false, true, 366),
  ('panji_delapan',    'rupa', 'panji',      null, 'Panji Delapan Nama', 'agung', 1800,
     'Kain panjang dengan tujuh lencana pulau bersulam emas dan satu bingkai kosong berisi huruf pertama nama kapten.',
     null, '{"kisah":"tujuh_pulau","kisahName":"Tujuh Pulau, Delapan Nama"}', false, true, 367)
on conflict (id) do update set rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name,
  rarity = excluded.rarity, price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req,
  exclusive = excluded.exclusive, active = excluded.active, sort = excluded.sort;

-- nama & deskripsi set (bungkus fungsi terbaru)
do $$
begin
  drop function if exists game.kd_set_name_ks2(text);
  alter function game.kd_set_name(text) rename to kd_set_name_ks2;
  drop function if exists game.kd_set_info_ks2(text);
  alter function game.kd_set_info(text) rename to kd_set_info_ks2;
  drop function if exists game.kd_sets_complete_ks2(jsonb);
  alter function game.kd_sets_complete(jsonb) rename to kd_sets_complete_ks2;
end $$;
create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$
  select case p_set when 'perintis_pulang' then 'Set Perintis Pulang' when 'perintis_penuh' then 'Nama di Air' else game.kd_set_name_ks2(p_set) end
$$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$
  select case p_set
    when 'perintis_pulang' then 'Saat berlayar, lima itik berenang berbaris di buritan lalu pulang menyusup ke lambung. Senja menebalkan cincin cangkir di layar, malam menyalakan lentera pelikan, dan saat tiba seekor pelikan hinggap membawa surat kecil.'
    when 'perintis_penuh' then 'Delapan dari delapan: setiap tiba di pelabuhan, nama kaptenmu tertulis dengan uap kopi di air dermaga, lalu hanyut menjadi riak.'
    else game.kd_set_info_ks2(p_set) end
$$;
revoke all on function game.kd_set_name_ks2(text) from public, anon, authenticated;
revoke all on function game.kd_set_info_ks2(text) from public, anon, authenticated;

-- Kesaktian Penuh: 4 inti + 4 pelengkap terpasang bersamaan (pakai `e`, bukan `v`)
create or replace function game.kd_sets_complete(p_equipped jsonb) returns jsonb
language sql stable as $$
  select game.kd_sets_complete_ks2(p_equipped) || case
    when coalesce(p_equipped ->> 'lambung', '') = 'lunas_itiak' and coalesce(p_equipped ->> 'layar', '') = 'layar_karung'
     and coalesce(p_equipped ->> 'haluan', '') = 'haluan_pelikan' and coalesce(p_equipped ->> 'aura', '') = 'aura_tujuh_pulau'
     and coalesce(p_equipped ->> 'jejak', '') = 'jejak_itiak' and coalesce(p_equipped ->> 'kedatangan', '') = 'datang_senja'
     and coalesce(p_equipped ->> 'lambang', '') = 'lambang_segel' and coalesce(p_equipped ->> 'panji', '') = 'panji_delapan'
    then '["perintis_penuh"]'::jsonb else '[]'::jsonb end
$$;
revoke all on function game.kd_sets_complete_ks2(jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Katalog, gerbang, waktu
-- ---------------------------------------------------------------------
create or replace function game.ks_catalog() returns jsonb
language sql immutable as $$ select '[
  {"id":"kapal_tanpa_awak","item":"kisah_kapal_tanpa_awak","bab":1,"title":"Kapal Tanpa Awak","tokoh":"Uda Gala","open":true,
   "blurb":"Malam badai besar, hari pertama Gaul-Wash buka. Sebuah kapal tanpa awak bernama alniu siarfi merapat sendiri, loncengnya berbunyi tanpa disentuh."},
  {"id":"malam_chafik","item":"kisah_malam_chafik","bab":2,"title":"Malam Sebelum Chafik Lahir","tokoh":"Pak Tua Karto","open":false,
   "blurb":"Satu malam, satu selat, satu kotak kecil. Pak Tua Karto menceritakan malam ketika Uda Gala muda berlayar pulang untuk menggendong putranya."},
  {"id":"kedai_kopi","item":"kisah_kedai_kopi","bab":3,"title":"Kedai Kopi di Pulau Sudyrman","tokoh":"coco epan","open":false,
   "blurb":"Kedai enam meja tanpa papan nama, dan satu aturan: setiap tamu menulis namanya di bawah tatakan."},
  {"id":"surat_andry","item":"kisah_surat_andry","bab":4,"title":"Surat untuk Andry","tokoh":"zafachmie","open":false,
   "blurb":"Surat ke-21 dititipkan kepada pelikan. Burung itu pulang membawa balasan yang tak bisa dibaca."},
  {"id":"tujuh_pulau","item":"kisah_tujuh_pulau","bab":5,"title":"Tujuh Pulau, Delapan Nama","tokoh":"Kak Dayang","open":false,
   "blurb":"Kidung tua menyebut tujuh pulau, tetapi barisnya dihitung delapan. Ada satu pulau yang tak pernah tercatat."}
]'::jsonb $$;

create or replace function game.ks_frac() returns numeric
language plpgsql stable as $$
declare start_ms bigint; len_ms numeric;
begin
  start_ms := game.cfg_num('WorldStartTimestamp', 0)::bigint;
  len_ms := greatest(60000, game.cfg_num('GameDayLengthRealMinutes', 60) * 60000);
  return mod(game.now_ms() - start_ms, len_ms::bigint) / len_ms;
exception when others then return 0.5;
end $$;
-- jam game [lo, hi) dalam 24 jam
create or replace function game.ks_jam(p_lo numeric, p_hi numeric) returns boolean
language sql stable as $$ select game.ks_frac() >= p_lo / 24 and game.ks_frac() < p_hi / 24 $$;
create or replace function game.ks_fajar() returns boolean
language sql stable as $$ select game.ks_jam(4, 7) $$;
create or replace function game.ks_quest_done(p_pid uuid, p_quest text) returns boolean
language sql stable as $$ select exists (select 1 from game.player_quests where player_id = p_pid and quest_id = p_quest and done_at is not null) $$;

create or replace function game.ks_gate_ok(p_pid uuid, p_kisah text) returns boolean
language plpgsql stable as $$
begin
  return case p_kisah
    when 'kapal_tanpa_awak' then true
    when 'malam_chafik' then game.ks_quest_done(p_pid, 'gala')
    when 'kedai_kopi'   then game.ks_quest_done(p_pid, 'cocoepan')
    when 'surat_andry'  then game.ks_quest_done(p_pid, 'tigasilang')
    when 'tujuh_pulau'  then game.ks_quest_done(p_pid, 'duatangan')
      and game.kisah_done(p_pid, 'malam_chafik') and game.kisah_done(p_pid, 'kedai_kopi') and game.kisah_done(p_pid, 'surat_andry')
    else false end;
end $$;

create or replace function game.ks_terbit(p_bab int) returns boolean
language sql stable as $$ select p_bab <= game.cfg_num('KisahBabTerbit', 1) $$;

create or replace function game.ks_step_text(p_kisah text, p_step int) returns text
language sql immutable as $$
  select case p_kisah
    when 'kapal_tanpa_awak' then case p_step
      when 1 then 'Datangi Lapau Bopet Bassamo di Skitraw. Uda Gala ingin bercerita.'
      when 2 then 'Berlayarlah dan merapatlah di pelabuhan mana pun saat malam. Kabut sering turun di jam-jam itu.'
      when 3 then 'Bawa Lonceng Kabut ke mercusuar Nenek Ulin di Bjorneo.'
      when 4 then 'Saat berlayar di malam hari, bunyikan Lonceng Kabut di laut lepas.'
      else 'Tamat. alniu siarfi sudah pulang.' end
    when 'malam_chafik' then case p_step
      when 1 then 'Pak Tua Karto menunggu di Warung Pantai, Joungjava, saat malam turun.'
      when 2 then 'Ada yang lebih berharga daripada yang dirampas di tengah selat. (Berlayarlah dari Joungjava ke Skitraw sebelum fajar.)'
      when 3 then 'Yang dipesan sebelum lahir, yang dirampas di selat. (Uni Ros, Lapau Skitraw.)'
      when 4 then 'Fajar datang bersama tangis pertama. (Galangan Gaul-Wash, Skitraw, saat fajar.)'
      else 'Tamat. Gala pulang dengan tangan kosong, dan tangan itu cukup.' end
    when 'kedai_kopi' then case p_step
      when 1 then 'coco epan menyeduh di Javasche Bank, Joungjava, pada jam sore.'
      when 2 then 'Seorang pemancing selalu pulang sebelum kedai dibuka. (Merapatlah di Gading Island saat fajar.)'
      when 3 then 'Yang ditulis di bawah tatakan. (Pak Tua Karto, Warung Pantai Joungjava.)'
      when 4 then 'Tempat yang kini cuma ada di uap. (Laut antara Joungjava dan Gading Island, saat senja.)'
      else 'Tamat. Kopinya masih hangat.' end
    when 'surat_andry' then case p_step
      when 1 then 'zafachmie menulis surat di Balai Gubernur TooGood saat malam.'
      when 2 then 'Burung itu tahu rumah yang tak kutahu. (Sarang Pelikan, Marie Regal, saat fajar.)'
      when 3 then 'Tinta yang meminta cahaya, bukan mata. (Perpustakaan Rakyat TooGood, saat malam.)'
      when 4 then 'Tempat tiga burung berkumpul, dan satu yang membawa lampu. (Titik Buta, malam.)'
      else 'Tamat. Surat itu sampai.' end
    when 'tujuh_pulau' then case p_step
      when 1 then 'Kak Dayang membuka kidung tua di Pustaka Sunda saat lampu pustaka diredupkan.'
      when 2 then 'Tiga lampu pustaka, tiga laci yang tak terisi. (Pustaka Joungjava, Bjorneo, dan IKN, saat malam.)'
      when 3 then 'Yang tak punya dermaga, tapi dituju semua kapal. (Teh Euis, Perpustakaan Rakyat TooGood.)'
      when 4 then 'Hitung dengan kaki, bukan dengan mata. (Laut lepas, saat fajar.)'
      else 'Tamat. Pulau kedelapan tak pernah tercatat.' end
    else '' end
$$;

-- ---------------------------------------------------------------------
-- Status untuk getGameState
-- ---------------------------------------------------------------------
create or replace function game.kisah_state(p_pid uuid) returns jsonb
language plpgsql as $$
declare v_on boolean := game.fitur_on(p_pid, 'KedaiOpen');
begin
  if not v_on then return null; end if;
  return jsonb_build_object(
    'night', game.fish_is_night(), 'fajar', game.ks_fajar(), 'senja', game.ks_jam(17, 19),
    'city', game.current_city(p_pid), 'transit', game.in_transit(p_pid),
    'price', (select jsonb_object_agg(c ->> 'id', game.kd_price(c ->> 'item')) from jsonb_array_elements(game.ks_catalog()) c),
    'chapters', (select jsonb_agg(
        case when (c ->> 'bab')::int > 1 and p.player_id is null and not (game.ks_terbit((c ->> 'bab')::int) and game.ks_gate_ok(p_pid, c ->> 'id'))
          then jsonb_build_object('id', c ->> 'id', 'bab', (c ->> 'bab')::int, 'title', 'Bab ? - terkunci', 'tokoh', '', 'blurb', '',
                 'open', false, 'hidden', true, 'owned', false, 'step', 1, 'done', false, 'waitMs', 0)
          else c || jsonb_build_object(
            'open', case when (c ->> 'bab')::int = 1 then true else game.ks_terbit((c ->> 'bab')::int) and game.ks_gate_ok(p_pid, c ->> 'id') end,
            'owned', p.player_id is not null, 'step', p.step, 'done', p.done_at is not null,
            'waitMs', case when p.wait_until > now() then floor(extract(epoch from (p.wait_until - now())) * 1000)::bigint else 0 end,
            'task', case when p.player_id is not null then game.ks_step_text(c ->> 'id', p.step) end,
            'pulau', case when p.player_id is not null and c ->> 'id' = 'tujuh_pulau' then coalesce(p.data -> 'p', '[]'::jsonb) end,
            'lewat', case when p.player_id is not null and c ->> 'id' = 'malam_chafik' then coalesce((p.data ->> 'lewat')::boolean, false) end) end
        order by (c ->> 'bab')::int)
      from jsonb_array_elements(game.ks_catalog()) c
      left join game.ks_progress p on p.player_id = p_pid and p.kisah = c ->> 'id'));
end $$;

-- ---------------------------------------------------------------------
-- Kejadian kedatangan (bungkus hr_hook): catat kota terakhir + langkah Bab II-IV yang bergantung kedatangan
-- ---------------------------------------------------------------------
create or replace function game.ks2_on_arrive(p_pid uuid, p_city text) returns void
language plpgsql as $$
declare r game.ks_progress; v_up boolean;
begin
  for r in select * from game.ks_progress where player_id = p_pid and done_at is null
            and kisah in ('malam_chafik', 'kedai_kopi', 'surat_andry', 'tujuh_pulau') for update loop
    v_up := false;
    if r.kisah = 'malam_chafik' and r.step = 2 then
      if p_city = 'skitraw' and coalesce((r.data ->> 'lewat')::boolean, false) and (game.fish_is_night() or game.ks_fajar()) then
        update game.ks_progress set step = 3, step_at = now(), data = (data || jsonb_build_object('last', p_city)) - 'lewat' where player_id = p_pid and kisah = r.kisah;
        perform game.log(p_pid, 'Skitraw di depan lunas. Kapal hitam itu hanya kabut di belakangmu. Uni Ros di Lapau Bopet Bassamo menunggumu dengan sebuah teka-teki.');
        continue;
      end if;
      update game.ks_progress set data = (data || jsonb_build_object('last', p_city)) - 'lewat' where player_id = p_pid and kisah = r.kisah;
      continue;
    elsif r.kisah = 'kedai_kopi' and r.step = 2 and p_city = 'gading_island' and game.ks_fajar() then
      update game.ks_progress set step = 3, step_at = now(), data = data || jsonb_build_object('last', p_city) where player_id = p_pid and kisah = r.kisah;
      perform game.log(p_pid, 'felyx menyeduh manual brew dan bercerita: Miss Nansy selalu pulang memancing sebelum kedai dibuka. Ia menyodorkan Tatakan Nansy. Pak Tua Karto di Joungjava mungkin tahu apa yang tertulis di bawahnya.');
      continue;
    end if;
    update game.ks_progress set data = data || jsonb_build_object('last', p_city) where player_id = p_pid and kisah = r.kisah;
  end loop;
end $$;

do $$
begin
  drop function if exists game.hr_hook_ks2(uuid, text, numeric, jsonb);
  alter function game.hr_hook(uuid, text, numeric, jsonb) rename to hr_hook_ks2;
end $$;
revoke all on function game.hr_hook_ks2(uuid, text, numeric, jsonb) from public, anon, authenticated;
create or replace function game.hr_hook(p_pid uuid, p_kind text, p_amount numeric, p_ctx jsonb) returns void
language plpgsql as $$
begin
  perform game.hr_hook_ks2(p_pid, p_kind, p_amount, p_ctx);
  if p_pid is not null and p_kind = 'arrive' then
    begin
      perform game.ks2_on_arrive(p_pid, coalesce(p_ctx, '{}'::jsonb) ->> 'city');
    exception when others then raise warning '[kisah2] %: %', p_pid, sqlerrm;
    end;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Titik Buta terbuka pada malam hari saat Bab IV langkah 4
-- ---------------------------------------------------------------------
create or replace function game.ks2_titik_buta(p_pid uuid) returns boolean
language sql stable as $$
  select game.fish_is_night() and exists (select 1 from game.ks_progress where player_id = p_pid and kisah = 'surat_andry' and step = 4 and done_at is null)
$$;
do $$
begin
  drop function if exists game.city_open_ks2(uuid, text);
  alter function game.city_open(uuid, text) rename to city_open_ks2;
  drop function if exists game.player_unlocks_ks2(uuid);
  alter function game.player_unlocks(uuid) rename to player_unlocks_ks2;
end $$;
revoke all on function game.city_open_ks2(uuid, text) from public, anon, authenticated;
revoke all on function game.player_unlocks_ks2(uuid) from public, anon, authenticated;
create or replace function game.city_open(p_pid uuid, p_city text) returns boolean
language plpgsql stable as $$
begin
  if p_city = 'titik_buta' and game.ks2_titik_buta(p_pid) then return true; end if;
  return game.city_open_ks2(p_pid, p_city);
end $$;
create or replace function game.player_unlocks(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.player_unlocks_ks2(p_pid);
begin
  if game.ks2_titik_buta(p_pid) and not (v ? 'titik_buta') then v := v || '["titik_buta"]'::jsonb; end if;
  return v;
end $$;

-- ---------------------------------------------------------------------
-- Daftar Kedai: barang bab yang belum dibeli disembunyikan sampai pemain memilikinya (anti-bocor)
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.kd_list_ks2(uuid);
  alter function game.kd_list(uuid) rename to kd_list_ks2;
end $$;
revoke all on function game.kd_list_ks2(uuid) from public, anon, authenticated;
create or replace function game.kd_list(p_pid uuid) returns jsonb
language plpgsql as $$
declare v jsonb := game.kd_list_ks2(p_pid); keep jsonb;
begin
  if jsonb_typeof(v -> 'items') <> 'array' then return v; end if;
  select coalesce(jsonb_agg(x), '[]'::jsonb) into keep from jsonb_array_elements(v -> 'items') x
   where not coalesce(
          ((x ->> 'rak') = 'kisah' and (x ->> 'id') in ('kisah_malam_chafik', 'kisah_kedai_kopi', 'kisah_surat_andry', 'kisah_tujuh_pulau')
            and not (game.ks_terbit(case x ->> 'id' when 'kisah_malam_chafik' then 2 when 'kisah_kedai_kopi' then 3 when 'kisah_surat_andry' then 4 else 5 end)
                     and game.ks_gate_ok(p_pid, substr(x ->> 'id', 7))))
          or ((x -> 'req' ->> 'kisah') in ('malam_chafik', 'kedai_kopi', 'surat_andry', 'tujuh_pulau')
            and not exists (select 1 from game.ks_progress where player_id = p_pid and kisah = x -> 'req' ->> 'kisah'))
         , false)
      or coalesce((x ->> 'qty')::int, 0) > 0
      or exists (select 1 from game.ks_progress where player_id = p_pid and 'kisah_' || kisah = x ->> 'id');
  return v || jsonb_build_object('items', keep);
end $$;

-- ---------------------------------------------------------------------
-- Mesin Bab II-V
--   a = [aksi, bab, arg]: beli | dengar | aksi <nama> | jawab <teks> | sandi ok
-- ---------------------------------------------------------------------
create or replace function game.ks2_norm(p text) returns text
language sql immutable as $$ select lower(btrim(regexp_replace(coalesce(p, ''), '[^a-zA-Z ]', '', 'g'))) $$;

create or replace function game.ks2_tamat(p_pid uuid, p_kisah text) returns jsonb
language plpgsql as $$
declare v_item text; v_judul text;
begin
  update game.ks_progress set step = 5, step_at = now(), done_at = now() where player_id = p_pid and kisah = p_kisah;
  v_item := case p_kisah when 'malam_chafik' then 'lunas_itiak' when 'kedai_kopi' then 'layar_karung' when 'surat_andry' then 'haluan_pelikan' else 'aura_tujuh_pulau' end;
  v_judul := (select c ->> 'title' from jsonb_array_elements(game.ks_catalog()) c where c ->> 'id' = p_kisah);
  if game.kd_qty(p_pid, v_item) = 0 then perform game.kd_grant(p_pid, v_item, 1, 'kisah'); end if;
  perform game.log(p_pid, 'Kisah "' || v_judul || '" tamat. ' || (select name from game.kd_items where id = v_item) || ' kini milikmu, dan satu rupa pelengkap terbuka di Kedai Rantau.');
  return jsonb_build_object('scene', 'tamat', 'reward', v_item);
end $$;

create or replace function game.ks2_act(a jsonb) returns jsonb
language plpgsql as $$
declare v_me game.players := game.me(true); v_pid uuid := v_me.player_id; v_act text := coalesce(game.arg(a, 0), 'status');
  v_k text := game.arg(a, 1); v_arg text := game.arg(a, 2); r game.ks_progress; v_cat jsonb; v_bab int; v_price int;
  v_city text; v_trans boolean; v_dest text; v_out jsonb := '{}'::jsonb; v_ans text; v_p jsonb;
begin
  if v_me.archetype = '' then raise exception 'Buat karakter dulu.'; end if;
  if not game.fitur_on(v_pid, 'KedaiOpen') then raise exception 'Kedai Rantau belum dibuka.'; end if;
  select c into v_cat from jsonb_array_elements(game.ks_catalog()) c where c ->> 'id' = v_k and (c ->> 'bab')::int > 1;
  if v_cat is null then raise exception 'Bab Kisah tidak dikenal.'; end if;
  v_bab := (v_cat ->> 'bab')::int; v_city := game.current_city(v_pid); v_trans := game.in_transit(v_pid);
  select destination_city_id into v_dest from game.player_location where player_id = v_pid;

  if v_act = 'beli' then
    if not game.ks_terbit(v_bab) then raise exception 'Bab ini belum terbit. Nantikan di Lapau.'; end if;
    if not game.ks_gate_ok(v_pid, v_k) then raise exception 'Bab ini belum bisa kamu buka.'; end if;
    if exists (select 1 from game.ks_progress where player_id = v_pid and kisah = v_k) then raise exception 'Bab ini sudah kamu miliki.'; end if;
    v_price := game.kd_price(v_cat ->> 'item');
    perform game.keping_add(v_pid, -v_price, 'kisah', 'bab ' || v_k);
    insert into game.ks_progress(player_id, kisah, data) values (v_pid, v_k, jsonb_build_object('last', v_city));
    perform game.log(v_pid, 'Kisah Lapau: membeli bab "' || (v_cat ->> 'title') || '" seharga ' || v_price || ' keping. ' || (v_cat ->> 'tokoh') || ' menunggumu.');
    v_out := jsonb_build_object('bought', v_k);
  elsif v_act in ('dengar', 'aksi', 'jawab', 'sandi') then
    select * into r from game.ks_progress where player_id = v_pid and kisah = v_k for update;
    if not found then raise exception 'Beli dulu bab "%" di rak Kisah, Kedai Rantau.', v_cat ->> 'title'; end if;
    if r.done_at is not null then raise exception 'Kisah ini sudah tamat.'; end if;

    -- ===== Bab II: Malam Sebelum Chafik Lahir =====
    if v_k = 'malam_chafik' then
      if v_act = 'dengar' then
        if r.step <> 1 then raise exception '%', game.ks_step_text(v_k, r.step); end if;
        if v_trans or v_city is distinct from 'joungjava' then raise exception 'Pak Tua Karto ada di Warung Pantai, Joungjava.'; end if;
        if not game.fish_is_night() then raise exception 'Warung Pantai baru bercerita saat malam turun.'; end if;
        update game.ks_progress set step = 2, step_at = now(), data = jsonb_build_object('last', 'joungjava') where player_id = v_pid and kisah = v_k;
        perform game.log(v_pid, 'Pak Tua Karto berhenti bercerita sebelum selat. "Sisanya kau yang layari."');
        v_out := jsonb_build_object('scene', 'cerita');
      elsif v_act = 'aksi' and r.step = 2 then
        if not v_trans or v_dest is distinct from 'skitraw' or coalesce(r.data ->> 'last', '') <> 'joungjava' then
          raise exception 'Kapal hitam itu hanya muncul di selat antara Joungjava dan Skitraw.'; end if;
        if not (game.fish_is_night() or game.ks_fajar()) then raise exception 'Hujan dan kabut baru turun saat malam.'; end if;
        if v_arg = 'lewat' then
          update game.ks_progress set data = data || '{"lewat":true}'::jsonb where player_id = v_pid and kisah = v_k;
          perform game.log(v_pid, 'Siluet kapal hitam itu lewat tanpa suara. Kau membiarkannya, dan lunasmu terus menuju Skitraw.');
          v_out := jsonb_build_object('scene', 'lewat');
        elsif v_arg = 'kejar' then
          update game.player_location set city_id = 'joungjava', destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = v_pid;
          update game.ks_progress set data = jsonb_build_object('last', 'joungjava') where player_id = v_pid and kisah = v_k;
          perform game.log(v_pid, 'Kapal itu kabut. Kau mengejar angin, lalu kembali ke Joungjava.');
          v_out := jsonb_build_object('scene', 'kejar');
        else raise exception 'Pilihan tidak dikenal.'; end if;
      elsif v_act = 'jawab' and r.step = 3 then
        if v_trans or v_city is distinct from 'skitraw' then raise exception 'Uni Ros ada di Lapau Bopet Bassamo, Skitraw.'; end if;
        if r.wait_until > now() then raise exception 'Uni Ros masih menimbang. Tunggu % detik.', ceil(extract(epoch from (r.wait_until - now())))::int; end if;
        v_ans := game.ks2_norm(v_arg);
        if v_ans in ('gelang', 'gelang emas', 'sebuah gelang', 'gelang bayi') then
          update game.ks_progress set step = 4, step_at = now(), wait_until = null where player_id = v_pid and kisah = v_k;
          perform game.log(v_pid, 'Uni Ros tersenyum: "Gelang. Dipesan sebelum orangnya lahir." Tinggal menunggu fajar di galangan.');
          v_out := jsonb_build_object('benar', true);
        else
          update game.ks_progress set wait_until = now() + interval '20 seconds' where player_id = v_pid and kisah = v_k;
          v_out := jsonb_build_object('benar', false, 'waitMs', 20000);
        end if;
      elsif v_act = 'aksi' and r.step = 4 then
        if v_arg is distinct from 'fajar' then raise exception 'Pilihan tidak dikenal.'; end if;
        if v_trans or v_city is distinct from 'skitraw' then raise exception 'Sambutlah fajar di Galangan Gaul-Wash, Skitraw.'; end if;
        if not game.ks_fajar() then raise exception 'Tunggu fajar. Tangis pertama belum terdengar.'; end if;
        v_out := game.ks2_tamat(v_pid, v_k) || jsonb_build_object('kosong', not exists (select 1 from game.inventory where player_id = v_pid and qty > 0));
      else raise exception '%', game.ks_step_text(v_k, r.step);
      end if;

    -- ===== Bab III: Kedai Kopi di Pulau Sudyrman =====
    elsif v_k = 'kedai_kopi' then
      if v_act = 'dengar' then
        if r.step <> 1 then raise exception '%', game.ks_step_text(v_k, r.step); end if;
        if v_trans or v_city is distinct from 'joungjava' then raise exception 'coco epan ada di Javasche Bank, Joungjava.'; end if;
        if not game.ks_jam(16, 19) then raise exception 'coco epan baru menyeduh pada jam sore.'; end if;
        update game.ks_progress set step = 2, step_at = now(), data = data || jsonb_build_object('last', 'joungjava') where player_id = v_pid and kisah = v_k;
        perform game.log(v_pid, 'coco epan menyerahkan Tatakan Kosong. "Supaya kalau kau tak kembali, ada yang tahu siapa yang harus kudoakan."');
        v_out := jsonb_build_object('scene', 'cerita');
      elsif v_act = 'jawab' and r.step = 3 then
        if v_trans or v_city is distinct from 'joungjava' then raise exception 'Pak Tua Karto ada di Warung Pantai, Joungjava.'; end if;
        if r.wait_until > now() then raise exception 'Pak Tua Karto masih menyeruput kopinya. Tunggu % detik.', ceil(extract(epoch from (r.wait_until - now())))::int; end if;
        v_ans := game.ks2_norm(v_arg);
        if v_ans in ('nama', 'sebuah nama', 'namamu') then
          update game.ks_progress set step = 4, step_at = now(), wait_until = null where player_id = v_pid and kisah = v_k;
          perform game.log(v_pid, 'Pak Tua Karto membalik tatakan itu. Tulisannya: sebuah nama. Senja nanti, letakkan cangkir di atas air.');
          v_out := jsonb_build_object('benar', true);
        else
          update game.ks_progress set wait_until = now() + interval '20 seconds' where player_id = v_pid and kisah = v_k;
          v_out := jsonb_build_object('benar', false, 'waitMs', 20000);
        end if;
      elsif v_act = 'aksi' and r.step = 4 then
        if v_arg is distinct from 'cangkir' then raise exception 'Pilihan tidak dikenal.'; end if;
        if not v_trans or not ((v_dest = 'gading_island' and coalesce(r.data ->> 'last', '') = 'joungjava')
                               or (v_dest = 'joungjava' and coalesce(r.data ->> 'last', '') = 'gading_island')) then
          raise exception 'Letakkan cangkir di laut lepas antara Joungjava dan Gading Island.'; end if;
        if not game.ks_jam(17, 19) then raise exception 'Tunggu senja. Uapnya belum mau membentuk pulau.'; end if;
        v_out := game.ks2_tamat(v_pid, v_k);
      else raise exception '%', game.ks_step_text(v_k, r.step);
      end if;

    -- ===== Bab IV: Surat untuk Andry =====
    elsif v_k = 'surat_andry' then
      if v_act = 'dengar' then
        if r.step <> 1 then raise exception '%', game.ks_step_text(v_k, r.step); end if;
        if v_trans or v_city is distinct from 'toogood' then raise exception 'zafachmie ada di Balai Gubernur, TooGood.'; end if;
        if not game.fish_is_night() then raise exception 'zafachmie baru menulis saat malam.'; end if;
        update game.ks_progress set step = 2, step_at = now() where player_id = v_pid and kisah = v_k;
        perform game.log(v_pid, 'zafachmie menyerahkan Surat ke-21. "Aku tak mau burung itu melihatku menangis. Antarkan, Kapten."');
        v_out := jsonb_build_object('scene', 'cerita');
      elsif v_act = 'aksi' and r.step = 2 then
        if v_arg is distinct from 'kirim' then raise exception 'Pilihan tidak dikenal.'; end if;
        if v_trans or v_city is distinct from 'marie_regal' then raise exception 'Sarang Pelikan ada di Marie Regal.'; end if;
        if not game.ks_fajar() then raise exception 'Ratu Marlya baru melepas pelikan saat fajar.'; end if;
        update game.ks_progress set step = 3, step_at = now() where player_id = v_pid and kisah = v_k;
        perform game.log(v_pid, 'Pelikan terbang ke timur membawa suratmu, lalu kembali dengan balasan basah garam. Teh Euis di TooGood mungkin bisa membacanya.');
        v_out := jsonb_build_object('scene', 'pelikan');
      elsif v_act = 'sandi' and r.step = 3 then
        if v_trans or v_city is distinct from 'toogood' then raise exception 'Balasan itu dibaca di Perpustakaan Rakyat, TooGood.'; end if;
        if not game.fish_is_night() then raise exception 'Tinta itu hanya berpendar saat malam.'; end if;
        if v_arg is distinct from 'ok' then raise exception 'Sandi belum terbaca.'; end if;
        update game.ks_progress set step = 4, step_at = now() where player_id = v_pid and kisah = v_k;
        perform game.log(v_pid, 'Aksara di tepi amplop terbaca: BAWA LAMPU. TITIK KITA BERTIGA. MALAM. Teh Euis meminjamkan lentera dinding.');
        v_out := jsonb_build_object('benar', true);
      elsif v_act = 'aksi' and r.step = 4 then
        if v_arg is distinct from 'lentera' then raise exception 'Pilihan tidak dikenal.'; end if;
        if v_trans or v_city is distinct from 'titik_buta' then raise exception 'Nyalakan lentera itu di Titik Buta.'; end if;
        if not game.fish_is_night() then raise exception 'Titik Buta hanya terbuka saat malam.'; end if;
        v_out := game.ks2_tamat(v_pid, v_k);
      else raise exception '%', game.ks_step_text(v_k, r.step);
      end if;

    -- ===== Bab V: Tujuh Pulau, Delapan Nama =====
    else
      if v_act = 'dengar' then
        if r.step <> 1 then raise exception '%', game.ks_step_text(v_k, r.step); end if;
        if v_trans or v_city is distinct from 'sunda_empire' then raise exception 'Kak Dayang ada di Pustaka Sunda.'; end if;
        if not game.fish_is_night() then raise exception 'Pustaka Sunda baru meredupkan lampu saat malam.'; end if;
        update game.ks_progress set step = 2, step_at = now(), data = data || '{"p":[]}'::jsonb where player_id = v_pid and kisah = v_k;
        perform game.log(v_pid, 'Kak Dayang menyerahkan Salinan Kidung. "Hitung barisnya. Selalu delapan."');
        v_out := jsonb_build_object('scene', 'cerita');
      elsif v_act = 'aksi' and r.step = 2 then
        if v_arg is distinct from 'singgah' then raise exception 'Pilihan tidak dikenal.'; end if;
        if v_trans or v_city not in ('joungjava', 'bjorneo', 'ikn') then raise exception 'Singgahi pustaka di Joungjava, Bjorneo, dan IKN.'; end if;
        if not game.fish_is_night() then raise exception 'Laci Kedelapan baru terlihat saat lampu pustaka diredupkan.'; end if;
        v_p := coalesce(r.data -> 'p', '[]'::jsonb);
        if v_p ? v_city then raise exception 'Laci Kedelapan di sini sudah kau lihat.'; end if;
        v_p := v_p || to_jsonb(v_city);
        if jsonb_array_length(v_p) >= 3 then
          update game.ks_progress set step = 3, step_at = now(), data = data || jsonb_build_object('p', v_p) where player_id = v_pid and kisah = v_k;
          perform game.log(v_pid, 'Tiga pustaka, tiga Laci Kedelapan yang kosong. Teh Euis di TooGood menunggu dengan sebuah teka-teki.');
        else
          update game.ks_progress set data = data || jsonb_build_object('p', v_p) where player_id = v_pid and kisah = v_k;
          perform game.log(v_pid, 'Satu bait Salinan bertambah. Laci Kedelapan di pustaka ini kosong. Sisa ' || (3 - jsonb_array_length(v_p)) || ' pustaka lagi.');
        end if;
        v_out := jsonb_build_object('pulau', v_p);
      elsif v_act = 'jawab' and r.step = 3 then
        if v_trans or v_city is distinct from 'toogood' then raise exception 'Teh Euis ada di Perpustakaan Rakyat, TooGood.'; end if;
        if r.wait_until > now() then raise exception 'Teh Euis masih menunggu. Tunggu % detik.', ceil(extract(epoch from (r.wait_until - now())))::int; end if;
        v_ans := game.ks2_norm(v_arg);
        if v_ans in ('pulang', 'rumah', 'kampung halaman', 'kampung', 'kepulangan') then
          update game.ks_progress set step = 4, step_at = now(), wait_until = null where player_id = v_pid and kisah = v_k;
          perform game.log(v_pid, 'Teh Euis: "Jawaban yang sama dengan kapal tanpa awak. Bedanya, kali ini kau tahu artinya." Hitunglah pulaunya di laut lepas saat fajar.');
          v_out := jsonb_build_object('benar', true);
        else
          update game.ks_progress set wait_until = now() + interval '20 seconds' where player_id = v_pid and kisah = v_k;
          v_out := jsonb_build_object('benar', false, 'waitMs', 20000);
        end if;
      elsif v_act = 'aksi' and r.step = 4 then
        if v_arg is distinct from 'hitung' then raise exception 'Pilihan tidak dikenal.'; end if;
        if not v_trans then raise exception 'Pulau-pulau itu hanya bisa dihitung di laut lepas, saat berlayar.'; end if;
        if not game.ks_fajar() then raise exception 'Tunggu fajar. Lampu-lampu pulau baru menyala saat langit memucat.'; end if;
        v_out := game.ks2_tamat(v_pid, v_k);
        if game.kisah_done(v_pid, 'kapal_tanpa_awak') and game.kisah_done(v_pid, 'malam_chafik') and game.kisah_done(v_pid, 'kedai_kopi') and game.kisah_done(v_pid, 'surat_andry') then
          v_out := v_out || jsonb_build_object('penjaga', true);
        end if;
      else raise exception '%', game.ks_step_text(v_k, r.step);
      end if;
    end if;
  else
    raise exception 'Aksi tidak dikenal: %', v_act;
  end if;

  return v_out || jsonb_build_object('kisah', game.kisah_state(v_pid), 'kedai', game.kd_list(v_pid),
    'keping', (select keping from game.players where player_id = v_pid));
end $$;
revoke all on function game.ks2_act(jsonb) from public, anon, authenticated;

-- pintu publik: Bab II-V ke mesin baru, Bab I tetap ke fungsi lama
do $$
begin
  drop function if exists game.api_kisah_b1(jsonb);
  alter function public.api_kisah(jsonb) rename to api_kisah_b1;
  alter function public.api_kisah_b1(jsonb) set schema game;
end $$;
revoke all on function game.api_kisah_b1(jsonb) from public, anon, authenticated;

create or replace function public.api_kisah(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
begin
  if coalesce(game.arg(a, 0), 'status') <> 'status' and game.arg(a, 1) in ('malam_chafik', 'kedai_kopi', 'surat_andry', 'tujuh_pulau') then
    return game.ks2_act(a);
  end if;
  return game.api_kisah_b1(a);
end $$;
select game.expose('api_kisah');
