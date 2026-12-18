-- =====================================================================
-- 0188 · Murka Jhonpeace dandy · jadwal pemicu waktu (jd_tunggu)
--
--   Masalah: game hanya memuat ulang data setelah pemain beraksi. Pemain yang sedang diam di pelabuhan saat
--   JdMulai (S1), Malam Umpan (S3), pembukaan Bab 2, atau pergantian hari tenang tiba tidak melihat apa pun
--   sampai ia mengklik sesuatu.
--   Solusi: jd_view memuat 'tunggu' = ms pemicu waktu berikutnya (bilangan epoch ms, sama skala dengan 'now'),
--   atau null bila tidak ada lagi. Klien menjadwalkan satu pemuatan data tepat pada jam server itu.
--   Pemicu yang dihitung: JdGosipA, JdGosipB, JdMulai, JdBab1Jam, JdBab2Buka, JdUmpan, JdBobby, awal dan akhir tiap
--   tanggal JdTenang, dan hari sesudah JdAkhir (fase kembali off). Hanya yang lebih besar dari jam JD sekarang.
--   Hanya baca config; tidak mengubah keadaan dunia. Aman diulang. Fungsi lain di jd_view tidak berubah (salinan 0174).
-- =====================================================================
create or replace function game.jd_tunggu() returns bigint
language plpgsql stable as $$
declare n bigint := game.jd_now(); best bigint := null; c bigint; k text; d text;
  kunci text[] := array['JdGosipA', 'JdGosipB', 'JdMulai', 'JdBab1Jam', 'JdBab2Buka', 'JdUmpan', 'JdBobby'];
  bawaan text[] := array['2026-12-12', '2026-12-16', '2026-12-20T10:00:00+07:00', '2026-12-20T12:00:00+07:00', '2026-12-25T00:00:00+07:00', '2026-12-26T20:00:00+07:00', '2026-12-27'];
  i int;
begin
  for i in 1 .. array_length(kunci, 1) loop
    c := game.jd_cfg_ms(kunci[i], bawaan[i]);
    if c is not null and c > n and (best is null or c < best) then best := c; end if;
  end loop;
  for d in select unnest(string_to_array(replace(coalesce(game.cfg('JdTenang'), ''), ' ', ''), ',')) loop
    c := game.jd_ms_of(d);
    if c is null then continue; end if;
    if c > n and (best is null or c < best) then best := c; end if;
    c := c + 86400000;
    if c > n and (best is null or c < best) then best := c; end if;
  end loop;
  c := game.jd_cfg_ms('JdAkhir', '2027-01-10') + 86400000;
  if c > n and (best is null or c < best) then best := c; end if;
  return best;
exception when others then
  return null;
end $$;
revoke all on function game.jd_tunggu() from public, anon, authenticated;

-- jd_view (menggantikan 0174): hanya menambah kunci 'tunggu' pada objek dasar
create or replace function game.jd_view(p_pid uuid) returns jsonb
language plpgsql as $$
declare f text; gug boolean; bob boolean; v jsonb; mulai bigint; usir bigint; g game.jd_global; cn jsonb; hadir boolean; nama jsonb; ps game.jd_peserta; gd jsonb;
begin
  begin perform game.jd_cek(); exception when others then raise warning '[jd cek] %', sqlerrm; end;
  f := game.jd_fase(); gug := game.jd_mb_gugur();
  bob := gug and game.jd_now() >= game.jd_cfg_ms('JdBobby', '2026-12-27');
  if f = 'off' then
    if gug and coalesce(game.cfg('JdOn'), '1') = '1' then
      return jsonb_build_object('fase', f, 'now', game.jd_now(), 'gosip', 0, 'mbGugur', true, 'bobby', bob, 'tenang', false);
    end if;
    return null;
  end if;
  v := jsonb_build_object('fase', f, 'now', game.jd_now(), 'gosip', game.jd_gosip(),
    'mbGugur', gug, 'bobby', bob, 'tenang', f = 'tenang', 'tunggu', game.jd_tunggu());
  begin
    if f not in ('gosipA', 'gosipB') then
      mulai := game.jd_cfg_ms('JdMulai', '2026-12-20T10:00:00+07:00');
      select u.at_ms into usir from game.jd_usir u where u.player_id = p_pid;
      cn := jsonb_build_object('muncul', mulai);
      select * into g from game.jd_global where id = 1;
      if g.umpan_at is not null then
        select * into ps from game.jd_peserta where player_id = p_pid;
        hadir := coalesce(ps.umpan_hadir, false);
        select coalesce(jsonb_agg(n), '[]'::jsonb) into nama from (
          select coalesce(nullif(s.ship_name, ''), 'Kapal') n
            from game.jd_peserta jp join game.ships s on s.player_id = jp.player_id
           where jp.umpan_hadir order by (jp.player_id = p_pid) desc, jp.player_id limit 12) x;
        cn := cn || jsonb_build_object('umpan', jsonb_build_object('at', (extract(epoch from g.umpan_at) * 1000)::bigint, 'hadir', hadir, 'nama', nama));
      end if;
      if g.titik_info <> '{}'::jsonb then
        cn := cn || jsonb_build_object('genderang', (
          select jsonb_agg(jsonb_build_object('b', e.key::int, 'at', (e.value ->> 'at')::bigint, 'nama', e.value -> 'nama') order by e.key::int desc)
            from jsonb_each(g.titik_info) e));
      end if;
      if g.selesai_at is not null then
        perform game.jd_dinding_isi();
        cn := cn || jsonb_build_object('selesai', (extract(epoch from g.selesai_at) * 1000)::bigint);
      end if;
      v := v || jsonb_build_object('cine', cn, 'usirAt', coalesce(usir, 0), 'cukup', game.jd_cukup(p_pid), 'q', game.jd_quest_view(p_pid));
      if g.umpan_at is not null then
        v := v || jsonb_build_object('lumbung', game.jd_lumbung_pct(), 'putus', g.lumbung_putus_at is not null);
        if game.jd_step(p_pid) >= 3 then v := v || jsonb_build_object('serbu', game.jd_serbu_info(p_pid)); end if;
      end if;
      if g.lumbung_putus_at is not null then
        v := v || jsonb_build_object('col', game.jd_col_pct(), 'colBeku', g.col_nol_at is not null);
      end if;
      gd := game.jd_gerbang_view();
      if gd is not null then v := v || jsonb_build_object('gerbang', gd); end if;
      if f = 'selesai' then v := v || jsonb_build_object('kartuAkhir', game.jd_kartu_akhir(p_pid)); end if;
    end if;
  exception when others then null;
  end;
  return v;
exception when others then
  return null;
end $$;
