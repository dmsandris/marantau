-- =====================================================================
-- Murka Jhonpeace dandy · Fase C · Bab 1 (KONSEP v1.1 §8, NASKAH §6)
--
--   1.1  tombol "Dengar kabar dari utara" di panel gubernur / ketua balai (mulai JdBab1Jam) -> peserta (step 1)
--   1.2  Papan Buruan: menang atas perwira = poin (Gagak Sorak 1 · Madam Rante 2 · Tuan Ruyung 3);
--        poin >= JdPapanTarget[tier] -> step 2
--   1.3  kartu gubernur / ketua balai (dibaca di dermaga) -> step 3; Bab 2 baru terbuka JdBab2Buka
--
-- Keadaan quest: game.player_quests (quest_id = 'jd'). Tak ada baris / step 0 = bukan peserta.
--   step 1 peserta · 2 Papan Buruan tuntas (1.3 menunggu) · 3 kartu 1.3 sudah dibaca (menunggu Bab 2)
--   data: {poin, menang:{gs,mr,tr}, t11, t12, t13}  (ms epoch jam JD)
--
-- ATURAN KERAS (GM): tidak ada hadiah, jumlah hadiah, atau petunjuk hadiah di mana pun di bab ini.
-- Tidak menyentuh RajaMinyak / EventKlaas. Tabel baru: tidak ada (pakai player_quests).
-- =====================================================================

insert into game.config(key, value) values
  ('JdBab1Jam',      '2026-12-20T12:00:00+07:00'),     -- tombol Bab 1 muncul (WIB)
  ('JdBab2Buka',     '2026-12-25T00:00:00+07:00'),     -- Bab 2 terbuka (Fase D)
  ('JdPapanTarget',  '0:3,1:4,2:6,3:8,4:9,5:9,6:9'),  -- poin Papan Buruan per tier kapal (tier:poin)
  ('JdPapanPoin',    '1:1,2:2,3:3')                    -- poin per kemenangan menurut pangkat perwira (pangkat:poin)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Kota Bab 1: delapan gubernur (Mare Nusantara) + enam ketua balai (Laut Jauh)
-- ---------------------------------------------------------------------
create or replace function game.jd_kota_bab1(p_city text) returns boolean
language sql immutable as $$
  select p_city = any (array['sunda_empire', 'joungjava', 'bjorneo', 'skitraw', 'toogood', 'ikn', 'paradiso', 'marie_regal',
                             'gading_island', 'otoland', 'empeer_depeer', 'freeyork', 'karang_garam', 'sowtour'])
$$;

-- target poin Papan Buruan untuk kapten ini (menurut tier kapal)
create or replace function game.jd_papan_target(p_pid uuid) returns int
language sql stable as $$
  select greatest(1, game.jd_peta('JdPapanTarget', '0:3,1:4,2:6,3:8,4:9,5:9,6:9', game.jd_tier(p_pid))::int)
$$;

-- langkah quest (0 = bukan peserta)
create or replace function game.jd_step(p_pid uuid) returns int
language sql stable as $$
  select coalesce((select step from game.player_quests where player_id = p_pid and quest_id = 'jd'), 0)
$$;

-- ---------------------------------------------------------------------
-- Kait Papan Buruan: kemenangan atas perwira (hanya peserta) menambah poin; poin >= target -> step 2
-- ---------------------------------------------------------------------
create or replace function game.jd_papan_catat(p_pid uuid, p_enc jsonb, p_result text) returns void
language plpgsql as $$
declare q game.player_quests; v_per text := p_enc ->> 'perwira'; v_pk int; v_poin int; v_naik int; v_baru int;
        v_menang jsonb;
begin
  if coalesce(p_enc ->> 'jd', '') <> 'true' or p_result <> 'won' or v_per is null then return; end if;
  select pangkat into v_pk from game.jd_perwira where id = v_per;
  if v_pk is null then return; end if;
  v_naik := game.jd_peta('JdPapanPoin', '1:1,2:2,3:3', v_pk)::int;
  if v_naik <= 0 then return; end if;
  select * into q from game.player_quests where player_id = p_pid and quest_id = 'jd' and step >= 1 for update;
  if not found then return; end if;
  v_poin := coalesce((q.data ->> 'poin')::int, 0) + v_naik;
  v_menang := coalesce(q.data -> 'menang', '{}'::jsonb)
              || jsonb_build_object(v_per, coalesce((q.data -> 'menang' ->> v_per)::int, 0) + 1);
  v_baru := q.step;
  if q.step = 1 and v_poin >= game.jd_papan_target(p_pid) then v_baru := 2; end if;
  update game.player_quests
     set step = v_baru,
         data = q.data || jsonb_build_object('poin', v_poin, 'menang', v_menang)
                       || case when v_baru = 2 and q.step = 1 then jsonb_build_object('t12', game.jd_now()) else '{}'::jsonb end,
         updated_at = now()
   where player_id = p_pid and quest_id = 'jd';
end $$;

-- quest_combat_end (pembungkus 0163 + Papan Buruan). Isi 0163 dipertahankan; pembungkus dalam tetap quest_combat_end_jd.
create or replace function game.quest_combat_end(p_pid uuid, p_enc jsonb, p_result text) returns void
language plpgsql as $$
begin
  perform game.quest_combat_end_jd(p_pid, p_enc, p_result);
  begin
    if coalesce(p_enc ->> 'jd', '') = 'true' then
      insert into game.jd_cegat_hari as h (player_id, hari, menang, kalah)
      values (p_pid, game.jd_hari(), case when p_result = 'won' then 1 else 0 end, case when p_result = 'sunk' then 1 else 0 end)
      on conflict (player_id, hari) do update
        set menang = h.menang + excluded.menang, kalah = h.kalah + excluded.kalah;
    end if;
  exception when others then
    raise warning '[jd cegat] catat hasil gagal: %', sqlerrm;
  end;
  begin
    perform game.jd_papan_catat(p_pid, p_enc, p_result);
  exception when others then
    raise warning '[jd papan] catat poin gagal: %', sqlerrm;
  end;
end $$;

-- ---------------------------------------------------------------------
-- Tampilan quest untuk klien (tanpa hadiah apa pun)
--   boleh  : JdBab1Jam sudah lewat (tombol 1.1 boleh tampil)
--   peserta, step
--   poin/target : hanya peserta (poin dipotong di target)
--   bab2   : JdBab2Buka sudah lewat
-- ---------------------------------------------------------------------
create or replace function game.jd_quest_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare q game.player_quests; t bigint := game.jd_now(); v jsonb; tgt int;
begin
  v := jsonb_build_object('boleh', t >= game.jd_cfg_ms('JdBab1Jam', '2026-12-20T12:00:00+07:00'),
                          'bab2', t >= game.jd_cfg_ms('JdBab2Buka', '2026-12-25T00:00:00+07:00'),
                          'peserta', false, 'step', 0);
  select * into q from game.player_quests where player_id = p_pid and quest_id = 'jd' and step >= 1;
  if found then
    tgt := game.jd_papan_target(p_pid);
    v := v || jsonb_build_object('peserta', true, 'step', q.step, 'target', tgt,
                                 'poin', least(tgt, coalesce((q.data ->> 'poin')::int, 0)));
  end if;
  return v;
exception when others then
  return jsonb_build_object('boleh', false, 'bab2', false, 'peserta', false, 'step', 0);
end $$;

-- ---------------------------------------------------------------------
-- jd_view (menggantikan 0163): + q (quest Bab 1) pada fase sesudah gosip. Tanpa hadiah.
-- ---------------------------------------------------------------------
create or replace function game.jd_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare f text := game.jd_fase(); gug boolean := game.jd_mb_gugur(); bob boolean; v jsonb; mulai bigint; usir bigint;
begin
  bob := gug and game.jd_now() >= game.jd_cfg_ms('JdBobby', '2026-12-27');
  if f = 'off' then
    if gug and coalesce(game.cfg('JdOn'), '1') = '1' then
      return jsonb_build_object('fase', f, 'now', game.jd_now(), 'gosip', 0, 'mbGugur', true, 'bobby', bob, 'tenang', false);
    end if;
    return null;
  end if;
  v := jsonb_build_object('fase', f, 'now', game.jd_now(), 'gosip', game.jd_gosip(),
    'mbGugur', gug, 'bobby', bob, 'tenang', f = 'tenang');
  begin
    if f not in ('gosipA', 'gosipB') then
      mulai := game.jd_cfg_ms('JdMulai', '2026-12-20T10:00:00+07:00');
      select u.at_ms into usir from game.jd_usir u where u.player_id = p_pid;
      v := v || jsonb_build_object('cine', jsonb_build_object('muncul', mulai),
                                   'usirAt', coalesce(usir, 0),
                                   'cukup', game.jd_cukup(p_pid),
                                   'q', game.jd_quest_view(p_pid));
    end if;
  exception when others then null;
  end;
  return v;
exception when others then
  return null;
end $$;

-- ---------------------------------------------------------------------
-- api_jd([aksi]) — pemain
--   ['status']   keadaan quest
--   ['mulai']    1.1  "Dengar kabar dari utara" (di dermaga gubernur / ketua balai, mulai JdBab1Jam)
--   ['dengar']   1.3  kartu gubernur / ketua balai sudah dibaca (Papan Buruan tuntas, di dermaga kota Bab 1)
-- Idempotent: mengulang aksi yang sudah terjadi tidak mengubah apa pun.
-- ---------------------------------------------------------------------
create or replace function public.api_jd(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me game.players := game.me(); v_pid uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'status'));
        v_f text := game.jd_fase(); v_city text; q game.player_quests;
begin
  if v_act = 'status' then return jsonb_build_object('q', game.jd_quest_view(v_pid)); end if;
  if v_act not in ('mulai', 'dengar') then raise exception 'Aksi tidak dikenal.'; end if;
  if v_f in ('off', 'gosipA', 'gosipB', 'selesai') then raise exception 'Belum ada kabar, Kapten.'; end if;
  if game.in_transit(v_pid) then raise exception 'Merapatlah dulu, Kapten.'; end if;
  v_city := game.current_city(v_pid);
  if not game.jd_kota_bab1(v_city) then raise exception 'Aksi tidak dikenal.'; end if;

  if v_act = 'mulai' then
    if game.jd_now() < game.jd_cfg_ms('JdBab1Jam', '2026-12-20T12:00:00+07:00') then raise exception 'Belum ada kabar, Kapten.'; end if;
    insert into game.player_quests(player_id, quest_id, step, data, started_at, updated_at)
    values (v_pid, 'jd', 1, jsonb_build_object('poin', 0, 'menang', '{}'::jsonb, 't11', game.jd_now()), now(), now())
    on conflict (player_id, quest_id) do update
      set step = 1, data = jsonb_build_object('poin', 0, 'menang', '{}'::jsonb, 't11', game.jd_now()), updated_at = now()
      where game.player_quests.step < 1;
    return jsonb_build_object('ok', true, 'q', game.jd_quest_view(v_pid));
  end if;

  -- 'dengar'
  select * into q from game.player_quests where player_id = v_pid and quest_id = 'jd' for update;
  if not found or q.step < 1 then raise exception 'Aksi tidak dikenal.'; end if;
  if q.step = 1 then raise exception 'Papan Buruan belum tuntas, Kapten.'; end if;
  if q.step = 2 then
    update game.player_quests set step = 3, data = data || jsonb_build_object('t13', game.jd_now()), updated_at = now()
     where player_id = v_pid and quest_id = 'jd';
  end if;
  return jsonb_build_object('ok', true, 'q', game.jd_quest_view(v_pid));
end $$;
select game.expose('api_jd');
