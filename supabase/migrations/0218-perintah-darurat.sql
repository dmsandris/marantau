-- =====================================================================
-- 0218: quest singkat "Perintah Darurat Istana" (24 & 25 Des).
--   Ratu Marlya mengumumkan pesanan mendadak HANYA di Marie Regal (pesanan baru tercatat bagi kapten
--   yang mendengarnya di sana) -> serahkan penuh dari palka kepada gubernur di pulau tujuan ->
--   lima kapten tercepat langsung dibayar Keping Rantau. Tanpa gold.
--   Config: PdOn (0 = mati), PdGosip (gosip mulai beredar), PdJadwal (waktu tiap pesanan, dipisah koma;
--   tiap lima berurutan = satu hari), PdBarang1 / PdBarang2 (lima barang tiap hari, masing-masing
--   sekali, urutan diundi), PdMenit (lama pesanan), PdPenguji (GM & FiturPenguji dapat pesanan uji
--   sebelum pesanan pertama; tidak dihitung dan tidak dibayar).
--   Tidak menulis apa pun ke chat. Terpisah dari quest Panggilan Ratu Marlya (0213). Idempoten.
-- =====================================================================
insert into game.config(key, value) values
  ('PdOn', '1'), ('PdPenguji', '0'), ('PdMenit', '60'),
  ('PdGosip', '2026-12-24T08:00:00+07:00'),
  ('PdJadwal', '2026-12-24T10:00:00+07:00,2026-12-24T12:00:00+07:00,2026-12-24T14:00:00+07:00,2026-12-24T16:00:00+07:00,2026-12-24T20:00:00+07:00,'
            || '2026-12-25T08:00:00+07:00,2026-12-25T11:00:00+07:00,2026-12-25T12:00:00+07:00,2026-12-25T16:00:00+07:00,2026-12-25T20:00:00+07:00'),
  ('PdBarang1', 'tuak,rum,besi,mesiu,arms'),
  ('PdBarang2', 'beras,sugar,besi,mesiu,arms')
on conflict (key) do nothing;

create table if not exists game.pd_pesanan (       -- no 0 = pesanan uji
  no      int primary key,
  barang  text not null,
  jumlah  int not null,
  tujuan  text not null,
  mulai   timestamptz not null
);
alter table game.pd_pesanan enable row level security;

create table if not exists game.pd_tahu (          -- kapten yang sudah mendengar pesanan di Marie Regal
  player_id uuid not null references game.players(player_id) on delete cascade on update cascade,
  no        int not null,
  primary key (player_id, no)
);
alter table game.pd_tahu enable row level security;

create table if not exists game.pd_antar (
  player_id uuid not null references game.players(player_id) on delete cascade on update cascade,
  no        int not null,
  urutan    int not null,   -- 1..5; 0 = GM / uji, tidak dihitung
  keping    int not null default 0,
  at        timestamptz not null default now(),
  primary key (player_id, no)
);
alter table game.pd_antar enable row level security;

create or replace function game.pd_waktu() returns table(no int, mulai timestamptz, habis timestamptz)
language sql stable as $$
  select t.n::int, btrim(t.w)::timestamptz,
         btrim(t.w)::timestamptz + make_interval(mins => greatest(1, game.cfg_num('PdMenit', 60))::int)
    from unnest(string_to_array(coalesce(game.cfg('PdJadwal'), ''), ',')) with ordinality as t(w, n)
   where btrim(t.w) <> ''
$$;

create or replace function game.pd_uji(p_pid uuid) returns boolean
language sql stable as $$ select game.is_gm(p_pid) or game.fitur_on(p_pid, 'PdPenguji') $$;

create or replace function game.pd_peserta(p_pid uuid) returns boolean
language sql stable as $$
  select game.is_gm(p_pid)
      or exists(select 1 from game.player_quests q where q.player_id = p_pid and q.quest_id = 'warwerwor' and q.done_at is not null)
$$;

create or replace function game.pd_terisi(p_no int) returns int
language sql stable as $$ select count(*)::int from game.pd_antar where no = p_no and urutan > 0 $$;

-- selesai: pesanan terakhir habis waktu, atau sudah penuh
create or replace function game.pd_akhir() returns timestamptz
language sql stable as $$ select max(w.habis) from game.pd_waktu() w $$;

create or replace function game.pd_fase() returns text
language sql stable as $$
  select case
    when coalesce(game.cfg('PdOn'), '0') <> '1' or game.pd_akhir() is null then 'off'
    when now() >= game.pd_akhir() or game.pd_terisi((select max(w.no) from game.pd_waktu() w)) >= 5 then 'tutup'
    else 'buka' end
$$;

-- Undi satu pesanan: barang hari itu yang belum keluar, tujuan di enam pulau utama yang belum dipakai hari itu.
create or replace function game.pd_undi(p_no int, p_mulai timestamptz) returns void
language plpgsql as $$
declare v_hari int := case when p_no = 0 then 0 else (p_no - 1) / 5 end; v_barang text; v_tujuan text; v_jumlah int;
begin
  select btrim(b) into v_barang
    from unnest(string_to_array(coalesce(game.cfg('PdBarang' || (v_hari + 1)), game.cfg('PdBarang1')), ',')) b
    join game.commodities c on c.id = btrim(b)
   order by (select count(*) from game.pd_pesanan p where p.barang = btrim(b) and p.no > 0 and p.no <> p_no and (p.no - 1) / 5 = v_hari),
            random()
   limit 1;
  select c.city_id into v_tujuan from game.cities c
   where c.city_id in ('sunda_empire', 'joungjava', 'bjorneo', 'skitraw', 'toogood', 'ikn')
   order by (select count(*) from game.pd_pesanan p where p.tujuan = c.city_id and p.no > 0 and p.no <> p_no and (p.no - 1) / 5 = v_hari),
            random()
   limit 1;
  if v_barang is null or v_tujuan is null then return; end if;
  v_jumlah := case when p_no = 0 then 200 else 200 + 50 * floor(random() * 5)::int end;
  insert into game.pd_pesanan(no, barang, jumlah, tujuan, mulai) values (p_no, v_barang, v_jumlah, v_tujuan, p_mulai)
  on conflict (no) do nothing;
end $$;

-- Pesanan yang sedang berjalan untuk pemain ini (null = tidak ada).
create or replace function game.pd_sesi(p_pid uuid) returns game.pd_pesanan
language plpgsql as $$
declare w record; g game.pd_pesanan; v_pertama timestamptz;
begin
  select * into w from game.pd_waktu() t where now() >= t.mulai and now() < t.habis order by t.no desc limit 1;
  if found then
    select * into g from game.pd_pesanan where no = w.no;
    if not found then
      perform pg_advisory_xact_lock(hashtext('pd_undi'));
      perform game.pd_undi(w.no, w.mulai);
      select * into g from game.pd_pesanan where no = w.no;
    end if;
    g.mulai := w.mulai;
    return g;
  end if;
  select min(t.mulai) into v_pertama from game.pd_waktu() t;
  if game.pd_uji(p_pid) and now() < v_pertama then
    select * into g from game.pd_pesanan where no = 0;
    if found and now() < g.mulai + make_interval(mins => greatest(1, game.cfg_num('PdMenit', 60))::int) then return g; end if;
    if not game.in_transit(p_pid) and game.current_city(p_pid) = 'marie_regal' then
      delete from game.pd_antar where no = 0;
      delete from game.pd_tahu where no = 0;
      delete from game.pd_pesanan where no = 0;
      perform game.pd_undi(0, now());
      select * into g from game.pd_pesanan where no = 0;
      return g;
    end if;
  end if;
  return null;
end $$;

-- Key 'perintah' di getGameState. NULL = tidak berlaku (gosip & tombol ikut hilang di klien).
create or replace function game.pd_view(p_pid uuid) returns jsonb
language plpgsql as $$
declare
  g game.pd_pesanan; v jsonb; v_city text; v_istana boolean; v_uji boolean; v_tahu boolean := false;
  v_urut int; v_terisi int := 0; v_next timestamptz; v_habis timestamptz;
begin
  if game.pd_fase() <> 'buka' or not game.pd_peserta(p_pid) then return null; end if;
  v_uji := game.pd_uji(p_pid);
  if not v_uji and now() < coalesce(game.cfg('PdGosip'), '2000-01-01')::timestamptz then return null; end if;
  v_city := case when game.in_transit(p_pid) then null else game.current_city(p_pid) end;
  v_istana := coalesce(v_city = 'marie_regal', false);
  v := jsonb_build_object('selesai', (extract(epoch from game.pd_akhir()) * 1000)::bigint);
  g := game.pd_sesi(p_pid);
  if g.no is not null then
    v_habis := g.mulai + make_interval(mins => greatest(1, game.cfg_num('PdMenit', 60))::int);
    v_terisi := game.pd_terisi(g.no);
    select urutan into v_urut from game.pd_antar where player_id = p_pid and no = g.no;
    v_tahu := exists(select 1 from game.pd_tahu where player_id = p_pid and no = g.no);
    if not v_tahu and v_istana and v_terisi < 5 then
      insert into game.pd_tahu(player_id, no) values (p_pid, g.no) on conflict do nothing;
      v_tahu := true;
    end if;
    if v_tahu and (v_terisi < 5 or v_urut is not null) then
      v := v || jsonb_build_object('pesanan', jsonb_build_object(
        'no', g.no, 'mulai', (extract(epoch from g.mulai) * 1000)::bigint,
        'barang', g.barang, 'nama', (select name from game.commodities where id = g.barang), 'jumlah', g.jumlah,
        'tujuan', g.tujuan, 'tujuanNama', (select name from game.cities where city_id = g.tujuan),
        'habis', (extract(epoch from v_habis) * 1000)::bigint, 'sisa', greatest(0, 5 - v_terisi),
        'punya', coalesce(game.item_qty(p_pid, g.barang), 0), 'urutan', v_urut));
    elsif v_tahu then
      v := v || jsonb_build_object('penuh', true);
    end if;
  end if;
  select min(t.mulai) into v_next from game.pd_waktu() t where t.mulai > now();
  -- jam pesanan berikutnya: Ratu Marlya menyuruh kapten kembali pada jam itu
  if v_istana and v_next is not null then v := v || jsonb_build_object('lanjut', (extract(epoch from v_next) * 1000)::bigint); end if;
  if v_istana or v_habis is not null then
    v := v || jsonb_build_object('berikut', (extract(epoch from
           case when v_istana then least(coalesce(v_next, v_habis), coalesce(v_habis, v_next)) else v_habis end) * 1000)::bigint);
  end if;
  if v_istana then
    v := v || jsonb_build_object('daftar', (select coalesce(jsonb_agg(jsonb_build_object('n', x.n, 'a', x.a, 'j', x.j, 'aku', x.player_id = p_pid)
                                                              order by x.j desc, x.a desc, x.terakhir, x.player_id), '[]'::jsonb)
                from (select a.player_id, coalesce(nullif(btrim(p.character_name), ''), 'Kapten') n, count(*)::int a,
                             (count(*) filter (where a.urutan = 1))::int j, max(a.at) terakhir
                        from game.pd_antar a join game.players p on p.player_id = a.player_id
                       where a.no > 0 and a.urutan > 0 group by a.player_id, p.character_name) x));
  end if;
  return v;
end $$;

create or replace function public.api_perintah(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_me game.players := game.me(true); v_pid uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'status'));
  g game.pd_pesanan; v_urut int := 0; v_keping int := 0; v_bonus int := 0; v_hasil jsonb; v_nama text;
begin
  if v_act = 'antar' then
    if game.pd_fase() <> 'buka' or not game.pd_peserta(v_pid) then raise exception 'Perintah itu tidak sedang berlaku, Kapten.'; end if;
    if game.in_transit(v_pid) then raise exception 'Merapatlah dulu, Kapten.'; end if;
    g := game.pd_sesi(v_pid);
    -- nomor pesanan yang dilihat pemain harus sama: barang tidak boleh terpotong untuk pesanan yang lain
    if g.no is null or g.no::text is distinct from game.arg(a, 1) then raise exception 'Pesanan itu sudah ditutup.'; end if;
    if not exists(select 1 from game.pd_tahu where player_id = v_pid and no = g.no) then
      raise exception 'Dengarkan dulu perintahnya di Marie Regal.';
    end if;
    if game.current_city(v_pid) is distinct from g.tujuan then raise exception 'Gubernur yang menunggu ada di pulau lain.'; end if;
    perform pg_advisory_xact_lock(hashtext('pd_antar'));
    if exists(select 1 from game.pd_antar where player_id = v_pid and no = g.no) then raise exception 'Kirimanmu sudah diterima.'; end if;
    if g.no > 0 and not game.is_gm(v_pid) then
      v_urut := game.pd_terisi(g.no) + 1;
      if v_urut > 5 then raise exception 'Terlambat, Kapten. Lima kapal sudah lebih dulu.'; end if;
      v_keping := (array[1000, 800, 600, 400, 250])[v_urut];
    end if;
    if coalesce(game.item_qty(v_pid, g.barang), 0) < g.jumlah then raise exception 'Muatan di palkamu belum cukup.'; end if;
    perform game.adjust_inventory(v_pid, g.barang, -g.jumlah);
    insert into game.pd_antar(player_id, no, urutan, keping) values (v_pid, g.no, v_urut, v_keping);
    select name into v_nama from game.commodities where id = g.barang;
    perform game.log(v_pid, 'Perintah Darurat: ' || g.jumlah || ' ' || v_nama || ' diserahkan kepada gubernur.');
    if v_keping > 0 then
      perform game.keping_add(v_pid, v_keping, 'perintah', 'Perintah Darurat: tercepat ke-' || v_urut);
      -- sekali: tepat saat juara satu yang ketiga
      if v_urut = 1 and (select count(*) from game.pd_antar where player_id = v_pid and no > 0 and urutan = 1) = 3 then
        v_bonus := 1500;
        perform game.keping_add(v_pid, v_bonus, 'perintah', 'Perintah Darurat: tiga kali tercepat');
      end if;
    end if;
    v_hasil := jsonb_build_object('urutan', v_urut, 'keping', v_keping, 'bonus', v_bonus, 'jumlah', g.jumlah, 'nama', v_nama);
  elsif v_act <> 'status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return jsonb_build_object('hasil', v_hasil, 'perintah', game.pd_view(v_pid),
                            'keping', (select keping from game.players where player_id = v_pid));
end $$;
select game.expose('api_perintah');

revoke all on function game.pd_sesi(uuid) from public, anon, authenticated;
revoke all on function game.pd_view(uuid) from public, anon, authenticated;
revoke all on function game.pd_undi(int, timestamptz) from public, anon, authenticated;
