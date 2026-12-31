-- Panel Ops: "permission denied for function spot_city_jd" di Kesehatan stok barang.
-- 0163 membungkus game.spot_city() dan mencabut hak publik atas fungsi lamanya (spot_city_jd).
-- spot_city() bukan security definer, jadi role baca-saja mt_ops_ro ikut butuh hak itu.
-- Fungsi ini immutable, hanya menjawab "apakah titik ini titik laut": aman untuk dibaca ops.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'mt_ops_ro') then
    grant execute on function game.spot_city_jd(text) to mt_ops_ro;
    if to_regprocedure('game.spot_city_pm(text)') is not null then grant execute on function game.spot_city_pm(text) to mt_ops_ro; end if;   -- bungkus 0280
  end if;
end $$;
