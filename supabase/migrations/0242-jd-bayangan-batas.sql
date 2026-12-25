-- 0242 · Bayangan Panggung punya batas harian sendiri
--   Dulu: kerusakan dari Bayangan masuk ke jd_cegat_hari.kondisi_hilang, sehingga menghabiskan pagar harian perwira.
--   Kapten tanpa Meriam Warlord jadi nyaris tak bisa menambah poin Papan Buruan sesudah dua pertemuan.
--   Sekarang: kerusakannya dicatat di kolom bay_hilang dengan batas JdBayanganBatas (% kondisi maks per hari WIB).
--   Pagar perwira (JdBatasKondisi) tidak disentuh Bayangan. Aman diulang (tes 0099).

alter table game.jd_cegat_hari add column if not exists bay_hilang numeric not null default 0;
insert into game.config(key, value) values ('JdBayanganBatas', '25') on conflict (key) do nothing;

create or replace function game.jd_bay_sisa(p_pid uuid) returns numeric
language sql stable as $$
  select greatest(0, floor(floor(greatest(0, game.cfg_num('JdBayanganBatas', 25)) / 100.0 * game.voy_max_cond(p_pid))
    - coalesce((select bay_hilang from game.jd_cegat_hari where player_id = p_pid and hari = game.jd_hari()), 0)))
$$;
revoke all on function game.jd_bay_sisa(uuid) from public, anon, authenticated;

-- Salinan 0202, hanya pencatatan kerusakannya yang berubah. Harus tetap menyebut voy_resolve_round_bay (dibaca 0202)
-- dan voy_resolve_round_jd (mesin di bawah pagar perwira, 0163).
create or replace function game.voy_resolve_round(p_tactic text, enc jsonb, stats jsonb, ship jsonb, p_gold bigint) returns jsonb
language plpgsql volatile as $$
declare
  r jsonb; pid uuid; wl boolean; rn int; lbl text; mx numeric; cd numeric := 0; dmg numeric; hp numeric; pudar boolean;
begin
  if coalesce(enc ->> 'bayangan', '') <> 'true' then
    return game.voy_resolve_round_bay(p_tactic, enc, stats, ship, p_gold);
  end if;
  begin pid := game.uid(); exception when others then pid := null; end;
  wl := game.jd_bay_warlord(pid);
  rn := greatest(1, coalesce(nullif(game.voy_num(enc -> 'round'), 0), 1))::int;
  lbl := 'Ronde ' || rn || ': ';
  mx := coalesce(nullif(game.voy_num(ship -> 'EffectiveMaxCondition'), 0), nullif(game.voy_num(ship -> 'MaxCondition'), 0), 100);

  if p_tactic = 'flee' then
    if random() * 100 < game.cfg_num('JdBayanganKabur', 5) then
      return jsonb_build_object('ends', true, 'endResult', 'fled',
        'message', lbl || 'entah bagaimana, kapalmu lolos dari kejaran Bayangan Panggung.');
    end if;
    cd := -greatest(1, game.voy_round(mx * coalesce((enc ->> 'atkPct')::numeric, 7) / 100 * (0.7 + random() * 0.6)));
    r := jsonb_build_object('conditionDelta', cd);
  elsif p_tactic in ('fire', 'reload') then
    -- langsung ke mesin di bawah pagar perwira: kerusakan Bayangan dihitung di sini
    r := game.voy_resolve_round_jd(p_tactic, enc, stats, ship, p_gold);
    if r is null then return r; end if;
    cd := coalesce((r ->> 'conditionDelta')::numeric, 0);
    if cd < 0 and enc ? 'atkPct' then
      cd := -greatest(1, game.voy_round(mx * coalesce((enc ->> 'atkPct')::numeric, 7) / 100 * (0.7 + random() * 0.6)));
    end if;
  else
    -- suap, runding, tabrak: ditolak oleh lapisan lama
    r := game.voy_resolve_round_bay(p_tactic, enc, stats, ship, p_gold);
  end if;
  if r is null or coalesce((r ->> 'invalidAction')::boolean, false) or coalesce((r ->> 'insufficientGold')::boolean, false) then
    return r;
  end if;

  if cd < 0 then
    if pid is not null then
      cd := -least(-cd, game.jd_bay_sisa(pid));
      if cd <> 0 then
        insert into game.jd_cegat_hari as h (player_id, hari, bay_hilang) values (pid, game.jd_hari(), -cd)
        on conflict (player_id, hari) do update set bay_hilang = h.bay_hilang + excluded.bay_hilang;
      end if;
    end if;
    if p_tactic = 'flee' then
      r := r || jsonb_build_object('conditionDelta', cd,
        'message', lbl || 'layarmu penuh, tapi bayangan itu sudah di depanmu (' || cd || ' Condition).');
    else
      r := r || jsonb_build_object('conditionDelta', cd, 'message',
        replace(replace(replace(regexp_replace(coalesce(r ->> 'message', ''), '\(-?\d+ Condition\)', '(' || cd || ' Condition)'),
          'Balasan tembakan mereka merobek lambung kapal', 'Serangan balasan Bayangan Panggung merobek lambung kapal'),
          'tembakan musuh menghantam kapal', 'serangan Bayangan Panggung menghantam kapal'),
          'mengejar dan sempat menembak', 'mengejar dan sempat menyerang'));
    end if;
  end if;

  hp := game.voy_num(enc -> 'enemyHp');
  dmg := game.voy_num(r -> 'enemyDamage');
  if not wl and dmg >= hp then
    r := r || jsonb_build_object('enemyDamage', greatest(0, hp - 1), 'message', (r ->> 'message') || ' Kabutnya menutup lagi.');
    dmg := greatest(0, hp - 1);
  end if;

  pudar := not wl and (rn >= greatest(1, game.cfg_num('JdBayanganRonde', 6))
                       or (pid is not null and game.jd_bay_sisa(pid) <= 0));
  -- pagar pengaman: tak ada pertempuran tanpa ujung
  pudar := pudar or (wl and rn >= 40 and dmg < hp);
  if pudar and not coalesce((r ->> 'ends')::boolean, false) then
    r := r || jsonb_build_object('ends', true, 'endResult', 'lost',
      'message', (r ->> 'message') || ' Bayangan Panggung memudar ke dalam kabut. Meriammu belum cukup untuknya, Kapten.');
  end if;
  return r;
end $$;
