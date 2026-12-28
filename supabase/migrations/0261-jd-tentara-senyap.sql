-- 0261 · Tentara galangan (permintaan pemilik 28 Des 2026, sesudah 0260): tanpa pengumuman, langsung menyala, dan bersih
-- sendiri begitu tak ada lagi yang diserbu (dinding runtuh atau event usai). Sekaligus memperbaiki panel GM yang ditolak
-- "Tak ada yang melayani itu di seberang titian" bila kapal GM sedang di seberang.

create or replace function game.jd_tentara_usai() returns boolean
language sql stable as $$
  select game.jd_usai() or coalesce((select g.col_nol_at is not null from game.jd_global g where g.id = 1), false)
$$;

-- menyala sekali saat migrasi; sesudahnya GM bebas menutup tanpa dinyalakan ulang
do $$
begin
  if game.gm_sekali('tentara_nyala') and not game.jd_tentara_usai() then perform game.cfg_set('JdTentaraOn', '1'); end if;
end $$;

-- pemicu malas lewat jd_cek: gerbang ditutup begitu tak ada lagi yang diserbu
create or replace function game.jd_tentara_tutup() returns void
language plpgsql as $$
begin
  if coalesce(game.cfg('JdTentaraOn'), '0') = '1' and game.jd_tentara_usai() then perform game.cfg_set('JdTentaraOn', '0'); end if;
end $$;
revoke all on function game.jd_tentara_usai() from public, anon, authenticated;
revoke all on function game.jd_tentara_tutup() from public, anon, authenticated;

-- Salinan 0258 + tutup tentara
create or replace function game.jd_cek() returns void
language plpgsql as $$
begin
  if game.jd_fase() not in ('off', 'gosipA', 'gosipB', 'selesai') then
    if not game.jd_mb_gugur() and game.jd_now() >= game.jd_cfg_ms('JdUmpan', '2026-12-26T20:00:00+07:00') then
      perform game.jd_umpan_jalan();
    end if;
    perform game.jd_gerbang_cek();
  end if;
  begin
    perform game.jd_gm_otomatis();
  exception when others then
    raise warning '[gm otomatis] %', sqlerrm;
  end;
  begin
    perform game.jd_siar();
  exception when others then
    raise warning '[jd siar] %', sqlerrm;
  end;
  begin
    perform game.jd_tentara_tutup();
  exception when others then
    raise warning '[jd tentara] %', sqlerrm;
  end;
end $$;
revoke all on function game.jd_cek() from public, anon, authenticated;

create or replace function game.jd_tentara_gm() returns jsonb
language sql stable as $$
  select jsonb_build_object('on', coalesce(game.cfg('JdTentaraOn'), '0') = '1', 'maks', greatest(0, game.cfg_num('JdTentaraMaks', 1))::int,
    'serbu', game.jd_tentara_serbu(), 'usai', game.jd_tentara_usai(),
    'daftar', (select jsonb_agg(jsonb_build_object('kota', coalesce(c.name, k.id), 'dipakai', t.city_id is not null,
                        'kapten', coalesce(nullif(p.character_name, ''), p.username)) order by k.no)
                 from unnest(string_to_array(replace(coalesce(game.cfg('JdTentaraKota'), ''), ' ', ''), ',')) with ordinality k(id, no)
                 left join game.cities c on c.city_id = k.id
                 left join game.jd_tentara t on t.city_id = k.id
                 left join game.players p on p.player_id = t.player_id))
$$;
revoke all on function game.jd_tentara_gm() from public, anon, authenticated;

-- Salinan 0260 tanpa pengumuman Obrolan Dunia
create or replace function public.api_jdTentara(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me game.players := game.me(); v_pid uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'status'));
        v_gm boolean := game.is_gm(game.uid());
begin
  perform game.jd_cek();
  if v_act = 'status' then return game.jd_tentara_view(v_pid, v_gm); end if;
  if v_act = 'rekrut' then return game.jd_tentara_rekrut(v_pid); end if;
  if v_act not in ('gm', 'on', 'maks') then raise exception 'Aksi tidak dikenal.'; end if;
  if not v_gm then raise exception 'Perintah ini khusus GM.'; end if;
  if v_act = 'on' then
    perform game.cfg_set('JdTentaraOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act = 'maks' then
    perform game.cfg_set('JdTentaraMaks', case when game.arg(a, 1) = '0' then '0' else '1' end);
  end if;
  return game.jd_tentara_gm();
end $$;
select game.expose('api_jdtentara');

-- Panel GM tetap bisa dipakai dari seberang titian. Semua api_gm* memeriksa sendiri bahwa pemanggilnya GM;
-- api_jdTentara di seberang tidak menawarkan apa pun kepada kapten biasa (tentara hanya ada di Mare).
do $$
begin
  drop function if exists game.s5_rpc_izin_tg(text);
  alter function game.s5_rpc_izin(text) rename to s5_rpc_izin_tg;
end $$;
revoke all on function game.s5_rpc_izin_tg(text) from public, anon, authenticated;
create or replace function game.s5_rpc_izin(p_fn text) returns boolean
language sql immutable as $$
  select game.s5_rpc_izin_tg(p_fn) or lower(coalesce(p_fn, '')) like 'api\_gm%' or lower(coalesce(p_fn, '')) = 'api_jdtentara'
$$;
