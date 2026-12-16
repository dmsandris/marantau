# Daftar tes flaky

Sumber: log GitHub Actions "Deploy database" (30 Sep - 8 Des 2026). Cari tag `[FLAKY-xx]` di berkas tes.

| ID | Tes | Gejala | Penyebab | Status |
|---|---|---|---|---|
| FLAKY-01 | 0019, 0028, 0074 dan tes pelayaran lain | "tiba di ...", "tujuan bukan zona" | Bajak laut acak; config `0` masih berpeluang 1% | Diperbaiki (harness) |
| FLAKY-02 | 0026_duel_lambung | "kapal berlayar" | Arah angin acak | Diperbaiki |
| FLAKY-03 | 0005_multiplayer | "Gold tidak cukup" | Modal bergantung hasil duel acak | Diperbaiki |
| FLAKY-04 | 0104-kasino-mutiara | "bayaran dipotong ke sisa kuota" | Bergantung menang acak | Diperbaiki |
| FLAKY-05 | 0113-s5-seberang | "Kau sudah di seberang" | Skenario "kalah" kadang menang | Diperbaiki |
| FLAKY-06 | 0022_barsati | "Tidak ada pertempuran" | Karam saat reload | Diperbaiki |
| FLAKY-07 | 0071-surat-pulang | "peta harta lebih sering" | Statistik 300 sampel | Diperbaiki (benih dikunci) |
| FLAKY-08 | 0090-sorotan-pulau | "event Skitraw macet" | Event dunia acak | Diperbaiki |
| FLAKY-10 | 0082-ragam-lawan | "Fatrabbit bisa terpilih" | Bergantung peluang cegat acak | Diperbaiki (peluang 60%) |
| FLAKY-09 | 0003_voyage | `ongoing` false saat menembak | **Belum diketahui** (tidak muncul di 1.200 tembakan ulang) | Dipantau; pesan diagnosa dipasang |
| FLAKY-11 | 0164-jd-quest | "Tidak ada pertempuran yang sedang menunggu" di skenario "kalah: sunk" (`sampai` dengan `reload`) | Serangan balasan perwira berkisar 0,7 sampai 1,3 kali, jadi kerugian dari `menangVs` sebelumnya kadang sudah menyentuh pagar harian (`jd_hilang_hari` = `jd_pagar`, `jd_cukup` = true): cegat tidak muncul dan `pending_encounter` kosong. Dibuktikan lewat instrumentasi (hilang 15 dari pagar 15). Mirip FLAKY-06 | Diperbaiki (pagar harian direset sebelum `tiba`, dan cegat diperiksa dengan assert) |

Sudah diperbaiki sebelum audit ini: 0014 (hari Rabu), 0018 (Kabar Pasar per jam), 0035 (barang Natal), 0077 (batas harian).

## Aturan menulis tes
1. Jangan bergantung pada acak: kunci nilainya (config, update langsung, atau `setseed`).
2. Jangan bergantung pada jam, hari, atau tanggal: set `WorldStartTimestamp` / gerbang event secara eksplisit.
3. Isi ulang gold, kondisi kapal, dan inventory tepat sebelum bagian yang diuji.
4. Skenario "kalah" harus pasti kalah, bukan "biasanya kalah".
5. Tes baru/diubah wajib lulus berulang: `node tools/test-ulang.js -n 3 test/<berkas>` di sesi; CI mengulang 10x.
6. Setiap `assert` punya pesan yang memuat nilai sebenarnya.
7. Dilarang: menghapus/melonggarkan assert, menambah retry, atau skip tes supaya hijau.
