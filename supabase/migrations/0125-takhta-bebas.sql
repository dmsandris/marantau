-- =====================================================================
-- 0125 · Hadiah tamat Saga 4: Set Prestise "Takhta Bebas · Penumbang Mahkota" (konsep Kedai 1 Des 2026, bagian 1)
--   6 rupa Legenda, tidak dijual (hadiah otomatis saat Q22 `mahkota2` tamat; retroaktif untuk yang sudah tamat).
--   Kesaktian Set "takhta_bebas": keenam slot terpasang. Tampilan saja, tanpa kekuatan.
--   ship_visual.kd.tk = {n: nomor penamat, v: 'hancurkan'|'ocid' (nasib Mahkota Karam, langkah 60)}
--   supaya kapten lain melihat nomor & varian haluan yang sama. Idempoten.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Barang (id layar_takhta_bebas tetap: tidak ada pemilik yang kehilangan apa pun)
-- ---------------------------------------------------------------------
insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort) values
  ('lambung_takhta', 'rupa', 'lambung', 'takhta_bebas', 'Lunas Rantai Putus', 'legenda', 0, null,
   'Lambung hitam dengan lunas emas dan tiga mata rantai besar yang terbuka. Rantainya putus, kapalnya tidak.',
   'Kumis Hitam', null, true, true, 391),
  ('layar_takhta_bebas', 'rupa', 'layar', 'takhta_bebas', 'Layar Takhta Bebas', 'legenda', 0, null,
   'Layar hitam dari kain bendera Sovereign Mahkota. Mahkota Karam di tengahnya retak, dan emas mengalir dari retakannya. Bernomor sesuai urutan tamat.',
   'Kumis Hitam', null, true, true, 397),
  ('haluan_mahkota_retak', 'rupa', 'haluan', 'takhta_bebas', 'Mahkota Retak', 'legenda', 0, null,
   'Mahkota emas di haluan, terbelah satu retakan. Yang menghancurkannya melihat belahannya renggang; yang membawanya ke Jam Agung melihat cincin jam di sekelilingnya.',
   'Ratu Marlya', null, true, true, 392),
  ('jejak_rantai_tenggelam', 'rupa', 'jejak', 'takhta_bebas', 'Rantai Tenggelam', 'legenda', 0, null,
   'Mata-mata rantai emas terurai di belakang buritan, berputar pelan lalu tenggelam ke dasar.',
   'Kumis Hitam', null, true, true, 393),
  ('aura_lentera_dorus', 'rupa', 'aura', 'takhta_bebas', 'Lentera Ki Dorus', 'legenda', 0, null,
   'Lentera kaca di puncak tiang, api amber yang pertama dinyalakan Ki Dorus di Teluk Dalam.',
   'Ki Dorus', null, true, true, 394),
  ('datang_teluk_berangin', 'rupa', 'kedatangan', 'takhta_bebas', 'Teluk Berangin', 'legenda', 0, null,
   'Saat merapat: tiga mata rantai emas jatuh dari tiang ke air, riak emas melebar, lentera berkedip tiga kali.',
   'Ki Dorus', null, true, true, 395)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;

-- ---------------------------------------------------------------------
-- Nama & deskripsi set (bungkus fungsi terbaru; aman diulang)
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_set_name_tb') then
    alter function game.kd_set_name(text) rename to kd_set_name_tb;
    alter function game.kd_set_info(text) rename to kd_set_info_tb;
  end if;
end $$;
create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$
  select case p_set when 'takhta_bebas' then 'Set Takhta Bebas' else game.kd_set_name_tb(p_set) end
$$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$
  select case p_set
    when 'takhta_bebas' then 'Penumbang Mahkota: siluet mahkota emas yang kosong melayang di atas tiang tertinggi, retak lalu menyatu kembali. Tak satu kapal pun tampak memakainya.'
    else game.kd_set_info_tb(p_set) end
$$;
revoke all on function game.kd_set_name_tb(text) from public, anon, authenticated;
revoke all on function game.kd_set_info_tb(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Nomor penamat Q22 (urut waktu tamat, lalu id pemain) & nasib Mahkota Karam
-- ---------------------------------------------------------------------
create or replace function game.tk_nomor(p_pid uuid) returns int
language sql stable as $$
  select case when me.done_at is null then null else (
    select count(*)::int from game.player_quests q
     where q.quest_id = 'mahkota2' and q.done_at is not null and (q.done_at, q.player_id) <= (me.done_at, me.player_id)) end
    from game.player_quests me where me.player_id = p_pid and me.quest_id = 'mahkota2'
$$;

-- ---------------------------------------------------------------------
-- kd_visual: tambahkan `tk` hanya bila ada rupa Takhta Bebas terpasang (murah untuk kapal lain)
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_visual_tb') then
    alter function game.kd_visual(uuid) rename to kd_visual_tb;
  end if;
end $$;
create or replace function game.kd_visual(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb; q jsonb;
begin
  v := game.kd_visual_tb(p_pid);
  if v is null then return null; end if;
  if exists (select 1 from jsonb_each(v) e where jsonb_typeof(e.value) = 'string' and e.value #>> '{}' in
      ('layar_takhta_bebas', 'lambung_takhta', 'haluan_mahkota_retak', 'jejak_rantai_tenggelam', 'aura_lentera_dorus', 'datang_teluk_berangin')) then
    select data into q from game.player_quests where player_id = p_pid and quest_id = 'mahkota2';
    v := v || jsonb_build_object('tk', jsonb_build_object('n', game.tk_nomor(p_pid), 'v',
           case when coalesce(q ->> 'mahkota', '') = 'ocid' then 'ocid' else 'hancurkan' end));
  end if;
  return v;
end $$;
revoke all on function game.kd_visual_tb(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Hadiah: otomatis saat mahkota2 tamat (pemicu), retroaktif untuk yang sudah tamat
-- ---------------------------------------------------------------------
create or replace function game.tk_beri(p_pid uuid) returns void
language plpgsql as $$
declare v_id text;
begin
  foreach v_id in array array['layar_takhta_bebas', 'lambung_takhta', 'haluan_mahkota_retak', 'jejak_rantai_tenggelam', 'aura_lentera_dorus', 'datang_teluk_berangin'] loop
    begin perform game.kd_grant(p_pid, v_id, 1, 'mahkota2'); exception when others then null; end;
  end loop;
end $$;
revoke all on function game.tk_beri(uuid) from public, anon, authenticated;

create or replace function game.tk_pemicu() returns trigger
language plpgsql as $$
begin
  if new.quest_id = 'mahkota2' and new.done_at is not null and (tg_op = 'INSERT' or old.done_at is null) then
    perform game.tk_beri(new.player_id);
  end if;
  return new;
end $$;
drop trigger if exists tk_pemicu on game.player_quests;
create trigger tk_pemicu after insert or update of done_at on game.player_quests
  for each row execute function game.tk_pemicu();

select game.tk_beri(player_id) from game.player_quests where quest_id = 'mahkota2' and done_at is not null;
