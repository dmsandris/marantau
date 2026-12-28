-- Pertahanan Colosseum separuh (0259, permintaan pemilik 28 Des 2026: dengan laju lama dindingnya terlalu lama runtuh).
-- Damage serbuan ke dinding = raw x JdDmgKali / JdColDef; JdColDef '0.5' = tiap serbuan mengikis dua kali lipat.
-- HP, kontribusi yang sudah tercatat, dan serbuan lumbung tidak diubah. Kembali normal: JdColDef '1'.

insert into game.config(key, value) values ('JdColDef', '0.5') on conflict (key) do nothing;

-- Salinan 0170 + pembagi pertahanan untuk target 'col'
create or replace function game.jd_serbu_hit(p_pid uuid, p_sesi bigint, p_h numeric, p_mundur boolean, p_akhir boolean) returns jsonb
language plpgsql as $$
declare s game.jd_serbu; l game.jd_lumbung; g game.jd_global; t bigint := game.jd_now(); v_dmgku numeric; v_el numeric; v_cap numeric; v_allow numeric;
        v_kena numeric; v_alasan text := null; v_putus boolean := false; v_kali numeric := greatest(0, game.cfg_num('JdDmgKali', 0.22)); v_col boolean;
        v_nol boolean := false;
begin
  select * into s from game.jd_serbu where id = p_sesi and player_id = p_pid for update;
  if not found then raise exception 'Serbuan itu tidak ada, Kapten.'; end if;
  v_col := s.target = 'col';
  if v_col then v_kali := v_kali / greatest(0.05, game.cfg_num('JdColDef', 0.5)); end if;   -- pertahanan dinding (0.5 = separuh)
  if s.status <> 'jalan' then
    return jsonb_build_object('selesai', true, 'hasil', game.jd_serbu_hasil(p_pid, s.id), 'lumbung', game.jd_lumbung_pct(), 'col', game.jd_col_pct());
  end if;
  v_dmgku := (s.cfg ->> 'dmg')::numeric;

  if t <= s.akhir_ms + 3000 and coalesce(p_h, 0) > 0 then          -- laporan yang datang terlalu lambat tidak menambah damage
    -- pagar DPS Raja Minyak (dua lambung, isi ulang 2,6 dtk, +35%, ledakan awal), dihitung KUMULATIF sejak mulai
    v_el := least((s.akhir_ms - s.mulai_ms) / 1000.0, greatest(0, (t - s.mulai_ms) / 1000.0) + 1.5);
    v_cap := v_dmgku * 2 / 2.6 * 1.35 * v_el + v_dmgku * 2.2;
    v_allow := greatest(0, least(least(1e7, p_h), v_cap - s.raw));
    if v_col then
      select * into g from game.jd_global where id = 1 for update;     -- kunci baris: pengurangan HP atomik antar kapten
      v_kena := least(g.col_hp, round(v_allow * v_kali));              -- HP Colosseum bilangan bulat: damage efektif bulat
      if v_kena > 0 then
        update game.jd_global set col_hp = col_hp - v_kena::bigint where id = 1;
        update game.jd_serbu set raw = raw + v_allow, dmg = dmg + v_kena, kena_ms = t where id = s.id;
        update game.jd_peserta set dmg_col = dmg_col + v_kena, updated_at = now() where player_id = p_pid;
        perform game.jd_col_titik();
        if g.col_hp - v_kena <= 0 then
          v_nol := game.jd_col_nol();
          v_alasan := 'jatuh';
        end if;
      elsif g.col_hp <= 0 then
        v_alasan := 'jatuh';
      end if;
    else
      select * into l from game.jd_lumbung where id = s.target for update;   -- kunci baris: pengurangan HP atomik antar kapten
      v_kena := least(l.hp, round(v_allow * v_kali, 2));
      if v_kena > 0 then
        update game.jd_lumbung set hp = hp - v_kena, putus_at = case when hp - v_kena <= 0 then to_timestamp(t / 1000.0) else putus_at end where id = s.target;
        update game.jd_serbu set raw = raw + v_allow, dmg = dmg + v_kena, kena_ms = t where id = s.id;
        update game.jd_peserta set dmg_lumbung = dmg_lumbung + v_kena, updated_at = now() where player_id = p_pid;
        if l.hp - v_kena <= 0 then
          perform game.sys_chat('Kabar Laut', 'Lumbung ' || initcap(l.id) || ' jatuh.');
          v_putus := game.jd_lumbung_cek_putus();
          v_alasan := 'jatuh';
        end if;
      elsif l.hp <= 0 then
        v_alasan := 'jatuh';
      end if;
    end if;
  end if;
  if v_alasan is null then
    if v_col then
      if (select col_hp from game.jd_global where id = 1) <= 0 then v_alasan := 'jatuh'; end if;
    else
      select * into l from game.jd_lumbung where id = s.target;
      if l.hp <= 0 then v_alasan := 'jatuh'; end if;
    end if;
  end if;
  if v_alasan is null and coalesce(p_mundur, false) then v_alasan := 'mundur'; end if;
  if v_alasan is null and (coalesce(p_akhir, false) or t >= s.akhir_ms) then v_alasan := 'waktu'; end if;

  if v_alasan is not null then
    perform game.jd_serbu_tutup(p_pid, s.id, v_alasan, least(t, s.akhir_ms));
    return jsonb_build_object('selesai', true, 'putus', v_putus or v_nol, 'hasil', game.jd_serbu_hasil(p_pid, s.id),
                              'lumbung', game.jd_lumbung_pct(), 'col', game.jd_col_pct());
  end if;
  return jsonb_build_object('selesai', false, 'lumbung', game.jd_lumbung_pct(), 'col', game.jd_col_pct());
end $$;
revoke all on function game.jd_serbu_hit(uuid, bigint, numeric, boolean, boolean) from public, anon, authenticated;
