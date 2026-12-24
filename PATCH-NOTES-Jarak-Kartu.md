# PATCH-NOTES · Jarak kartu (PR 2a)

Sumber: `claude/AUDIT-Kartu-Percakapan.md` no. 9, 10, 11 (bagian jarak).

- Kartu Pesanan Harian, Pacu Dagang, restorasi, dan kartu quest kini berjarak minimal 12 px dari tetangganya.
- Hanya gaya (`web/src/Index.html`). Tanpa migrasi, config, atau perubahan logika quest.
- Belum termasuk: satu NPC satu kartu, urutan panel, penutup sekali tayang (ditunda sampai Murka JD selesai).
- Tes: `test/0229-jarak-kartu.test.js` (3/3). Diukur di server uji, 12 kota, 360 px dan PC: 35 sisi menempel menjadi 0 (angka sebelum diukur di 360 px).
