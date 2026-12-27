-- =====================================================================
-- 0253 · Sinematik tahun baru "First Dawn of 2027" (klien: FajarPertama.html, CinemaFajar.html).
--   Muncul sendiri mulai 1 Jan 2027 00.01 WIB sampai akhir hari itu, sekali per kapten; menonton (atau melewati) memberi Tanda Jasa 'fajar2027'.
--   Pawai = 10 kapten terkaya (gold + saldo bank - utang), dibekukan sekali sesudah 00.00 WIB supaya semua pemain melihat pawai yang sama.
--   GM, akun yang sedang suspend/banned, dan nama di RekapSembunyi tidak ikut pawai. Jumlah gold tidak pernah dikirim ke klien.
--   Tanpa hadiah gold/keping. Satu-satunya data pemain yang ditulis: penanda medali di players.meta.u (digabung, tidak menimpa).
--   Config: Fajar27On (sakelar), Fajar27Kunci, Fajar27Mulai, Fajar27Akhir. Pembungkus (akhiran _fj): s5_rpc_izin. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values
  ('Fajar27On', '1'),
  ('Fajar27Kunci', '2027-01-01T00:00:00+07:00'),   -- pawai dibekukan pada panggilan pertama sesudah jam ini
  ('Fajar27Mulai', '2027-01-01T00:01:00+07:00'),
  ('Fajar27Akhir', '2027-01-02T00:00:00+07:00')
on conflict (key) do nothing;

create table if not exists game.fajar27_pawai (
  urut int primary key,
  nama text not null,
  look jsonb,
  at   timestamptz not null default now()
);
create table if not exists game.fajar27_tonton (
  player_id  uuid primary key references game.players(player_id) on update cascade on delete cascade,
  mulai_at   timestamptz not null default now(),
  selesai_at timestamptz
);
alter table game.fajar27_pawai enable row level security;
alter table game.fajar27_tonton enable row level security;
revoke all on game.fajar27_pawai, game.fajar27_tonton from public, anon, authenticated;

create or replace function game.fajar27_jam(p_key text, p_def text) returns timestamptz
language plpgsql stable as $$
begin return coalesce(nullif(btrim(game.cfg(p_key)), ''), p_def)::timestamptz;
exception when others then return p_def::timestamptz;
end $$;

-- 10 kapten terkaya saat ini. Kapal pinjaman, sampan, dan rantai sitaan tidak dibawa: yang berpawai kapal milik kapten itu sendiri.
create or replace function game.fajar27_susun() returns table(urut int, nama text, look jsonb)
language sql stable as $$
  with t as (
    select p.player_id, p.character_name,
           row_number() over (order by p.gold + coalesce(p.bank_balance, 0) - coalesce(p.debt_balance, 0) desc, p.created_at, p.player_id) as n
      from game.players p
     where coalesce(p.archetype, '') <> '' and btrim(coalesce(p.character_name, '')) <> ''
       and not (lower(coalesce(p.username, '')) = any (game.honor_gm_names()))
       and not (lower(coalesce(p.username, '')) = any (string_to_array(lower(replace(coalesce(game.cfg('RekapSembunyi'), ''), ' ', '')), ',')))
       and not exists (select 1 from game.sanksi s where s.player_id = p.player_id and s.jenis in ('suspend', 'banned')
                         and s.dicabut_at is null and s.pulih_at is null and (s.sampai is null or s.sampai > now()))
  )
  select t.n::int, btrim(t.character_name), (v.j || jsonb_build_object('legend', null, 'kd', coalesce(v.j -> 'kdAsli', v.j -> 'kd'))) - 'rantai' - 'kdAsli' - 'kadet'
    from t cross join lateral (select game.ship_visual(t.player_id) as j) v
   where t.n <= 10
$$;

create or replace function game.fajar27_json(p_uji boolean) returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('nama', x.nama, 'look', x.look) order by x.urut), '[]'::jsonb)
    from (select urut, nama, look from game.fajar27_pawai where not p_uji
          union all select urut, nama, look from game.fajar27_susun() where p_uji) x
$$;

-- api_fajar27: ['status'] · ['siap'] (daftar pawai) · ['mulai'] (medali) · ['selesai'] · ['uji'] (GM: pawai saat ini, tanpa menyimpan apa pun)
create or replace function public.api_fajar27(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me game.players := game.me(true); v_pid uuid := v_me.player_id; v_act text := coalesce(game.arg(a, 0), 'status');
  t_kunci timestamptz := game.fajar27_jam('Fajar27Kunci', '2027-01-01T00:00:00+07:00');
  t_mulai timestamptz := game.fajar27_jam('Fajar27Mulai', '2027-01-01T00:01:00+07:00');
  t_akhir timestamptz := game.fajar27_jam('Fajar27Akhir', '2027-01-02T00:00:00+07:00');
  v_on boolean := coalesce(game.cfg('Fajar27On'), '0') = '1'; v_sudah boolean;
begin
  if v_act = 'uji' then
    if not game.is_gm(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;
    return jsonb_build_object('pawai', game.fajar27_json(true));
  end if;

  select coalesce((select selesai_at is not null from game.fajar27_tonton where player_id = v_pid), false) into v_sudah;
  if v_act = 'status' then
    if not v_on or now() >= t_akhir or coalesce(v_me.archetype, '') = '' then return jsonb_build_object('on', false); end if;
    return jsonb_build_object('on', true, 'sudah', v_sudah, 'now', (extract(epoch from clock_timestamp()) * 1000)::bigint,
      'kunci', (extract(epoch from t_kunci) * 1000)::bigint, 'mulai', (extract(epoch from t_mulai) * 1000)::bigint, 'akhir', (extract(epoch from t_akhir) * 1000)::bigint);
  end if;

  if not v_on or coalesce(v_me.archetype, '') = '' then raise exception 'Aksi tidak dikenal.'; end if;

  if v_act = 'siap' then
    if now() < t_kunci or now() >= t_akhir then raise exception 'Belum waktunya.'; end if;
    if not exists (select 1 from game.fajar27_pawai) then
      perform pg_advisory_xact_lock(hashtext('fajar27_pawai'));
      insert into game.fajar27_pawai(urut, nama, look) select s.urut, s.nama, s.look from game.fajar27_susun() s
       where not exists (select 1 from game.fajar27_pawai) on conflict (urut) do nothing;
    end if;
    return jsonb_build_object('sudah', v_sudah, 'pawai', game.fajar27_json(false));
  end if;

  -- kelonggaran 10 menit: yang mulai menonton menjelang tengah malam tetap tercatat
  if v_act in ('mulai', 'selesai') then
    if now() < t_mulai or now() >= t_akhir + interval '10 minutes' then raise exception 'Belum waktunya.'; end if;
    insert into game.fajar27_tonton(player_id, selesai_at) values (v_pid, case when v_act = 'selesai' then now() end)
    on conflict (player_id) do update set selesai_at = coalesce(game.fajar27_tonton.selesai_at, excluded.selesai_at);
    update game.players p set meta = game.meta_merge(p.meta, jsonb_build_object('u', jsonb_build_object('fajar2027', greatest(1, game.game_day()))))
     where p.player_id = v_pid and coalesce(p.meta -> 'u' -> 'fajar2027', 'null'::jsonb) = 'null'::jsonb;
    return jsonb_build_object('ok', true);
  end if;

  raise exception 'Aksi tidak dikenal.';
end $$;
select game.expose('api_fajar27');

revoke all on function game.fajar27_jam(text, text), game.fajar27_susun(), game.fajar27_json(boolean) from public, anon, authenticated;

-- kapten yang sedang di Asgard juga ikut menyambut
do $$
begin
  drop function if exists game.s5_rpc_izin_fj(text);
  alter function game.s5_rpc_izin(text) rename to s5_rpc_izin_fj;
end $$;
revoke all on function game.s5_rpc_izin_fj(text) from public, anon, authenticated;
create or replace function game.s5_rpc_izin(p_fn text) returns boolean
language sql immutable as $$ select game.s5_rpc_izin_fj(p_fn) or lower(coalesce(p_fn, '')) = 'api_fajar27' $$;
