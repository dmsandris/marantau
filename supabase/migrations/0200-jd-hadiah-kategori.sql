-- 0200 · Murka Jhonpeace dandy · pembagian kolam hadiah menurut effort dan damage di empat bab (gantikan bagian 0174).
-- Sebelumnya: proporsional hanya menurut kontribusi Colosseum (kontribusi_beku). Sekarang skor tiap kapten:
--   bagian kapten di tiap kategori (nilai kapten / total semua kapten) x bobot kategori, dibagi jumlah bobot kategori yang ada isinya.
--   Papan Buruan (poin, dijepit JdHadiahPapanCap), Lumbung (dmg_lumbung), Colosseum (kontribusi beku), Laga Bab 4 (laga_dmg).
--   Kategori tanpa data sama sekali (total 0) tidak mengambil bobot: kolam tetap terbagi penuh. Peserta tanpa nilai apa pun: tanpa bagian.
-- Pembayaran, sakelar JdHadiahOn, kartu penutup, dan aturan tanpa petunjuk hadiah sebelum kartu penutup tidak berubah.
-- Aman diulang (tes 0099).

insert into game.config(key, value) values
  ('JdHadiahWPapan',     '10'),
  ('JdHadiahWLumbung',   '20'),
  ('JdHadiahWColosseum', '40'),
  ('JdHadiahWLaga',      '30'),
  ('JdHadiahPapanCap',   '70')
on conflict (key) do nothing;

-- skor tiap peserta + nilai mentah tiap kategori. p_beku: true = Colosseum pakai kontribusi beku; false = dmg_col langsung (perkiraan GM)
create or replace function game.jd_hadiah_skor(p_beku boolean default true)
returns table(pid uuid, skor numeric, vp numeric, vl numeric, vc numeric, vg numeric)
language sql stable as $$
  with cfg as (
    select greatest(0, game.cfg_num('JdHadiahWPapan', 10)) wp, greatest(0, game.cfg_num('JdHadiahWLumbung', 20)) wl,
           greatest(0, game.cfg_num('JdHadiahWColosseum', 40)) wc, greatest(0, game.cfg_num('JdHadiahWLaga', 30)) wg,
           greatest(1, game.cfg_num('JdHadiahPapanCap', 70)) cap
  ), v as (
    select jp.player_id pid,
           coalesce(least(greatest((q.data ->> 'poin')::numeric, 0), cfg.cap), 0) vp,
           greatest(coalesce(jp.dmg_lumbung, 0), 0) vl,
           greatest(coalesce(case when p_beku then jp.kontribusi_beku else jp.dmg_col end, 0), 0) vc,
           greatest(coalesce(jp.laga_dmg, 0), 0) vg
      from game.jd_peserta jp cross join cfg
      left join game.player_quests q on q.player_id = jp.player_id and q.quest_id = 'jd'
  ), t as (select sum(vp) tp, sum(vl) tl, sum(vc) tc, sum(vg) tg from v)
  select v.pid,
         (case when t.tp > 0 then cfg.wp * v.vp / t.tp else 0 end + case when t.tl > 0 then cfg.wl * v.vl / t.tl else 0 end
          + case when t.tc > 0 then cfg.wc * v.vc / t.tc else 0 end + case when t.tg > 0 then cfg.wg * v.vg / t.tg else 0 end)
         / nullif((case when t.tp > 0 then cfg.wp else 0 end + case when t.tl > 0 then cfg.wl else 0 end
                   + case when t.tc > 0 then cfg.wc else 0 end + case when t.tg > 0 then cfg.wg else 0 end), 0),
         v.vp, v.vl, v.vc, v.vg
    from v cross join t cross join cfg
$$;
revoke all on function game.jd_hadiah_skor(boolean) from public, anon, authenticated;

-- skor memakai bobot lama JdHadiahBobot sebagai pangkat (bawaan 1 = lurus proporsional); skor dalam pecahan 0..1
create or replace function game.jd_hadiah_w(p_kb numeric) returns numeric
language sql stable as $$
  select case when p_kb is null or p_kb <= 0 then 0::numeric
              when game.cfg_num('JdHadiahBobot', 1) = 1 then p_kb
              else power(p_kb, greatest(0.1, least(2, game.cfg_num('JdHadiahBobot', 1)))) end
$$;

create or replace function game.jd_hadiah_bagian(p_pid uuid, out gold bigint, out keping bigint) returns record
language plpgsql stable as $$
declare v_s numeric; v_sw numeric; v_w numeric;
begin
  gold := 0; keping := 0;
  select coalesce(sum(game.jd_hadiah_w(skor)), 0) into v_sw from game.jd_hadiah_skor(true) where skor > 0;
  select skor into v_s from game.jd_hadiah_skor(true) where pid = p_pid;
  if coalesce(v_s, 0) <= 0 then return; end if;
  v_w := game.jd_hadiah_w(v_s);
  if v_sw <= 0 or v_w <= 0 then return; end if;
  gold   := floor(greatest(0, game.cfg_num('JdHadiahGold', 30000000)) * v_w / v_sw)::bigint;
  keping := floor(greatest(0, game.cfg_num('JdHadiahKeping', 10000)) * v_w / v_sw)::bigint;
end $$;
revoke all on function game.jd_hadiah_bagian(uuid) from public, anon, authenticated;

create or replace function game.jd_hadiah_pratinjau() returns jsonb
language plpgsql stable as $$
declare v_g numeric := greatest(0, game.cfg_num('JdHadiahGold', 30000000)); v_k numeric := greatest(0, game.cfg_num('JdHadiahKeping', 10000));
        v_beku boolean; v_r jsonb;
begin
  select col_nol_at is not null into v_beku from game.jd_global where id = 1;
  v_beku := coalesce(v_beku, false);
  with k as (select pid, skor, vp, vl, vc, vg from game.jd_hadiah_skor(v_beku) where skor > 0),
  t as (select coalesce(sum(game.jd_hadiah_w(skor)), 0) sw, coalesce(sum(vc), 0) tot, count(*) n,
               coalesce(sum(vp), 0) tp, coalesce(sum(vl), 0) tl, coalesce(sum(vg), 0) tg from k),
  h as (
    select k.pid, k.vc kb, k.skor, k.vp, k.vl, k.vg,
           case when t.sw > 0 then floor(v_g * game.jd_hadiah_w(k.skor) / t.sw)::bigint else 0 end gold,
           case when t.sw > 0 then floor(v_k * game.jd_hadiah_w(k.skor) / t.sw)::bigint else 0 end keping
      from k, t
  ), m as (select coalesce(percentile_cont(0.5) within group (order by gold), 0) med, coalesce(sum(gold), 0) sg, coalesce(sum(keping), 0) sk from h)
  select jsonb_build_object('beku', v_beku, 'on', coalesce(game.cfg('JdHadiahOn'), '0') = '1', 'penerima', (select n from t), 'totalKontribusi', (select tot from t),
      'totalPapan', (select tp from t), 'totalLumbung', (select tl from t), 'totalLaga', (select tg from t),
      'bobotKategori', jsonb_build_object('papan', game.cfg_num('JdHadiahWPapan', 10), 'lumbung', game.cfg_num('JdHadiahWLumbung', 20),
                                          'colosseum', game.cfg_num('JdHadiahWColosseum', 40), 'laga', game.cfg_num('JdHadiahWLaga', 30)),
      'bobot', game.cfg_num('JdHadiahBobot', 1), 'kolamGold', v_g, 'kolamKeping', v_k, 'sumGold', m.sg, 'sumKeping', m.sk,
      'sisaGold', v_g - m.sg, 'sisaKeping', v_k - m.sk, 'median', m.med,
      'top', (select coalesce(jsonb_agg(jsonb_build_object('kapal', coalesce(nullif(s.ship_name, ''), 'Kapal'), 'kapten', coalesce(nullif(p.character_name, ''), p.username, ''),
                  'kontribusi', x.kb, 'papan', x.vp, 'lumbung', x.vl, 'laga', x.vg, 'skorPersen', round(x.skor * 100, 2),
                  'gold', x.gold, 'keping', x.keping, 'ganjil', m.med > 0 and x.gold > 3 * m.med) order by x.gold desc, x.pid), '[]'::jsonb)
                from (select * from h order by gold desc, pid limit 50) x
                join game.players p on p.player_id = x.pid left join game.ships s on s.player_id = x.pid))
    into v_r from m;
  return v_r;
end $$;
revoke all on function game.jd_hadiah_pratinjau() from public, anon, authenticated;
