-- =====================================================================
-- 0250 · Murka JD: Kejar Buruan
--   Banyak kapten belum menuntaskan Papan Buruan (sering karena pagar harian), jadi tidak bisa ikut serbuan bersama.
--   Selama Papan belum tuntas (langkah 1), tiap pelayaran TooGood -> Panggung Agung PASTI dicegat perwira:
--   tidak memandang peluang, pagar harian, Black Pearl, atau Bayangan. Kerusakan TETAP dibatasi pagar harian
--   (voy_resolve_round), jadi sesudah batas tercapai kapal tidak rusak lagi. Bos quest tetap didahulukan.
--   Sakelar: JdKejarOn (semua kapten) dan JdKejarUji (GM/penguji), bawaan mati. Panel GM: api_gmKejar.
--   voy_roll_encounter (salinan 0241), quest_arrival_redirect (0170), jd_view (0202) didefinisikan ulang. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('JdKejarOn', '0'), ('JdKejarUji', '0') on conflict (key) do nothing;

-- kapten ini sedang berhak dikejar?
create or replace function game.jd_kejar_ikut(p_pid uuid) returns boolean
language sql stable as $$
  select game.jd_fase() in ('cegat1', 'cegat2', 'serbu') and (
    (coalesce(game.cfg('JdKejarUji'), '0') = '1' and (game.penguji_saja(p_pid) or game.is_gm(p_pid)))
    or (coalesce(game.cfg('JdKejarOn'), '0') = '1'
        and exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 'jd' and step = 1)))
$$;
revoke all on function game.jd_kejar_ikut(uuid) from public, anon, authenticated;

create or replace function game.jd_kejar(p_pid uuid, p_asal text, p_tujuan text) returns boolean
language plpgsql stable as $$
begin
  if p_asal is distinct from 'toogood' or p_tujuan is distinct from 'jd_colosseum' then return false; end if;
  if not game.jd_kejar_ikut(p_pid) then return false; end if;
  begin
    if coalesce(game.pasir_era(p_pid), 'kini') <> 'kini' then return false; end if;
  exception when others then null;
  end;
  return true;
end $$;
revoke all on function game.jd_kejar(uuid, text, text) from public, anon, authenticated;

-- Salinan 0241 + cabang Kejar Buruan. Harus tetap memanggil voy_roll_encounter_bay (dibaca 0202).
create or replace function game.voy_roll_encounter(p_pid uuid, p_dest text) returns jsonb
language plpgsql volatile as $$
declare v jsonb; b jsonb; asal text; k jsonb;
begin
  if game.s6_sita(p_pid) then return null; end if;
  if game.s6_taring_di(p_pid, p_dest) then
    select coalesce(data -> 'taring', '{}'::jsonb) into b from game.player_quests where player_id = p_pid and quest_id = 's6';
    return game.s6_taring_enc(p_pid, greatest(1, least(3, coalesce((b ->> 'w')::int, 1))), (b ->> 'hp')::numeric);
  end if;
  -- Kejar Buruan (0250): pasti dicegat perwira, mendahului pagar harian, peluang, dan Bayangan
  begin
    select city_id into asal from game.player_location where player_id = p_pid;
    if (game.jd_kejar(p_pid, asal, p_dest)
        or (current_setting('mt.jd_kejar', true) = '1' and game.jd_kejar_ikut(p_pid)))   -- sudah dibelokkan pulang
       and game.quest_boss_encounter(p_pid, p_dest) is null then
      perform set_config('mt.jd_kejar', '', true);
      k := game.jd_enc(p_pid, game.jd_pilih_perwira(p_pid, p_dest, game.jd_tier(p_pid)));
      if k is not null then
        insert into game.jd_cegat_hari as h (player_id, hari, cegat) values (p_pid, game.jd_hari(), 1)
        on conflict (player_id, hari) do update set cegat = h.cegat + 1;
        return k;
      end if;
    end if;
  exception when others then
    raise warning '[jd kejar] gagal: %', sqlerrm;
  end;
  v := game.voy_roll_encounter_bay(p_pid, p_dest);
  begin
    if jsonb_typeof(v) = 'object' and v ->> 'randomPirate' = 'true' and game.jd_fase() = 'tenang' then return null; end if;
    if game.jd_fase() in ('cegat1', 'cegat2', 'serbu', 'gelanggang')
       and (v is null or jsonb_typeof(v) <> 'object' or v ->> 'jd' = 'true' or v ->> 'randomPirate' = 'true') then
      select city_id into asal from game.player_location where player_id = p_pid;
      if asal is distinct from p_dest and not game.jd_rute_aman(p_pid, asal, p_dest) and game.jd_bay_muncul(p_pid) then
        b := game.jd_bay_enc(p_pid);
        if b is not null then
          insert into game.jd_bayangan as t (player_id, temu, hari, hari_game) values (p_pid, 1, game.jd_hari(), game.game_day())
          on conflict (player_id) do update set temu = t.temu + 1, hari = excluded.hari, hari_game = excluded.hari_game;
          return b;
        end if;
      end if;
    end if;
  exception when others then
    raise warning '[jd bayangan] gagal: %', sqlerrm;
  end;
  return v;
end $$;

create or replace function game.quest_arrival_redirect(p_pid uuid, p_origin text, p_dest text) returns jsonb
language plpgsql as $$
begin
  if p_dest = 'jd_colosseum' and p_origin is distinct from 'jd_colosseum' then
    begin
      if game.jd_col_terbuka() and not game.jd_izin_col(p_pid) then
        -- Kejar Buruan (0250): jangan "quiet" (itu melewati cegatan). Kapal dibelokkan pulang, lalu dicegat di jalan.
        -- usirAt tidak disentuh, supaya sinematik usir tidak menimpa pertempuran atau terulang.
        if game.jd_kejar(p_pid, p_origin, p_dest) then
          perform set_config('mt.jd_kejar', '1', true);                          -- dibaca voy_roll_encounter, transaksi ini saja
          return jsonb_build_object('city', p_origin, 'jdKejar', true,
            'message', 'Panggung Agung masih tertutup bagimu, Kapten. Kapalmu berputar pulang ke TooGood.');
        end if;
        insert into game.jd_usir as u (player_id, at_ms, n) values (p_pid, game.jd_now(), 1)
        on conflict (player_id) do update set at_ms = excluded.at_ms, n = u.n + 1;
        return jsonb_build_object('city', p_origin, 'quiet', true, 'jdUsir', true,
          'message', 'Jhonpeace dandy: "Belum waktunya, Kapten. Pulanglah. Ceritakan pada semua orang bahwa panggungku sudah buka."');
      end if;
      if game.jd_col_terbuka() and p_origin is not null then
        perform game.jd_peserta_pastikan(p_pid);
        update game.jd_peserta set col_asal = p_origin, updated_at = now() where player_id = p_pid;
      end if;
    exception when others then
      raise warning '[jd usir] gagal: %', sqlerrm;
    end;
  end if;
  return game.quest_arrival_redirect_jd(p_pid, p_origin, p_dest);
end $$;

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
  begin
    if game.jd_kejar_ikut(p_pid) then j := j || jsonb_build_object('kejar', true); end if;
  exception when others then null;
  end;
  return j;
end $$;

-- ---------------------------------------------------------------------
-- Panel GM
-- ---------------------------------------------------------------------
create or replace function public.api_gmKejar(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_id uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status'));
begin
  if not game.is_gm(v_id) then raise exception 'Perintah ini khusus GM.'; end if;
  if v_act in ('on', 'uji') then
    perform game.cfg_set(case when v_act = 'on' then 'JdKejarOn' else 'JdKejarUji' end,
                         case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act <> 'status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return jsonb_build_object('on', coalesce(game.cfg('JdKejarOn'), '0') = '1', 'uji', coalesce(game.cfg('JdKejarUji'), '0') = '1',
    'belum', (select count(*) from game.player_quests where quest_id = 'jd' and step = 1));
end $$;
select game.expose('api_gmkejar');
