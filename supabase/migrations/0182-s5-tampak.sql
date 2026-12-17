-- =====================================================================
-- 0182 · Kapten di dunia seberang boleh saling terlihat (gerbang S5Tampak)
--
--   Sejak 0105 presence di seberang disamarkan (c = '', sea = true), sehingga sesama kapten di satu pulau
--   tidak pernah muncul di "di sini", tidak berbagi obrolan pelabuhan, dan tampil "berlayar".
--   S5Tampak = '1' : presence berjalan normal untuk semua kapten.
--   S5Tampak = 'uji' : hanya untuk kapten di daftar FiturPenguji.
--   Bawaan '1' (terbuka); '0' = tersamar lagi seperti semula. Duel dan endpoint lain di seberang tetap tertutup. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S5Tampak', '1') on conflict (key) do nothing;

create or replace function game.s5_presence_tg() returns trigger
language plpgsql as $$
begin
  begin
    if game.s5_di_seberang(new.player_id)
       and not (case when lower(coalesce(game.cfg('S5Tampak'), '0')) = 'uji'
                    then game.fitur_on(new.player_id, 'S5Tampak')
                    else lower(coalesce(game.cfg('S5Tampak'), '0')) in ('1', 'true', 'on', 'ya') end) then
      new.c := ''; new.sea := true; new.dest := '';
    end if;
  exception when others then null;
  end;
  return new;
end $$;
