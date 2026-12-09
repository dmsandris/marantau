-- =====================================================================
-- Marantau 0146 - Coco Epan hanya meminjam MODAL ORGANIK
-- Emas yang masuk dari pemain lain (kirim gold, kemenangan taruhan duel, kelebihan harga Bursa)
-- dicatat sebagai "emas titipan" (game.cb_taint). Emas titipan TIDAK bisa dipinjamkan ke
-- coco epan, jadi tidak bisa digandakan 2x lewat akun alt.
--   dapat dipinjam = min(saldo bank, (gold + bank) - titipan)
-- Toleransi: total titipan <= CocoEpanTitipanToleransi (bawaan 1 jt) diabaikan, supaya hadiah kecil
-- antar teman tidak berdampak; di atas itu seluruh titipan dihitung.
-- Aturan permanen (tidak kedaluwarsa): menunggu N hari tidak membersihkan emas titipan.
-- Titipan dibatasi kekayaan sekarang (gold + bank): emas yang sudah habis dipakai tidak
-- memblokir selamanya.
-- Tidak menyentuh pinjaman yang sudah berjalan, dan tidak mengubah isi pengembalian 2x.
-- Config: CocoEpanBursaWajar (bawaan 1.3) = pengali harga dasar Bursa yang masih dianggap wajar.
-- Aman diulang (idempotent). Pola bungkus seperti 0071/0132.
-- =====================================================================

insert into game.config(key, value) values ('CocoEpanBursaWajar', '1.3'), ('CocoEpanTitipanToleransi', '1000000') on conflict (key) do nothing;

create table if not exists game.cb_taint (
  player_id uuid primary key references game.players(player_id) on update cascade on delete cascade,
  baseline  bigint not null default 0,   -- dari riwayat log (sekali, saat migrasi pertama)
  live      bigint not null default 0,   -- tercatat sejak 0146
  updated_at timestamptz not null default now()
);
revoke all on game.cb_taint from public, anon, authenticated;

create or replace function game.cb_taint_add(p_pid uuid, p_amt bigint) returns void
language plpgsql as $$
begin
  if p_pid is null or coalesce(p_amt, 0) <= 0 then return; end if;
  insert into game.cb_taint(player_id, live) values (p_pid, p_amt)
  on conflict (player_id) do update set live = game.cb_taint.live + excluded.live, updated_at = now();
end $$;

-- Titipan efektif: dibatasi kekayaan sekarang
create or replace function game.cb_taint_of(p_pid uuid) returns bigint
language sql stable as $$
  select case when t.raw <= game.cfg_num('CocoEpanTitipanToleransi', 1000000) then 0
              else least(t.raw, coalesce((select coalesce(gold, 0) + coalesce(bank_balance, 0) from game.players where player_id = p_pid), 0)) end::bigint
    from (select coalesce((select baseline + live from game.cb_taint where player_id = p_pid), 0) raw) t
$$;

-- Batas pinjaman organik pemain
create or replace function game.cb_loanable(p_pid uuid) returns bigint
language sql stable as $$
  select greatest(0, least(coalesce(bank_balance, 0),
                           coalesce(gold, 0) + coalesce(bank_balance, 0) - game.cb_taint_of(p_pid)))::bigint
    from game.players where player_id = p_pid
$$;

-- ---------------------------------------------------------------------
-- Isi awal dari riwayat log (sekali): kiriman gold & kemenangan taruhan duel
-- ---------------------------------------------------------------------
do $$ begin
  if coalesce(game.cfg_num('CocoEpanTaintBackfill', 0), 0) = 0 then
    insert into game.cb_taint(player_id, baseline)
    select player_id, sum(v)::bigint from (
      select player_id, substring(message from ' mengirimimu ([0-9]+) gold\.$')::bigint v
        from game.player_log where message ~ ' mengirimimu [0-9]+ gold\.$'
      union all
      select player_id, substring(message from 'Menang .* \(\+([0-9]+) gold\)\.$')::bigint
        from game.player_log where message ~ '^Menang .* \(\+[0-9]+ gold\)\.$'
      union all
      select player_id, substring(message from 'Taruhan duel dimenangkan \(\+([0-9]+) gold\)')::bigint
        from game.player_log where message ~ '^Taruhan duel dimenangkan \(\+[0-9]+ gold\)'
    ) x group by player_id
    on conflict (player_id) do update set baseline = excluded.baseline, updated_at = now();
    perform game.cfg_set('CocoEpanTaintBackfill', '1');
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Hook 1: kirim gold antar kapten (api_mpGift)
-- ---------------------------------------------------------------------
do $$ begin
  drop function if exists game.api_mpgift_cb(jsonb);
  alter function public.api_mpgift(jsonb) rename to api_mpgift_cb;
  alter function public.api_mpgift_cb(jsonb) set schema game;
end $$;
revoke all on function game.api_mpgift_cb(jsonb) from public, anon, authenticated;

create or replace function public.api_mpGift(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_target uuid; v_amt bigint; r jsonb;
begin
  r := game.api_mpgift_cb(a);   -- semua validasi & pemindahan gold ada di versi asli
  v_target := game.mp_unpub(game.arg(a, 0));
  v_amt := game.mp_clamp(a, 1, 0, 1000000);
  perform game.cb_taint_add(v_target, v_amt);
  return r;
end $$;
select game.expose('api_mpgift');

-- ---------------------------------------------------------------------
-- Hook 2: Bursa. Hanya kelebihan di atas harga wajar (CocoEpanBursaWajar x harga dasar) yang
-- dianggap titipan penjual; jual beli normal tidak tersentuh.
-- ---------------------------------------------------------------------
do $$ begin
  drop function if exists game.api_mpbuyorder_cb(jsonb);
  alter function public.api_mpbuyorder(jsonb) rename to api_mpbuyorder_cb;
  alter function public.api_mpbuyorder_cb(jsonb) set schema game;
end $$;
revoke all on function game.api_mpbuyorder_cb(jsonb) from public, anon, authenticated;

create or replace function public.api_mpBuyOrder(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare o game.mp_orders; r jsonb; v_base numeric; v_excess bigint;
begin
  select * into o from game.mp_orders where order_id = game.arg(a, 0);
  r := game.api_mpbuyorder_cb(a);
  if o.order_id is not null and coalesce((r ->> 'ok')::boolean, false) then
    select base into v_base from game.commodities where id = o.commodity_id;
    v_excess := (r ->> 'total')::bigint
                - round((r ->> 'qty')::numeric * coalesce(v_base, 0) * greatest(1, game.cfg_num('CocoEpanBursaWajar', 1.3)))::bigint;
    perform game.cb_taint_add(o.seller_id, v_excess);
  end if;
  return r;
end $$;
select game.expose('api_mpbuyorder');

-- ---------------------------------------------------------------------
-- Hook 3: taruhan duel. Pemenang menerima bersih sebesar taruhan dari lawan.
-- Trigger pada saat taruhan diselesaikan (stake_done berubah false -> true), jadi tahan
-- terhadap pembungkus mp_finish / lb_settle_stake di migrasi lain.
-- ---------------------------------------------------------------------
create or replace function game.cb_tg_duel() returns trigger
language plpgsql as $$
declare v_w text;
begin
  if new.stake > 0 and coalesce(new.stake_done, false) and not coalesce(old.stake_done, false) then
    v_w := coalesce(new.st ->> 'stakeWin', new.winner);
    if v_w = 'a' then perform game.cb_taint_add(new.a_id, new.stake);
    elsif v_w = 'b' then perform game.cb_taint_add(new.b_id, new.stake); end if;
  end if;
  return new;
end $$;

drop trigger if exists cb_tg_duel on game.mp_duels;
create trigger cb_tg_duel after update on game.mp_duels
  for each row execute function game.cb_tg_duel();

-- ---------------------------------------------------------------------
-- Pinjaman Coco Epan: state (bankOk) dan aksi 'loan' memakai modal organik
-- ---------------------------------------------------------------------
do $$ begin
  drop function if exists game.cb_state_cb(uuid);
  alter function game.cb_state(uuid) rename to cb_state_cb;
end $$;

create or replace function game.cb_state(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare s jsonb := game.cb_state_cb(p_pid);
begin
  if s is null then return null; end if;
  return s || jsonb_build_object('bankOk', game.cb_loanable(p_pid) >= game.cb_loan_min(),
                                 'loanOrganik', game.cb_loanable(p_pid));
end $$;

do $$ begin
  drop function if exists game.api_cocoepan_cb(jsonb);
  alter function public.api_cocoepan(jsonb) rename to api_cocoepan_cb;
  alter function public.api_cocoepan_cb(jsonb) set schema game;
end $$;
revoke all on function game.api_cocoepan_cb(jsonb) from public, anon, authenticated;

create or replace function public.api_cocoepan(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_amt bigint; v_ok bigint; v_bank bigint;
begin
  if coalesce(game.arg(a, 0), 'status') = 'loan' then
    v_amt := game.arg_int(a, 1);
    if v_amt is not null and v_amt >= game.cb_loan_min() then
      select coalesce(bank_balance, 0) into v_bank from game.players where player_id = v_pid for update;
      v_ok := game.cb_loanable(v_pid);
      -- hanya bila emas titipan yang menjadi penghalang; selebihnya (saldo kurang, batas atas, palka)
      -- tetap ditangani pesan asli
      if v_amt <= v_bank and v_amt > v_ok then
        if v_ok < game.cb_loan_min() then
          raise exception 'coco epan menggeleng. "Kembalilah saat bankmu lebih berat dari sakumu, Kapten."';
        end if;
        raise exception 'coco epan menggeleng. "Saya meminjam secukupnya, Kapten. Paling banyak % gold."',
          to_char(least(v_ok, game.cb_loan_max()), 'FM999G999G999G999');
      end if;
    end if;
  end if;
  return game.api_cocoepan_cb(a);
end $$;
select game.expose('api_cocoepan');
