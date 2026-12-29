-- =====================================================================
-- 0263 · Buku Sketsa (S6) dan jeda gagal 8 menit
--   s6_view.sketsa = [{ n, i }]: gambar yang SUDAH dilihat kapten itu. n = langkah pertama kali terlihat, i = nomor lambang (0-7).
--     Tidak menyebut tabung atau cincinnya, dan gambar yang belum dilihat tidak pernah dikirim.
--     Dihitung dari langkah, jadi kapten yang sudah di tengah cerita langsung punya bukunya.
--   S6JedaMenit = 8, dipasang SEKALI (penanda S6Jeda8). Sesudah itu angka dari Panel GM tidak pernah ditimpa.
--   Pembungkus (akhiran _s6m): s6_view. Aman diulang.
-- =====================================================================
do $$
begin
  if not exists (select 1 from game.config where key = 'S6Jeda8') then
    perform game.cfg_set('S6JedaMenit', '8');
    insert into game.config(key, value) values ('S6Jeda8', '1') on conflict (key) do nothing;
  end if;
  drop function if exists game.s6_view_s6m(uuid);
  alter function game.s6_view(uuid) rename to s6_view_s6m;
end $$;

create or replace function game.s6_sketsa(p_pid uuid, p_step int) returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('n', x.n, 'i', t.jawab[x.c]) order by x.n), '[]'::jsonb)
    from (select min((d ->> 'n')::int) n, d -> 'sisip' ->> 0 tab, (d -> 'sisip' ->> 1)::int c from jsonb_array_elements(game.s6_steps()) d where d ? 'sisip' group by 2, 3) x
    join game.s6_tabung t on t.player_id = p_pid and t.tabung = x.tab
   where x.n <= p_step
$$;

create or replace function game.s6_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s6_view_s6m(p_pid);
begin
  if v is null then return null; end if;
  return v || jsonb_build_object('sketsa', game.s6_sketsa(p_pid, (v ->> 'step')::int));
end $$;

revoke all on function game.s6_view_s6m(uuid), game.s6_view(uuid), game.s6_sketsa(uuid, int) from public, anon, authenticated;
