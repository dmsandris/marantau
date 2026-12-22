-- 0204 · Rekap Pelayaran 2026 · posisi kisah utama dan jumlah sidequest
-- Menambah key 'posisi' ke rekap_hitung: { utama: {saga, sub, tamat} | null, samping: n, sampingTotal: N }.
-- Hanya posisi milik pemain sendiri (yang sudah ia mulai sebelum cutoff). JD dan event tidak dihitung. Hanya baca; idempoten.
-- Sidequest "ditemukan" = baris player_quests untuk id di RekapSideIds, ditambah bab Kisah Lapau yang dimiliki bila RekapSideKisah = '1'.
-- RekapSideTotal = angka pembagi yang tampil ("x dari N"); diisi keputusan Sansan, bisa diubah tanpa deploy sebelum pembekuan.

insert into game.config(key, value) values
  ('RekapSideIds', 'peregrin,duneks,jtq,surat,rm,sv1,sv2,sv3,nansy'),
  ('RekapSideKisah', '1'),
  ('RekapSideTotal', '34')
on conflict (key) do nothing;

create or replace function game.rekap_hitung_c(p_pid uuid, p_cutoff timestamptz default null) returns jsonb
language sql stable as $$
  with c as (
    select coalesce(p_cutoff, game.rekap_cutoff()) as cut,
           string_to_array(replace(coalesce(game.cfg('RekapSideIds'), ''), ' ', ''), ',') as ids
  ),
  utama(quest_id, urut, saga, sub) as (values
    ('gala', 1, 1, 'Quest 1'), ('toogood', 2, 1, 'Quest 2'), ('warwerwor', 3, 1, 'Quest 3'), ('barsati', 4, 1, 'Quest 4'),
    ('kompas', 5, 2, 'Quest 5'), ('cocoepan', 6, 2, 'Quest 6'), ('tigasilang', 7, 2, 'Quest 7'), ('limatangan', 8, 2, 'Quest 8'), ('duatangan', 9, 2, 'Quest 9'),
    ('ps10', 10, 3, 'Quest 10'), ('ps11', 11, 3, 'Quest 11'), ('ps12', 12, 3, 'Quest 12'), ('ps13', 13, 3, 'Quest 13'), ('ps14', 14, 3, 'Quest 14'),
    ('mahkota', 15, 4, 'Mahkota'), ('mahkota2', 16, 4, 'Takhta Tanpa Mahkota'), ('s5', 17, 5, 'Jantung Bjorneo')
  ),
  pos as (
    select u.saga, u.sub, coalesce(q.done_at < c.cut, false) as tamat
      from c join game.player_quests q on q.player_id = p_pid and q.started_at < c.cut
             join utama u on u.quest_id = q.quest_id
     order by u.urut desc limit 1
  ),
  s as (
    select (select count(*) from game.player_quests q, c where q.player_id = p_pid and q.quest_id = any (c.ids) and q.started_at < c.cut)
         + (select count(*) from game.ks_progress k, c where k.player_id = p_pid and k.bought_at < c.cut and coalesce(game.cfg('RekapSideKisah'), '1') = '1') as n
  )
  select jsonb_build_object('posisi', jsonb_build_object(
           'utama', (select to_jsonb(pos) from pos),
           'samping', s.n,
           'sampingTotal', greatest(coalesce(game.cfg_num('RekapSideTotal', 34), 34)::bigint, s.n)))
    from s
$$;

create or replace function game.rekap_hitung(p_pid uuid, p_cutoff timestamptz default null) returns jsonb
language sql stable as $$
  select case when (game.rekap_hitung_a(p_pid, p_cutoff) ->> 'kosong') = 'true' then game.rekap_hitung_a(p_pid, p_cutoff)
              else game.rekap_hitung_a(p_pid, p_cutoff) || game.rekap_hitung_b(p_pid, p_cutoff) || game.rekap_hitung_c(p_pid, p_cutoff) end $$;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'mt_ops_ro') then
    grant execute on function game.rekap_hitung_c(uuid, timestamptz) to mt_ops_ro;
  end if;
end $$;
