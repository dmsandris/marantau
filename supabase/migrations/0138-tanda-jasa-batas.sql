-- 0138 · Tanda Jasa: batas simpan dinaikkan.
-- Dulu 80 medali + 40 penghitung; sisanya dibuang diam-diam (kunci terpanjang lebih dulu),
-- sehingga medali hanya ada di localStorage tiap perangkat dan HP vs PC berbeda.
-- Game kini punya >120 medali dan >100 penghitung. Aman diulang.

create or replace function game.meta_clean(p jsonb) returns jsonb
language plpgsql immutable as $$
declare m jsonb := p; ou jsonb := '{}'::jsonb; oc jsonb := '{}'::jsonb; ov jsonb := '[]'::jsonb;
  r record; n int; s text;
begin
  if m is null or jsonb_typeof(m) <> 'object' then m := '{}'::jsonb; end if;
  if jsonb_typeof(m -> 'u') = 'object' then
    n := 0;
    for r in select key, value from jsonb_each(m -> 'u') loop
      n := n + 1; exit when n > 400;
      if r.key ~ '^[a-z0-9_]{1,24}$' then
        ou := ou || jsonb_build_object(r.key, greatest(0, floor(game.eco_js_num(r.value))));
      end if;
    end loop;
  end if;
  if jsonb_typeof(m -> 'c') = 'object' then
    n := 0;
    for r in select key, value from jsonb_each(m -> 'c') loop
      n := n + 1; exit when n > 400;
      if r.key ~ '^[a-z0-9_]{1,24}$' then
        oc := oc || jsonb_build_object(r.key, greatest(0, least(1000000000000, floor(game.eco_js_num(r.value)))));
      end if;
    end loop;
  end if;
  if jsonb_typeof(m -> 'v') = 'array' then
    for r in select value from jsonb_array_elements(m -> 'v') with ordinality as t(value, ord) where ord <= 200 order by ord loop
      s := left(game.eco_js_string(r.value), 40);
      if s <> '' and not (ov @> jsonb_build_array(s)) then ov := ov || jsonb_build_array(s); end if;
    end loop;
  end if;
  return jsonb_build_object('u', ou, 'c', oc, 'v', ov);
end $$;

create or replace function public.api_saveMeta(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me game.players := game.me(true); merged jsonb;
begin
  merged := game.meta_merge(v_me.meta, game.arg_json(a, 0));
  if game.eco_meta_json_len(merged) > 32000 then raise exception 'Data Tanda Jasa terlalu besar.'; end if;
  update game.players set meta = merged where player_id = v_me.player_id;
  return merged;
end $$;
select game.expose('api_savemeta');
