-- Kabar zafachmie (0258): selama Panggung Agung diserbu (lumbung putus, dinding masih berdiri), zafachmie memanggil
-- kapten lewat Obrolan Dunia sekali per hari game, lengkap dengan sisa HP Colosseum (permintaan pemilik 27 Des 2026;
-- khusus kabar ini aturan "tanpa angka HP di chat" tidak dipakai). Pemicu malas lewat jd_cek (tanpa pg_cron).
-- Hanya kabar terbarunya yang tersisa di chat; dinding runtuh = satu pamit; event usai = semua kabarnya disapu.
-- Gerbang config: JdSiarOn (bawaan '0', dinyalakan GM dari panel).

insert into game.config(key, value) values ('JdSiarOn', '0') on conflict (key) do nothing;

create or replace function game.jd_siar_teks() returns text
language sql stable as $$
  select 'Kapten semua! Belum lapor? Temui aku di Balai Gubernur TooGood, lalu bantu serang Panggung Agung. ' ||
         'Yang sudah lapor, terus hantam! Sisa HP Colosseum: ' ||
         replace(to_char(greatest(0, round(g.col_hp)), 'FM999,999,999'), ',', '.') || ' (' || game.jd_col_pct() || '%).'
  from game.jd_global g where g.id = 1
$$;

-- hanya baris kabar buatan zafachmie (pengirim sistem); obrolan kapten tidak tersentuh
create or replace function game.jd_siar_bersih() returns void
language sql as $$
  delete from game.mp_chat where channel = 'g' and msg ->> 'p' = 'sys' and msg ->> 'n' = 'zafachmie'
$$;

create or replace function game.jd_siar() returns void
language plpgsql as $$
declare g game.jd_global; v_hari text;
begin
  select * into g from game.jd_global where id = 1;
  if game.jd_usai() then
    delete from game.config where key = 'JdSiarHari';
    perform game.jd_siar_bersih();
    return;
  end if;
  if coalesce(game.cfg('JdSiarOn'), '0') <> '1' or game.jd_fase() = 'off' or g.lumbung_putus_at is null then return; end if;
  if g.col_nol_at is not null then
    delete from game.config where key = 'JdSiarHari';
    if found then                                      -- pamit sekali, hanya bila ia pernah menyiarkan
      perform game.jd_siar_bersih();
      perform game.sys_chat('zafachmie', 'Dinding Panggung Agung sudah runtuh. Terima kasih, Kapten semua. Aku kembali ke mejaku dulu.', 'toogood');
    end if;
    return;
  end if;
  v_hari := game.game_day()::text;
  if game.cfg('JdSiarHari') is not distinct from v_hari then return; end if;   -- tanpa mengunci baris di tiap muat data
  insert into game.config as c (key, value) values ('JdSiarHari', v_hari)
    on conflict (key) do update set value = excluded.value where c.value is distinct from excluded.value;
  if not found then return; end if;                    -- pemanggil lain sudah menyiarkan hari game ini
  perform game.jd_siar_bersih();
  perform game.sys_chat('zafachmie', game.jd_siar_teks(), 'toogood');
end $$;

create or replace function game.jd_siar_view() returns jsonb
language sql stable as $$
  select jsonb_build_object('on', coalesce(game.cfg('JdSiarOn'), '0') = '1',
    'serbu', g.lumbung_putus_at is not null and g.col_nol_at is null and not game.jd_usai(),
    'contoh', game.jd_siar_teks())
  from game.jd_global g where g.id = 1
$$;

revoke all on function game.jd_siar_teks() from public, anon, authenticated;
revoke all on function game.jd_siar_bersih() from public, anon, authenticated;
revoke all on function game.jd_siar() from public, anon, authenticated;
revoke all on function game.jd_siar_view() from public, anon, authenticated;

-- Salinan 0243 + kabar zafachmie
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
end $$;
revoke all on function game.jd_cek() from public, anon, authenticated;

-- Salinan api_gmJd 0243 + ['siar', '1'|'0']
create or replace function public.api_gmJd(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_id uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status')); v_mode text;
begin
  if not game.is_gm(v_id) then raise exception 'Perintah ini khusus GM.'; end if;
  if v_act = 'tony' then
    v_mode := lower(btrim(coalesce(game.arg(a, 1), '')));
    if v_mode = 'jadwal' then v_mode := ''; end if;
    if v_mode not in ('', 'beku', 'normal') then raise exception 'Mode Tony tidak dikenal.'; end if;
    perform game.cfg_set('JdTonyMode', v_mode);
  elsif v_act = 'hadiah_pratinjau' then
    return game.jd_gm_status() || jsonb_build_object('hadiahOn', coalesce(game.cfg('JdHadiahOn'), '0') = '1', 'hadiah', game.jd_hadiah_pratinjau(), 'jadwal', game.jd_jadwal_baca());
  elsif v_act = 'hadiah_on' then
    perform game.cfg_set('JdHadiahOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act = 'jadwal_set' then
    perform game.jd_jadwal_set(game.arg(a, 1), game.arg(a, 2));
  elsif v_act = 'otomatis' then
    perform game.cfg_set('JdGmAuto', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
    perform game.jd_gm_otomatis();
  elsif v_act = 'tahan' then
    perform game.cfg_set('RekapTahan', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
    -- menahan sesudah terbuka otomatis: tutup lagi; melepas: dibuka lagi pada giliran berikut
    if game.arg(a, 1) in ('1', 'true') then
      if exists (select 1 from game.config where key = 'GmOto_rekap') then
        perform game.cfg_set('RekapOpen', '0');
        delete from game.config where key = 'GmOto_rekap';
      end if;
    else
      perform game.jd_gm_otomatis();
    end if;
  elsif v_act = 'siar' then
    if game.arg(a, 1) in ('1', 'true') then
      perform game.cfg_set('JdSiarOn', '1');
      perform game.jd_siar();                         -- kabar pertama langsung terkirim
    else
      perform game.cfg_set('JdSiarOn', '0');
      delete from game.config where key = 'JdSiarHari';
      perform game.jd_siar_bersih();
    end if;
  elsif v_act not in ('status', 'jadwal') then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return game.jd_gm_status() || jsonb_build_object('hadiahOn', coalesce(game.cfg('JdHadiahOn'), '0') = '1', 'jadwal', game.jd_jadwal_baca(),
    'otomatis', game.jd_gm_oto_view(), 'siar', game.jd_siar_view());
end $$;
select game.expose('api_gmjd');
