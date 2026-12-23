-- 0215 · Rekap Pelayaran 2026 · sidequest menjadi 24 (keputusan Sansan 23 Des 2026)
-- 24 = 9 sidequest lama di RekapSideIds + Panggilan Ratu Marlya (0213) + Mr. Klaas (0137) + 5 bab Kisah Lapau
--      + Sumbangan Restorasi IKN (0032) + 7 quest dari server lama (Google Sheets, sebelum Supabase).
-- Repo publik: catatan server lama disimpan tanpa nama, hanya sidik md5(player_id). Aman diulang.

create table if not exists game.rekap_lama (
  player_id uuid not null references game.players(player_id) on update cascade on delete cascade,
  quest     text not null,
  primary key (player_id, quest)
);
alter table game.rekap_lama enable row level security;

insert into game.rekap_lama(player_id, quest)
select p.player_id, v.quest
  from (values
    ('e7939846ab576d5e6befe3fa1a6f56e6', 'hari_baru'),
    ('e7939846ab576d5e6befe3fa1a6f56e6', 'maaf_jt'),
    ('a353f820170eacc2d0bfd4ae19805e26', 'hari_baru'),
    ('a353f820170eacc2d0bfd4ae19805e26', 'undangan_gala'),
    ('a353f820170eacc2d0bfd4ae19805e26', 'maaf_jt'),
    ('f3c36f8720c93ae6cf721953895d23c2', 'hari_baru'),
    ('f3c36f8720c93ae6cf721953895d23c2', 'berangkat_pulang'),
    ('f3c36f8720c93ae6cf721953895d23c2', 'harta_nusantara')
  ) v(sidik, quest)
  join game.players p on md5(p.player_id::text) = v.sidik
on conflict do nothing;

-- Daftar dan pembagi diubah sekali saja (penanda: 'klaas_2026' belum ada), supaya tidak menimpa setelan sesudahnya.
do $$
declare v_ids text[];
begin
  select string_to_array(replace(value, ' ', ''), ',') into v_ids from game.config where key = 'RekapSideIds';
  if v_ids is null or 'klaas_2026' = any (v_ids) then return; end if;
  if not ('marlya' = any (v_ids)) then v_ids := v_ids || 'marlya'::text; end if;
  v_ids := v_ids || 'klaas_2026'::text;
  update game.config set value = array_to_string(v_ids, ',') where key = 'RekapSideIds';
  update game.config set value = '24' where key = 'RekapSideTotal';
end $$;

-- Menggantikan versi 0204: ditambah sumbangan Restorasi IKN (1 bila pernah menyumbang sebelum batas data) dan catatan server lama.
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
         + (select count(*) from game.ks_progress k, c where k.player_id = p_pid and k.bought_at < c.cut and coalesce(game.cfg('RekapSideKisah'), '1') = '1')
         -- kolam IKN hanya menyimpan waktu sumbangan terakhir; kolam yang sudah penuh sebelum batas berarti semua sumbangannya sebelum batas
         + (select count(*) from game.gr_donations d, c where d.player_id = p_pid and d.project_id = 'ikn' and d.total > 0
              and (d.last_at < c.cut or exists (select 1 from game.gr_projects g where g.id = 'ikn' and g.done_at < c.cut)))
         -- server lama: semuanya terjadi sebelum pindah server, jadi selalu sebelum batas data
         + (select count(*) from game.rekap_lama l where l.player_id = p_pid) as n
  )
  select jsonb_build_object('posisi', jsonb_build_object(
           'utama', (select to_jsonb(pos) from pos),
           'samping', s.n,
           'sampingTotal', greatest(coalesce(game.cfg_num('RekapSideTotal', 24), 24)::bigint, s.n)))
    from s
$$;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'mt_ops_ro') then
    grant select on game.rekap_lama to mt_ops_ro;
    grant execute on function game.rekap_hitung_c(uuid, timestamptz) to mt_ops_ro;
  end if;
end $$;
