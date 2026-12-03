-- =====================================================================
-- 0135 · Panel GM: Kelangkaan Barang Premium (event)
--
-- GM memilih komoditas premium yang peredarannya dihentikan (config 'PremiumHenti', daftar id dipisah koma).
-- Selama dihentikan, untuk komoditas itu:
--   * Pasar pulau produsen: stok dibaca 0 dan tidak dipasok ulang (mkt_project). Harga di sana naik sendiri
--     karena stok nol; kota lain tidak berubah. Barang di palka & gudang pemain tetap boleh dijual/dipindah.
--   * Jalan pintas ikut ditutup: Hak Lot Gelar Kehormatan (beli di harga keseimbangan tanpa stok),
--     Kenalan Lama Smuggler (pinjam kiriman siklus berikutnya), dan rak kopi felyx (0133).
--   * Bursa antar-kapten, kiriman GM, misi, dan quest tidak disentuh.
-- Dilanjutkan lagi: pasokan kembali normal per siklus pasar (stok tumbuh bertahap dari nol, tidak melompat).
-- Klien: key state 'langka' (daftar id) bila ada yang dihentikan, untuk penanda di Pasar.
-- Aman diulang.
-- =====================================================================

insert into game.config(key, value) values ('PremiumHenti', '') on conflict (key) do nothing;

create or replace function game.premium_henti(p_id text) returns boolean
language sql stable as $$
  select coalesce(nullif(btrim(game.cfg('PremiumHenti')), ''), '') <> ''
     and p_id = any (string_to_array(replace(game.cfg('PremiumHenti'), ' ', ''), ','))
$$;

create or replace function game.premium_henti_list() returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(c.id order by c.sort, c.id), '[]'::jsonb) from game.commodities c
   where c.tier = 'premium' and c.active and game.premium_henti(c.id)
$$;

-- Stok terproyeksi (salinan 0090 + satu blok di awal cabang premium-produsen)
create or replace function game.mkt_project(p_stock numeric, p_at timestamptz, p_cyc bigint, p_role text, p_tier text,
  p_ref numeric, p_id text, p_tags jsonb, p_cyc_now bigint) returns numeric
language plpgsql stable as $$
declare eq numeric := game.mkt_eq(p_role, p_tier, p_ref, p_id, p_tags); dt double precision; tau double precision; s numeric;
  cap numeric; batch numeric; n bigint; ekstra numeric := 0; i int;
begin
  if p_stock is null then return case when p_tier = 'premium' and p_role = 'produce' and game.premium_henti(p_id) then 0 else eq end; end if;
  -- barang premium di kota non-produsen: tidak tumbuh lagi, hanya dikonsumsi pelan
  dt := greatest(0, extract(epoch from (now() - p_at)) / 60.0);
  -- Tide v57: pangkat dibatasi 60. exp() Postgres melempar "underflow" bila pangkatnya < ~-708
  -- (baris pasar tak tersentuh ±13 hari). e^-60 sudah ±1e-26, jadi hasil setelah dibulatkan tetap sama.
  tau := greatest(1, game.cfg_num('MarketTauMinutes', 26));
  if p_tier = 'premium' and p_role = 'produce' then
    if game.premium_henti(p_id) then return 0; end if;   -- 0135: peredaran dihentikan GM
    cap := eq;
    batch := ceil(p_ref * game.cfg_num('PremiumBatchFrac', 0.4));
    s := p_stock;
    if s > cap then s := cap + (s - cap) * exp(-least(dt / tau, 60))::numeric; end if;   -- kelebihan diserap pelan
    if p_cyc is not null and p_cyc_now > p_cyc then
      n := p_cyc_now - p_cyc;
      -- Sorotan Pulau: siklus yang disorot (4 terakhir) dihitung x pengali; siklus lebih lama x1 (stok sudah penuh)
      for i in 0..(least(n, 4)::int - 1) loop
        ekstra := ekstra + coalesce((p_tags -> 'sorot' ->> ((p_cyc_now - i)::text))::numeric, 1) - 1;
      end loop;
      s := least(greatest(s, 0) + batch * (n + ekstra), greatest(s, cap));
    end if;
    return round(greatest(0, s), 3);
  end if;
  return round(greatest(0, eq + (p_stock - eq) * exp(-least(dt / tau, 60))::numeric), 3);
end $$;

-- Hak Lot: barang yang dihentikan tidak ditawarkan & tidak bisa dibeli
do $$
begin
  drop function if exists game.honor_lot_goods_ph(uuid, text);
  alter function game.honor_lot_goods(uuid, text) rename to honor_lot_goods_ph;
end $$;
create or replace function game.honor_lot_goods(p_pid uuid, p_city text) returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(g order by o), '[]'::jsonb)
    from jsonb_array_elements(game.honor_lot_goods_ph(p_pid, p_city)) with ordinality x(g, o)
   where not game.premium_henti(g ->> 'commodityId')
$$;

do $$
begin
  drop function if exists game.api_kehormatan_ph(jsonb);
  alter function public.api_kehormatan(jsonb) rename to api_kehormatan_ph;
  alter function public.api_kehormatan_ph(jsonb) set schema game;
  drop function if exists game.api_surat_ph(jsonb);
  alter function public.api_surat(jsonb) rename to api_surat_ph;
  alter function public.api_surat_ph(jsonb) set schema game;
end $$;
revoke all on function game.api_kehormatan_ph(jsonb) from public, anon, authenticated;
revoke all on function game.api_surat_ph(jsonb) from public, anon, authenticated;

create or replace function public.api_kehormatan(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
begin
  if lower(coalesce(game.arg(a, 0), '')) = 'lot' and game.premium_henti(game.arg(a, 2)) then
    raise exception 'Pasokan barang itu sedang terhenti, Kapten. Hak Lot tidak bisa dipakai untuknya.';
  end if;
  return game.api_kehormatan_ph(a);
end $$;
select game.expose('api_kehormatan');

create or replace function public.api_surat(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
begin
  if lower(coalesce(game.arg(a, 0), '')) = 'kenalan' and game.premium_henti(game.arg(a, 1)) then
    raise exception 'Kenalan lamamu menggeleng: kapal pemasoknya tidak berlayar sampai ada kabar lagi.';
  end if;
  return game.api_surat_ph(a);
end $$;
select game.expose('api_surat');

-- ---------------------------------------------------------------------
-- api_gmLangka: ['status'] | ['set', [ids], catatan]
-- ---------------------------------------------------------------------
create or replace function public.api_gmLangka(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_id uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status')); v_ids jsonb; v_bad text; v_list text; v_old jsonb;
begin
  if not game.is_gm(v_id) then raise exception 'Perintah ini khusus GM.'; end if;
  if v_act = 'set' then
    v_ids := coalesce(game.arg_json(a, 1), '[]'::jsonb);
    if jsonb_typeof(v_ids) <> 'array' then raise exception 'Daftar komoditas tidak valid.'; end if;
    select string_agg(x, ', ') into v_bad from jsonb_array_elements_text(v_ids) x
     where not exists (select 1 from game.commodities c where c.id = x and c.tier = 'premium' and c.active);
    if v_bad is not null then raise exception 'Bukan barang premium: %', v_bad; end if;
    select string_agg(distinct x, ',') into v_list from jsonb_array_elements_text(v_ids) x;
    v_old := game.premium_henti_list();
    perform game.cfg_set('PremiumHenti', coalesce(v_list, ''));
    perform game.log(v_id, 'GM Kelangkaan: peredaran premium dihentikan = ' || coalesce(nullif(v_list, ''), '(tidak ada)')
      || coalesce(' · ' || nullif(btrim(coalesce(game.arg(a, 2), '')), ''), '') || '.');
  elsif v_act <> 'status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return jsonb_build_object('henti', game.premium_henti_list(),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'base', c.base,
                'produsen', (select coalesce(jsonb_agg(ci.name order by ci.name), '[]'::jsonb) from game.market m join game.cities ci on ci.city_id = m.city_id
                              where m.commodity_id = c.id and m.role = 'produce'),
                'henti', game.premium_henti(c.id)) order by c.sort, c.id), '[]'::jsonb)
                from game.commodities c where c.tier = 'premium' and c.active));
end $$;
select game.expose('api_gmlangka');
