# Patch Notes - Asgard: menu Character dan Items (0244)

- **Character** bisa dibuka di Asgard. Sebelumnya terkunci karena daftar izin klien menulis `profile`, sedangkan tombol menunya `character`.
- **Items** bisa dibuka: pasang dan copot artefak. Tombol **Jual** dan **Toko Peta** disembunyikan di Asgard.
- Server: `api_getArchetypes` (hanya baca) masuk daftar izin seberang.
- Tidak ada gerbang config (perbaikan menu). Pasar, bank, gudang, dan judi tetap tertutup.

## Tes
`test/0244-as-menu-profil.test.js`, `test/0099_idempotent.test.js`.
