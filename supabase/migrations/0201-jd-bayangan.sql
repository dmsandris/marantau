-- =====================================================================
-- 0201 · Murka Jhonpeace dandy · Bab 1 · "Bayangan Panggung" (KONSEP-Murka-JD-Bayangan-Panggung)
--   - Lawan opsional: menggantikan sebagian cegatan perwira (semua tier). Tidak memberi poin Papan, tidak menahan Bab 2.
--   - Hampir tak bisa kabur; suap, runding, tabrak ditolak. Kalah hanya mengurangi kondisi (softSink, pagar harian).
--   - Hanya kapal dengan pengali meriam >= JdBayanganMeriamMin yang bisa menumbangkannya; kapal lain: HP-nya tak pernah habis,
--     ia memudar sesudah JdBayanganRonde ronde atau saat pagar harian tercapai.
--   - Bawaan MATI: JdBayanganOn=0 (semua pemain), JdBayanganUji=0 (GM/penguji saja, pasti muncul). Kehormatan hanya di Papan.
--   - Aman diulang (tes 0099). Pembungkus memakai pola ganti-nama yang sama dengan 0163.
-- =====================================================================

insert into game.config(key, value) values
  ('JdBayanganOn',        '0'),
  ('JdBayanganUji',       '0'),
  ('JdBayanganPeluang',   '4'),     -- % per cegatan perwira
  ('JdBayanganKabur',     '5'),     -- % berhasil kabur
  ('JdBayanganHp',        '5600'),
  ('JdBayanganAtk',       '7'),     -- % kondisi maks per serangan
  ('JdBayanganRonde',     '6'),     -- batas ronde bagi kapal yang tak mampu menumbangkannya
  ('JdBayanganMeriamMin', '5')
on conflict (key) do nothing;

insert into game.jd_perwira(id, nama, pangkat_nama, kapal, pangkat, hp, atk, suap, pembuka, menang_atas, kalah) values
  ('bp', 'Bayangan Panggung', 'Kapal hantu Colosseum', 'Tirai Hitam', 9, 5600, 7, 0,
    'Kau dengar tepuk tangan itu, Kapten? Tidak ada penontonnya. Hanya aku.',
    'Tirai turun untukmu, Kapten.',
    'Akhirnya... ada yang memadamkan lampuku.')
on conflict (id) do nothing;

create table if not exists game.jd_bayangan (
  player_id  uuid primary key references game.players(player_id) on delete cascade on update cascade,
  temu       int not null default 0,
  tumbang    int not null default 0,
  hari       date,
  tumbang_at timestamptz
);
alter table game.jd_bayangan enable row level security;

create or replace function game.jd_bay_uji(p_pid uuid) returns boolean
language sql stable as $$
  select coalesce(game.cfg('JdBayanganUji'), '0') = '1' and (game.penguji_saja(p_pid) or game.is_gm(p_pid))
$$;
revoke all on function game.jd_bay_uji(uuid) from public, anon, authenticated;

create or replace function game.jd_bay_warlord(ship jsonb) returns boolean
language sql stable as $$
  select game.voy_num(ship -> 'CannonDmgMul') >= game.cfg_num('JdBayanganMeriamMin', 5)
$$;
revoke all on function game.jd_bay_warlord(jsonb) from public, anon, authenticated;

-- muncul kali ini? Mode uji: selalu. Umum: peluang kecil, paling banyak sekali per kapten per hari WIB.
create or replace function game.jd_bay_muncul(p_pid uuid) returns boolean
language plpgsql volatile as $$
begin
  if game.jd_bay_uji(p_pid) then return true; end if;
  if coalesce(game.cfg('JdBayanganOn'), '0') <> '1' then return false; end if;
  if exists (select 1 from game.jd_bayangan where player_id = p_pid and hari = game.jd_hari()) then return false; end if;
  return random() * 100 < game.cfg_num('JdBayanganPeluang', 4);
end $$;
revoke all on function game.jd_bay_muncul(uuid) from public, anon, authenticated;

create or replace function game.jd_bay_enc(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare e jsonb := game.jd_enc(p_pid, 'bp'); hp numeric := greatest(100, round(game.cfg_num('JdBayanganHp', 5600)));
begin
  if e is null then return null; end if;
  return e || jsonb_build_object(
    'bayangan', true, 'enemyName', 'Bayangan Panggung', 'enemyLevel', 3, 'displayLevel', 99,
    'enemyMaxHp', hp, 'enemyHp', hp,
    'dmgTaken', round(game.cfg_num('JdDmgDasar', 140) / (hp * 0.25), 6),
    'atkPct', greatest(1, game.cfg_num('JdBayanganAtk', 7)),
    'noTalk', true, 'noTalkMsg', 'Bayangan itu tidak menjawab, Kapten.',
    'noRam', true, 'noRamMsg', 'Haluanmu hanya menembus kabut, Kapten. Ia tak bisa ditabrak.',
    'wonMsg', 'Bayangan Panggung: "Akhirnya... ada yang memadamkan lampuku."',
    'softSinkMsg', 'Bayangan Panggung: "Tirai turun untukmu, Kapten." Kapalmu ditarik pulang ke pelabuhan asal, tanpa kehilangan muatan.');
end $$;
revoke all on function game.jd_bay_enc(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- voy_roll_encounter: cegatan perwira bisa digantikan Bayangan
-- ---------------------------------------------------------------------
do $$
begin
  if position('voy_roll_encounter_bay' in pg_get_functiondef('game.voy_roll_encounter(uuid,text)'::regprocedure)) = 0 then
    drop function if exists game.voy_roll_encounter_bay(uuid, text);
    alter function game.voy_roll_encounter(uuid, text) rename to voy_roll_encounter_bay;
  end if;
end $$;
revoke all on function game.voy_roll_encounter_bay(uuid, text) from public, anon, authenticated;

create or replace function game.voy_roll_encounter(p_pid uuid, p_dest text) returns jsonb
language plpgsql volatile as $$
declare v jsonb; b jsonb;
begin
  v := game.voy_roll_encounter_bay(p_pid, p_dest);
  begin
    if v ->> 'jd' = 'true' and game.jd_bay_muncul(p_pid) then
      b := game.jd_bay_enc(p_pid);
      if b is not null then
        insert into game.jd_bayangan as t (player_id, temu, hari) values (p_pid, 1, game.jd_hari())
        on conflict (player_id) do update set temu = t.temu + 1, hari = excluded.hari;
        return b;
      end if;
    end if;
  exception when others then
    raise warning '[jd bayangan] gagal: %', sqlerrm;
  end;
  return v;
end $$;

-- ---------------------------------------------------------------------
-- voy_resolve_round: aturan khusus Bayangan
-- ---------------------------------------------------------------------
do $$
begin
  if position('voy_resolve_round_bay' in pg_get_functiondef('game.voy_resolve_round(text,jsonb,jsonb,jsonb,bigint)'::regprocedure)) = 0 then
    drop function if exists game.voy_resolve_round_bay(text, jsonb, jsonb, jsonb, bigint);
    alter function game.voy_resolve_round(text, jsonb, jsonb, jsonb, bigint) rename to voy_resolve_round_bay;
  end if;
end $$;
revoke all on function game.voy_resolve_round_bay(text, jsonb, jsonb, jsonb, bigint) from public, anon, authenticated;

create or replace function game.voy_resolve_round(p_tactic text, enc jsonb, stats jsonb, ship jsonb, p_gold bigint) returns jsonb
language plpgsql volatile as $$
declare
  r jsonb; pid uuid; wl boolean; rn int; lbl text; mx numeric; cd numeric; sisa numeric; dmg numeric; hp numeric; pudar boolean;
begin
  if coalesce(enc ->> 'bayangan', '') <> 'true' then
    return game.voy_resolve_round_bay(p_tactic, enc, stats, ship, p_gold);
  end if;
  begin pid := game.uid(); exception when others then pid := null; end;
  wl := game.jd_bay_warlord(ship);
  rn := greatest(1, coalesce(nullif(game.voy_num(enc -> 'round'), 0), 1))::int;
  lbl := 'Ronde ' || rn || ': ';

  if p_tactic = 'flee' then
    if random() * 100 < game.cfg_num('JdBayanganKabur', 5) then
      return jsonb_build_object('ends', true, 'endResult', 'fled',
        'message', lbl || 'entah bagaimana, kapalmu lolos dari kejaran Bayangan Panggung.');
    end if;
    mx := coalesce(nullif(game.voy_num(ship -> 'EffectiveMaxCondition'), 0), nullif(game.voy_num(ship -> 'MaxCondition'), 0), 100);
    cd := -greatest(1, game.voy_round(mx * coalesce((enc ->> 'atkPct')::numeric, 7) / 100 * (0.7 + random() * 0.6)));
    if pid is not null then
      sisa := greatest(0, floor(game.jd_pagar(pid) - game.jd_hilang_hari(pid)));
      cd := -least(-cd, sisa);
      if cd <> 0 then
        insert into game.jd_cegat_hari as h (player_id, hari, kondisi_hilang) values (pid, game.jd_hari(), -cd)
        on conflict (player_id, hari) do update set kondisi_hilang = h.kondisi_hilang + excluded.kondisi_hilang;
      end if;
    end if;
    r := jsonb_build_object('conditionDelta', cd,
      'message', lbl || 'layarmu penuh, tapi bayangan itu sudah di depanmu (' || cd || ' Condition).');
  else
    r := game.voy_resolve_round_bay(p_tactic, enc, stats, ship, p_gold);
    if r is null or coalesce((r ->> 'invalidAction')::boolean, false) or coalesce((r ->> 'insufficientGold')::boolean, false) then
      return r;
    end if;
  end if;

  hp := game.voy_num(enc -> 'enemyHp');
  dmg := game.voy_num(r -> 'enemyDamage');
  if not wl and dmg >= hp then
    r := r || jsonb_build_object('enemyDamage', greatest(0, hp - 1), 'message', (r ->> 'message') || ' Kabutnya menutup lagi.');
    dmg := greatest(0, hp - 1);
  end if;

  pudar := not wl and (rn >= greatest(1, game.cfg_num('JdBayanganRonde', 6))
                       or (pid is not null and game.jd_hilang_hari(pid) >= game.jd_pagar(pid)));
  -- pagar pengaman: tak ada pertempuran tanpa ujung
  pudar := pudar or (wl and rn >= 40 and dmg < hp);
  if pudar and not coalesce((r ->> 'ends')::boolean, false) then
    r := r || jsonb_build_object('ends', true, 'endResult', 'lost',
      'message', (r ->> 'message') || ' Bayangan Panggung memudar ke dalam kabut. Meriammu belum cukup untuknya, Kapten.');
  end if;
  return r;
end $$;

-- ---------------------------------------------------------------------
-- quest_combat_end: catat tumbang
-- ---------------------------------------------------------------------
do $$
begin
  if position('quest_combat_end_bay' in pg_get_functiondef('game.quest_combat_end(uuid,jsonb,text)'::regprocedure)) = 0 then
    drop function if exists game.quest_combat_end_bay(uuid, jsonb, text);
    alter function game.quest_combat_end(uuid, jsonb, text) rename to quest_combat_end_bay;
  end if;
end $$;
revoke all on function game.quest_combat_end_bay(uuid, jsonb, text) from public, anon, authenticated;

create or replace function game.quest_combat_end(p_pid uuid, p_enc jsonb, p_result text) returns void
language plpgsql as $$
begin
  perform game.quest_combat_end_bay(p_pid, p_enc, p_result);
  begin
    if p_enc ->> 'bayangan' = 'true' and p_result = 'won' then
      update game.jd_bayangan set tumbang = tumbang + 1, tumbang_at = now() where player_id = p_pid;
    end if;
  exception when others then
    raise warning '[jd bayangan] catat gagal: %', sqlerrm;
  end;
end $$;

-- ---------------------------------------------------------------------
-- jd_view: tambahan 'bayangan' untuk Papan Buruan (hanya bila pernah bertemu atau sudah ada penumbang)
-- ---------------------------------------------------------------------
create or replace function game.jd_bay_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare me game.jd_bayangan; lst jsonb;
begin
  select * into me from game.jd_bayangan where player_id = p_pid;
  select coalesce(jsonb_agg(jsonb_build_object('nama', x.nama, 'n', x.tumbang) order by x.tumbang desc, x.tumbang_at, x.player_id), '[]'::jsonb) into lst
    from (select b.player_id, b.tumbang, b.tumbang_at, coalesce(nullif(btrim(p.character_name), ''), p.username, 'Kapten') nama
            from game.jd_bayangan b join game.players p on p.player_id = b.player_id
           where b.tumbang > 0 order by b.tumbang desc, b.tumbang_at, b.player_id limit 10) x;
  if coalesce(me.temu, 0) = 0 and lst = '[]'::jsonb then return null; end if;
  return jsonb_build_object('temu', coalesce(me.temu, 0), 'tumbang', coalesce(me.tumbang, 0), 'penumbang', lst);
end $$;
revoke all on function game.jd_bay_view(uuid) from public, anon, authenticated;

do $$
begin
  if position('jd_view_bay' in pg_get_functiondef('game.jd_view(uuid)'::regprocedure)) = 0 then
    drop function if exists game.jd_view_bay(uuid);
    alter function game.jd_view(uuid) rename to jd_view_bay;
  end if;
end $$;
revoke all on function game.jd_view_bay(uuid) from public, anon, authenticated;

create or replace function game.jd_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare j jsonb := game.jd_view_bay(p_pid); b jsonb;
begin
  if j is null then return j; end if;
  begin
    b := game.jd_bay_view(p_pid);
    if b is not null then j := j || jsonb_build_object('bayangan', b); end if;
  exception when others then null;
  end;
  return j;
end $$;

-- ---------------------------------------------------------------------
-- Panel GM
-- ---------------------------------------------------------------------
create or replace function public.api_gmBayangan(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_id uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status'));
begin
  if not game.is_gm(v_id) then raise exception 'Perintah ini khusus GM.'; end if;
  if v_act in ('on', 'uji') then
    perform game.cfg_set(case when v_act = 'on' then 'JdBayanganOn' else 'JdBayanganUji' end,
                         case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act <> 'status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return jsonb_build_object('on', coalesce(game.cfg('JdBayanganOn'), '0') = '1', 'uji', coalesce(game.cfg('JdBayanganUji'), '0') = '1',
    'temu', (select coalesce(sum(temu), 0) from game.jd_bayangan), 'tumbang', (select coalesce(sum(tumbang), 0) from game.jd_bayangan));
end $$;
select game.expose('api_gmbayangan');
