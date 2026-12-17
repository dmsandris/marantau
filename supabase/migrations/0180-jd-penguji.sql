-- Panggung Terakhir G5a (trial beramai-ramai), 17 Des 2026.
--   Selama Bab 4 belum dibuka untuk umum (JdLagaOn = 0), hanya GM yang bisa masuk laga uji. Untuk trial dengan banyak kapten sungguhan,
--   akun yang namanya terdaftar di config FiturPenguji (mekanisme penguji yang sudah dipakai fitur lain, lihat game.penguji_saja) kini boleh
--   masuk antrean Bab 4. Laga tetap dimulai GM lewat api_gmWar ['uji', ...]; laga uji tidak menyentuh HP Jhonpeace dunia dan tidak memberi hadiah.
--   Tidak ada sakelar baru: FiturPenguji kosong (bawaan) = persis seperti sebelumnya. Pemain biasa tetap ditolak.
--   Begitu Bab 4 dibuka untuk umum (game.jd_laga_buka), aturan normal berlaku lagi untuk semua (penguji pun butuh step 10).
--   - game.jd_penguji_uji(pid): penguji DAN Bab 4 belum dibuka
--   - game.war_lobi_view dan api_war (menggantikan 0173): + 'jd'.'uji' dan antrean Bab 4 untuk penguji
--   Aman diulang.

create or replace function game.jd_penguji_uji(p_pid uuid) returns boolean
language sql stable as $$ select not game.jd_laga_buka() and game.penguji_saja(p_pid) $$;
revoke all on function game.jd_penguji_uji(uuid) from public, anon, authenticated;

create or replace function game.war_lobi_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v_laga bigint := game.war_aktif(p_pid); l game.war_laga; v_mode text;
begin
  if v_laga is not null then select * into l from game.war_laga where id = v_laga; end if;
  select mode into v_mode from game.war_antre where player_id = p_pid;
  return jsonb_build_object(
    'on', game.war_on(), 'min', game.cfg_num('WarAntreMin', 2)::int, 'maks', game.cfg_num('WarAntreMaks', 16)::int,
    'antre', v_mode is not null, 'antreMode', v_mode,
    'nAntre', (select count(*) from game.war_antre where lihat_at > now() - interval '20 seconds' and mode = 'bebas'),
    'laga', case when v_laga is null then null else jsonb_build_object('id', l.id, 'status', l.status, 'mode', l.mode,
      'mulaiMs', floor(extract(epoch from l.mulai_at) * 1000)::bigint, 'durasi', l.durasi,
      'peserta', (select count(*) from game.war_peserta where laga = l.id)) end,
    'jd', jsonb_build_object('buka', game.jd_laga_buka(), 'uji', game.jd_penguji_uji(p_pid), 'boleh', game.jd_step(p_pid) >= 10, 'malam', game.jd_malam(), 'now', game.jd_now(),
      'min', game.cfg_num('JdLagaMin', 8)::int, 'minMalam', game.cfg_num('JdLagaMalamMin', 6)::int, 'minAntre', game.cfg_num('JdAntreanMin', 6)::int,
      'maks', game.cfg_num('JdLagaMaks', 16)::int, 'hpPersen', game.jd_hp_persen(),
      'nAntre', (select count(*) from game.war_antre where lihat_at > now() - interval '20 seconds' and mode = 'jd')),
    'sekarang', floor(extract(epoch from now()) * 1000)::bigint);
end $$;

create or replace function public.api_war(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_me game.players := game.me(true); v_id uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'lobi'));
  v_gm boolean := game.is_gm(v_id); v_laga bigint; v_slot int; v_tim int; l game.war_laga; v_exp bigint; v_q bigint; v_mode text;
begin
  if v_act = 'lobi' then
    update game.war_antre set lihat_at = now() where player_id = v_id;
    perform game.war_cocok();
    perform game.war_cocok_jd();
    return game.war_lobi_view(v_id);
  elsif v_act = 'antre' then
    v_mode := lower(coalesce(nullif(game.arg(a, 1), ''), 'bebas'));
    if v_mode not in ('bebas', 'jd') then raise exception 'Aksi tidak dikenal.'; end if;
    if v_mode = 'jd' then
      if not (game.jd_laga_buka() or v_gm or game.jd_penguji_uji(v_id)) then raise exception 'Panggung itu belum dibuka, Kapten.'; end if;
      if not v_gm and not game.jd_penguji_uji(v_id) and game.jd_step(v_id) < 10 then raise exception 'Panggung itu belum menerimamu, Kapten.'; end if;
    elsif not (game.war_on() or v_gm) then raise exception 'Gelanggang belum dibuka.'; end if;
    if game.war_aktif(v_id) is not null then raise exception 'Kamu sedang berada di sebuah laga.'; end if;
    insert into game.war_antre(player_id, mode) values (v_id, v_mode)
    on conflict (player_id) do update set lihat_at = now(), mode = excluded.mode;
    return game.war_lobi_view(v_id);
  elsif v_act = 'keluar' then
    delete from game.war_antre where player_id = v_id;
    return game.war_lobi_view(v_id);
  elsif v_act = 'tiket' then
    v_laga := game.war_aktif(v_id);
    if v_laga is null then
      if not (game.war_on() or v_gm) then raise exception 'Gelanggang belum dibuka.'; end if;
      raise exception 'Kamu tidak sedang berada di sebuah laga.';
    end if;
    select * into l from game.war_laga where id = v_laga;
    if l.mode <> 'jd' and not (game.war_on() or v_gm) then raise exception 'Gelanggang belum dibuka.'; end if;
    select slot, tim into v_slot, v_tim from game.war_peserta where laga = v_laga and player_id = v_id;
    v_exp := floor(extract(epoch from now()))::bigint + game.cfg_num('WarTiketDetik', 120)::bigint;
    return jsonb_build_object('laga', v_laga, 'slot', v_slot, 'tim', v_tim, 'mode', l.mode, 'tiket', game.war_tiket(v_id, v_laga, v_exp),
      'ws', '/war/ws', 'mulaiMs', floor(extract(epoch from l.mulai_at) * 1000)::bigint,
      'sekarang', floor(extract(epoch from now()) * 1000)::bigint);
  elsif v_act = 'hasil' then
    v_q := game.arg_int(a, 1);
    select l2.* into l from game.war_laga l2 join game.war_peserta p on p.laga = l2.id
    where p.player_id = v_id and l2.status = 'selesai' and (v_q is null or l2.id = v_q) order by l2.id desc limit 1;
    if not found then return null; end if;
    select slot into v_slot from game.war_peserta where laga = l.id and player_id = v_id;
    return jsonb_build_object('laga', l.id, 'mode', l.mode, 'saya', v_slot, 'timMenang', (l.hasil ->> 'timMenang')::int, 'sebab', l.hasil ->> 'sebab',
      'durasiMs', (l.hasil ->> 'durasiMs')::bigint, 'jd', l.hasil -> 'jd',
      'peserta', (select jsonb_agg(jsonb_build_object('slot', p.slot, 'nama', p.nama, 'tim', p.tim, 'bot', p.bot, 'peran', p.peran, 'dmg', p.dmg,
        'ditahan', p.ditahan, 'tenggelamkan', p.tenggelamkan, 'selamat', p.selamat, 'tenggelamMs', p.tenggelam_ms) order by p.slot)
        from game.war_peserta p where p.laga = l.id));
  end if;
  raise exception 'Aksi tidak dikenal.';
end $$;
select game.expose('api_war');
