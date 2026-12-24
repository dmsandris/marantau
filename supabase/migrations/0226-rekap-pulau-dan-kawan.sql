-- 0226 · Rekap Pelayaran 2026 (24 Des 2026): dua halaman baru.
--   pulau = gelar kehormatan yang dipegang (0038). Hanya pulau tempat kapten itu sendiri bergelar yang disebut, tanpa pembagi,
--           jadi tidak membocorkan pulau yang belum ia kenal.
--   kawan = Serbuan Bersama yang selesai (mp_raids) dan kapten yang ikut di dalamnya. Nama di RekapSembunyi tidak ditampilkan.
-- Hanya membaca data permainan. Aman diulang.

create or replace function game.rekap_hitung_d(p_pid uuid, p_cutoff timestamptz default null) returns jsonb
language sql stable as $$
  with c as (
    select coalesce(p_cutoff, game.rekap_cutoff()) as cut,
           string_to_array(lower(replace(coalesce(game.cfg('RekapSembunyi'), ''), ' ', '')), ',') as sembunyi
  ),
  gelar as (
    select t.city_id, max(t.tier) as tier
      from c join game.honor_tier t on t.player_id = p_pid and t.at < c.cut
     where t.city_id = any (game.honor_cities())
     group by t.city_id
  ),
  urut_gelar as (
    select game.city_name(g.city_id) as kota, game.honor_tier_name(g.tier) as gelar, g.tier, coalesce(r.rep, 0) as rep
      from gelar g left join game.honor_rep r on r.player_id = p_pid and r.city_id = g.city_id
  ),
  serbu as (
    select r.id
      from c join game.mp_raid_members m on m.player_id = p_pid
             join game.mp_raids r on r.id = m.raid_id and r.status = 'done'
              and coalesce(r.ended, r.created) < extract(epoch from c.cut) * 1000
  ),
  bersama as (
    select m.player_id, count(*) as n from serbu s join game.mp_raid_members m on m.raid_id = s.id and m.player_id <> p_pid group by m.player_id
  ),
  urut_kawan as (
    select p.character_name as nama, b.n
      from c join bersama b on true join game.players p on p.player_id = b.player_id
     where coalesce(p.character_name, '') <> '' and not (lower(coalesce(p.username, '')) = any (c.sembunyi))
     order by b.n desc, p.character_name limit 3
  )
  select jsonb_build_object(
    'pulau', jsonb_build_object(
      'n', (select count(*) from urut_gelar),
      'daftar', coalesce((select jsonb_agg(jsonb_build_object('kota', kota, 'gelar', gelar) order by tier desc, rep desc, kota)
                            from (select * from urut_gelar order by tier desc, rep desc, kota limit 4) x), '[]'::jsonb)),
    'kawan', jsonb_build_object(
      'serbuan', (select count(*) from serbu),
      'kapten', (select count(*) from bersama),
      'daftar', coalesce((select jsonb_agg(jsonb_build_object('nama', nama, 'n', n) order by n desc, nama) from urut_kawan), '[]'::jsonb)))
$$;

-- Menggantikan versi 0204: ditambah bagian d.
create or replace function game.rekap_hitung(p_pid uuid, p_cutoff timestamptz default null) returns jsonb
language sql stable as $$
  select case when (game.rekap_hitung_a(p_pid, p_cutoff) ->> 'kosong') = 'true' then game.rekap_hitung_a(p_pid, p_cutoff)
              else game.rekap_hitung_a(p_pid, p_cutoff) || game.rekap_hitung_b(p_pid, p_cutoff) || game.rekap_hitung_c(p_pid, p_cutoff)
                || game.rekap_hitung_d(p_pid, p_cutoff) end $$;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'mt_ops_ro') then
    grant execute on function game.rekap_hitung_d(uuid, timestamptz) to mt_ops_ro;
  end if;
end $$;
