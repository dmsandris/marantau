-- =====================================================================
-- 0282 · Hemat gambar (HP panas): setelan klien + saklar GM
--
--   HematGambar = 'uji' (bawaan) : hanya GM dan kapten di daftar FiturPenguji.
--   HematGambar = '1'            : semua pemain.   HematGambar = '0' : mati.
--   Hanya mengatur seberapa sering klien menggambar; tidak menyentuh data permainan. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('HematGambar', 'uji') on conflict (key) do nothing;

-- [] = baca setelan kapten ini; ['atur', 'uji'|'1'|'0'] = GM mengganti setelan.
create or replace function public.api_klienSetelan(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me uuid := game.uid(); v_gm boolean; v_mode text; v_nilai text;
begin
  v_gm := game.is_gm(v_me);
  if game.arg(a, 0) = 'atur' then
    v_nilai := game.arg(a, 1);
    if not v_gm or v_nilai is null or v_nilai not in ('uji', '1', '0') then raise exception 'Aksi tidak dikenal.'; end if;
    perform game.cfg_set('HematGambar', v_nilai);
  end if;
  v_mode := lower(coalesce(game.cfg('HematGambar'), '0'));
  return jsonb_build_object('hemat', v_mode = '1' or (v_mode = 'uji' and (v_gm or game.penguji_saja(v_me))))
    || case when v_gm then jsonb_build_object('mode', v_mode) else '{}'::jsonb end;
end $$;
select game.expose('api_kliensetelan');

-- Boleh juga dipanggil kapten yang sedang di dunia seberang (pagarnya daftar izin).
do $$ begin
  if to_regprocedure('game.s5_rpc_izin_hg(text)') is null then
    alter function game.s5_rpc_izin(text) rename to s5_rpc_izin_hg;
  end if;
end $$;
revoke all on function game.s5_rpc_izin_hg(text) from public, anon, authenticated;
create or replace function game.s5_rpc_izin(p_fn text) returns boolean
language sql immutable as $$ select game.s5_rpc_izin_hg(p_fn) or lower(coalesce(p_fn, '')) = 'api_kliensetelan' $$;
