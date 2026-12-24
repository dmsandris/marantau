-- 0225 · Rekap Pelayaran 2026 (24 Des 2026)
-- 1) Saga 5 terbaca "tamat" (sebelumnya selalu "sedang dijalani": quest s5 tidak mengisi done_at).
-- 2) Sidequest 24 -> 26: Buru Mata-mata JD (0217) dan Perintah Darurat Istana (0218) ikut dihitung.
-- Aman diulang.

-- Daftar dan pembagi diubah sekali saja (penanda: 'matamata' belum ada), supaya tidak menimpa setelan sesudahnya.
do $$
declare v_ids text[];
begin
  select string_to_array(replace(value, ' ', ''), ',') into v_ids from game.config where key = 'RekapSideIds';
  if v_ids is null or 'matamata' = any (v_ids) then return; end if;
  v_ids := v_ids || 'matamata'::text;
  if not ('perintah_darurat' = any (v_ids)) then v_ids := v_ids || 'perintah_darurat'::text; end if;
  update game.config set value = array_to_string(v_ids, ',') where key = 'RekapSideIds';
  update game.config set value = '26' where key = 'RekapSideTotal';
end $$;

-- Menggantikan versi 0215.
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
    select u.saga, u.sub,
           coalesce(q.done_at < c.cut, false)
           -- Saga 5 tidak mengisi done_at: tamatnya di data.tamat, waktunya di data.s70 (ms, saat langkah 70 selesai)
           or coalesce(u.quest_id = 's5' and q.data ->> 'tamat' = 'true'
                and coalesce(to_timestamp((q.data ->> 's70')::bigint / 1000.0), q.updated_at) < c.cut, false) as tamat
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
         + (select count(*) from game.rekap_lama l where l.player_id = p_pid)
         -- Perintah Darurat Istana (0218) tidak memakai player_quests: satu bila pernah mendengar/mengantar pesanan sungguhan (no > 0)
         + (select count(*) from c where 'perintah_darurat' = any (c.ids) and (
              exists (select 1 from game.pd_tahu t join game.pd_pesanan o on o.no = t.no
                       where t.player_id = p_pid and t.no > 0 and o.mulai < c.cut)
              or exists (select 1 from game.pd_antar a where a.player_id = p_pid and a.no > 0 and a.at < c.cut))) as n
  )
  select jsonb_build_object('posisi', jsonb_build_object(
           'utama', (select to_jsonb(pos) from pos),
           'samping', s.n,
           'sampingTotal', greatest(coalesce(game.cfg_num('RekapSideTotal', 26), 26)::bigint, s.n)))
    from s
$$;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'mt_ops_ro') then
    grant execute on function game.rekap_hitung_c(uuid, timestamptz) to mt_ops_ro;
  end if;
end $$;
