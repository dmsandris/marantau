# Patch notes · Sinematik tahun baru "First Dawn of 2027"

- **Kapan:** muncul sendiri 1 Jan 2027 pukul 00.01 WIB bagi yang online; yang baru masuk kapan pun hari itu melihatnya sesudah layar judul. Sekali per kapten, sama di HP dan PC. Lewat 1 Januari mati sendiri.
- **Tidak menyela:** menunggu bila pemain sedang bertempur, main mini game, membaca kartu cerita, di kasino, atau hampir merapat. Panel biasa (Pasar, Bank, dll.) ditutup hanya bila pemain diam 20 detik.
- **Isi:** doa berbahasa Inggris, pawai 10 kapten terkaya (gold + bank - utang) menuju matahari terbit yang menjadi angka nol pada 2027. Peringkat 10 lebih dulu, peringkat 1 menutup. Jumlah gold tidak dikirim atau ditampilkan.
- **Pawai** dibekukan sekali sesudah 00.00. GM, akun suspend/banned, dan nama di `RekapSembunyi` tidak ikut.
- **Tanda Jasa** "First Dawn of 2027" dicatat server saat sinematik mulai, jadi menekan Skip atau terputus tetap dapat. Tersembunyi di daftar sampai didapat.
- **GM:** Panel GM > Event dan laga > Sinematik Tahun Baru 2027 > Putar pratinjau (tidak mencatat apa pun).

Server: `0253-fajar-2027.sql` (config `Fajar27On`, `Fajar27Kunci`, `Fajar27Mulai`, `Fajar27Akhir`; tabel `fajar27_pawai`, `fajar27_tonton`; `api_fajar27`). Klien: `CinemaFajar.html`, `FajarPertama.html`.
Mematikan darurat: `Fajar27On` = 0.

Tes: `0253-fajar-2027`, `0253-fajar-2027-klien` (3/3), `0099`, dan tes yang menyentuh izin Asgard serta Panel GM. Alur lengkap diuji di Chrome tanpa kartu grafis (360x640, 844x390, 1366x768) dengan server tiruan. Belum diuji di HP sungguhan.
