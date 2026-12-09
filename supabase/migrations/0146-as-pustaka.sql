-- =====================================================================
-- 0146 · Asgard Hidup — Pustaka Asgard: 33 buku "Demi GOD" (tier DG) di 6 pulau.
-- Rancangan: claude/KONSEP-Asgard-Hidup-6-Pulau.md bagian 2 (daftar buku: spreadsheet "Pustaka Asgard - Daftar Buku").
--   * Hanya untuk kapten yang sudah menamatkan Saga 5 (s5_tamat) dan berada di Asgard.
--   * Efek buku = stat saja (sama seperti buku Mare). Tanpa efek khusus. Eksklusif Asgard, tidak didapat dari quest.
--   * Di Asgard hanya buku tier DG yang dijual; buku Mare ('any') tidak ikut dijual di sana.
--   * Hermeezz (GOD) ditunda; tidak ada di migrasi ini.
-- Gerbang: AsPustakaOpen (+ FiturPenguji).
-- Pembungkus (akhiran _as): book_buy_block, api_getLibrary, api_buyBook, s5_rpc_izin, s5_view. Aman diulang.
-- =====================================================================

insert into game.config(key, value) values ('AsPustakaOpen', '0') on conflict (key) do nothing;

insert into game.book_catalog(book_id, name, tier, stat_effects, special_effect, price, source, sort) values
  -- Himinbujang · Menara Gerbang · Bragitha
  ('bk_as_h1', 'The Horn That Hears the Grass',          'DG', '{"Navigation":20}',                    '', 450000,  's5_p1', 801),
  ('bk_as_h2', 'Seven Colors of Iris’s Bridge',          'DG', '{"Navigation":15,"Sailing":10}',       '', 600000,  's5_p1', 802),
  ('bk_as_h3', 'Chronicles of the Thousand-Night Vigil', 'DG', '{"Knowledge":20,"Luck":5}',            '', 500000,  's5_p1', 803),
  ('bk_as_h4', 'Hymns of the Gatekeeper of Hades',       'DG', '{"Negotiation":15,"Knowledge":10}',    '', 650000,  's5_p1', 804),
  ('bk_as_h5', 'Celestial Chart of the Rainbow Path',    'DG', '{"Navigation":25,"Knowledge":5}',      '', 900000,  's5_p1', 805),
  ('bk_as_h6', 'Scrolls of the Anemoi and Iris',         'DG', '{"Sailing":20,"Navigation":10}',       '', 1000000, 's5_p1', 806),
  -- Jotunjumbo · Lumbung Hikayat · Tante Gerdana
  ('bk_as_j1', 'The Scales of Mount Othrys',             'DG', '{"Trading":20}',                       '', 500000,  's5_p2', 811),
  ('bk_as_j2', 'Bargaining on the Shoulders of Atlas',   'DG', '{"Negotiation":20}',                   '', 500000,  's5_p2', 812),
  ('bk_as_j3', 'The Reckoning of the Hecatoncheires',    'DG', '{"Trading":15,"Knowledge":10}',        '', 650000,  's5_p2', 813),
  ('bk_as_j4', 'The Tome of Sisyphus’s Burden',          'DG', '{"Trading":15,"Sailing":10}',          '', 700000,  's5_p2', 814),
  ('bk_as_j5', 'The Stone Never Deceived by Mortals',    'DG', '{"Negotiation":20,"Trading":10}',      '', 1000000, 's5_p2', 815),
  ('bk_as_j6', 'The Granary of Seven Boreal Winters',    'DG', '{"Trading":25,"Luck":5}',              '', 1100000, 's5_p2', 816),
  -- Kabutheim · Rak Tali · Mbak Snotrani
  ('bk_as_k1', 'Knots of the Moirai’s Harbor',           'DG', '{"Sailing":20}',                       '', 450000,  's5_p3', 821),
  ('bk_as_k2', 'Forty Names on the Thread of Fate',      'DG', '{"Luck":15,"Knowledge":5}',            '', 500000,  's5_p3', 822),
  ('bk_as_k3', 'The Mist That Guides the Odyssey Home',  'DG', '{"Navigation":15,"Sailing":10}',       '', 700000,  's5_p3', 823),
  ('bk_as_k4', 'Prayers of the Aegean Mariners',         'DG', '{"Luck":20,"Negotiation":5}',          '', 750000,  's5_p3', 824),
  ('bk_as_k5', 'The Sails Burned at Troy',               'DG', '{"Sailing":25,"Combat":5}',            '', 1000000, 's5_p3', 825),
  -- Folkbarakk · Arsip Barak · Eirawati
  ('bk_as_f1', 'Discipline of the Winged Nike',          'DG', '{"Combat":20}',                        '', 550000,  's5_p4', 831),
  ('bk_as_f2', 'Codex of the Keres’ Wounds',             'DG', '{"Combat":10,"Knowledge":15}',         '', 600000,  's5_p4', 832),
  ('bk_as_f3', 'The Spear of Eos',                       'DG', '{"Combat":15,"Luck":10}',              '', 700000,  's5_p4', 833),
  ('bk_as_f4', 'Phalanx of the Southern Line',           'DG', '{"Combat":15,"Navigation":10}',        '', 700000,  's5_p4', 834),
  ('bk_as_f5', 'Oath of the Aegis',                      'DG', '{"Combat":20,"Sailing":10}',           '', 1000000, 's5_p4', 835),
  ('bk_as_f6', 'A Thousand Falls from Olympus',          'DG', '{"Combat":25,"Luck":5}',               '', 1200000, 's5_p4', 836),
  -- Valhalalo · Perpustakaan Raja · Nyai Sagawati
  ('bk_as_v1', 'Oracles of the Sovereign King',          'DG', '{"Negotiation":25,"Knowledge":10}',    '', 1300000, 's5_p5', 841),
  ('bk_as_v2', 'Codex of Apollo’s Two Crows',            'DG', '{"Navigation":20,"Knowledge":15}',     '', 1300000, 's5_p5', 842),
  ('bk_as_v3', 'One Eye Given for Wisdom',               'DG', '{"Knowledge":30,"Luck":5}',            '', 1500000, 's5_p5', 843),
  ('bk_as_v4', 'Feast of the Golden Hall of Olympus',    'DG', '{"Trading":20,"Negotiation":15}',      '', 1500000, 's5_p5', 844),
  ('bk_as_v5', 'Decrees of the King of Olympus',         'DG', '{"Combat":20,"Navigation":15}',        '', 1800000, 's5_p5', 845),
  -- Glamorheim · Menara Rune · Vorindah
  ('bk_as_g1', 'The Twenty-Four Orphic Glyphs',          'DG', '{"Knowledge":20,"Luck":10}',           '', 900000,  's5_p6', 851),
  ('bk_as_g2', 'Epistles of Chiron to His Disciple',     'DG', '{"Luck":15,"Knowledge":10}',           '', 750000,  's5_p6', 852),
  ('bk_as_g3', 'Sigil of Zephyrus’s Tailwind',           'DG', '{"Sailing":15,"Navigation":10}',       '', 750000,  's5_p6', 853),
  ('bk_as_g4', 'Elixirs of Circe’s Tower',               'DG', '{"Luck":20,"Combat":5}',               '', 800000,  's5_p6', 854),
  ('bk_as_g5', 'The Unspoken Delphic Incantation',       'DG', '{"Knowledge":25,"Negotiation":10}',    '', 1400000, 's5_p6', 855)
on conflict (book_id) do update set name = excluded.name, tier = excluded.tier, stat_effects = excluded.stat_effects,
  special_effect = excluded.special_effect, price = excluded.price, source = excluded.source, sort = excluded.sort;

-- ---------------------------------------------------------------------
-- Gerbang beli: tier DG hanya untuk kapten yang tamat Saga 5 dan bila fitur dibuka
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.book_buy_block_as(uuid, text);
  alter function game.book_buy_block(uuid, text) rename to book_buy_block_as;
end $$;
revoke all on function game.book_buy_block_as(uuid, text) from public, anon, authenticated;

create or replace function game.book_buy_block(p_pid uuid, p_book text) returns text
language plpgsql stable as $$
declare v_tier text;
begin
  select tier into v_tier from game.book_catalog where book_id = p_book;
  if v_tier = 'DG' then
    if not game.fitur_on(p_pid, 'AsPustakaOpen') then return 'Pustaka ini belum dibuka, Kapten.'; end if;
    if not game.s5_tamat(p_pid) then return 'Pustaka ini hanya melayani kapten yang sudah menamatkan Saga Kelima.'; end if;
    return null;
  end if;
  return game.book_buy_block_as(p_pid, p_book);
end $$;

-- ---------------------------------------------------------------------
-- Endpoint Library: di Asgard hanya buku DG, hanya untuk yang tamat
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.api_getlibrary_as(jsonb);
  alter function public.api_getlibrary(jsonb) rename to api_getlibrary_as;
  alter function public.api_getlibrary_as(jsonb) set schema game;
  drop function if exists game.api_buybook_as(jsonb);
  alter function public.api_buybook(jsonb) rename to api_buybook_as;
  alter function public.api_buybook_as(jsonb) set schema game;
end $$;
revoke all on function game.api_getlibrary_as(jsonb), game.api_buybook_as(jsonb) from public, anon, authenticated;

create or replace function public.api_getLibrary(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); r jsonb;
begin
  r := game.api_getlibrary_as(a);
  if v_pid is not null and game.s5_di_seberang(v_pid) then
    if not game.s5_tamat(v_pid) or not game.fitur_on(v_pid, 'AsPustakaOpen') then
      raise exception 'Tak ada yang melayani itu di seberang titian, Kapten.';
    end if;
    r := r || jsonb_build_object('available', coalesce((
      select jsonb_agg(x) from jsonb_array_elements(r -> 'available') x where x ->> 'Tier' = 'DG'), '[]'::jsonb));
  end if;
  return r;
end $$;
select game.expose('api_getlibrary');

create or replace function public.api_buyBook(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_tier text;
begin
  if v_pid is not null and game.s5_di_seberang(v_pid) then
    select tier into v_tier from game.book_catalog where book_id = game.arg(a, 0);
    if v_tier is distinct from 'DG' then raise exception 'Tak ada yang melayani itu di seberang titian, Kapten.'; end if;
  end if;
  return game.api_buybook_as(a);
end $$;
select game.expose('api_buybook');

-- Pagar dunia seberang: izinkan dua endpoint Library (isinya dijaga di atas)
do $$
begin
  drop function if exists game.s5_rpc_izin_as(text);
  alter function game.s5_rpc_izin(text) rename to s5_rpc_izin_as;
end $$;
revoke all on function game.s5_rpc_izin_as(text) from public, anon, authenticated;

create or replace function game.s5_rpc_izin(p_fn text) returns boolean
language sql immutable as $$
  select game.s5_rpc_izin_as(p_fn) or lower(coalesce(p_fn, '')) = any (array['api_getlibrary', 'api_buybook', 'api_asgard'])
$$;

-- ---------------------------------------------------------------------
-- Kabar untuk klien: state.s5.as = { pustaka, dwarf, dotty }
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.s5_view_as(uuid);
  alter function game.s5_view(uuid) rename to s5_view_as;
end $$;
revoke all on function game.s5_view_as(uuid) from public, anon, authenticated;

create or replace function game.s5_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s5_view_as(p_pid);
begin
  if v is null then return null; end if;
  begin
    if game.s5_tamat(p_pid) then
      v := v || jsonb_build_object('as', jsonb_build_object(
        'pustaka', game.fitur_on(p_pid, 'AsPustakaOpen'),
        'dwarf', coalesce(game.fitur_on(p_pid, 'AsDwarfOpen'), false),
        'dotty', case when to_regprocedure('game.as_dotty_kota()') is not null then game.as_dotty_kota() end,
        -- Lapis Rune & Asah Tombak (0147): hanya penanda aktif + sisa menit sampai akhir hari game (untuk hitung mundur di HUD)
        'buff', case when to_regprocedure('game.as_buff_aktif(uuid,text)') is not null then jsonb_build_object(
          'lapis', game.as_buff_aktif(p_pid, 'lapis'), 'asah', game.as_buff_aktif(p_pid, 'asah'), 'menit', game.minutes_to_next_day()) end));
    end if;
  exception when others then null;
  end;
  return v;
end $$;
