/* Saga 8 · Bab I, Angin Mati (Quest 1-10). Naskah saja; gambarnya di 10-cine.js, permainannya di paket dasar. */
S8.tambah({ quest: {
  1: { judul: 'Laut yang Berhenti', kota: 'sunda_empire', jam: 0.24, next: 'Di dermaga ada buku yang mencatat siapa saja yang berangkat.', alur: [
    ['kata', null, ['<i>Pagi yang biasa. Muatan sudah naik, tali sudah lepas. Kau menarik layar seperti setiap pagi.</i>']],
    ['main', 'angkat', {}],
    ['cine', { kind: 's8_henti', intro: 11500, slides: ['Di buritannya ada tulisan yang kau cat sendiri, dulu, dengan tangan gemetar: <i>The Wandering Gull</i>. Kapal pertamamu.'] }],
    ['kata', 'mudi', ['<i>Juru Mudi melepas topinya.</i>', '"Kapten. Itu kapal Kapten yang dulu. Yang sudah tidak ada."', '"Dan layarnya penuh. Dari mana ia dapat angin?"'], ['Kejar dia', 'Siapa yang memegang kemudinya?']]
  ] },
  2: { judul: 'Sudah Berangkat Tadi Pagi', kota: 'sunda_empire', jam: 0.3, next: 'Syahbandar pasti melihat siapa yang menandatanganinya.', alur: [
    ['cari', { di: 'tasks', samar: 'Setiap yang berangkat dari Sunda menulis namanya di satu buku. Buku itu disimpan di tempat orang meminta izin.', jelas: 'Coba Balai Adat.', salah: { bank: '"Buku di sini isinya utang, Kapten. Yang berangkat malah kami kejar."', tavern: 'Bobby menunjuk ke bukit. "Yang di sini cuma buku bon."' } }],
    ['kata', 'ijah', ['"Lho, Kapten? Kan tadi pagi sudah lapor berangkat."', '<i>Mak Ijah membalik buku dermaga dan menunjuk. Ada dua tanda tangan. Namanya sama.</i>'], ['Itu bukan aku', 'Coba kulihat']],
    ['main', 'amati', function () { var j = S8.jejak(), h = new Date(), B = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'], kini = h.getDate() + ' ' + B[h.getMonth()] + ' ' + h.getFullYear(), n = S8.alat.esc(S8.alat.namaKapten()); return {
      judul: 'Dua Tanda Tangan', cara: 'Kiri tulisanmu. Kanan tulisan orang yang berangkat tadi pagi. <b>Ketuk tiga hal yang janggal</b> di lembar kanan.', kepala: 'Buku dermaga Sunda', kolom: ['Kau', 'Yang tadi pagi'],
      baris: [
        { label: 'Nama', isi: [n, n], tulis: 1, biasa: 'Namanya sama. Lengkungnya juga. Itu justru yang bikin merinding.' },
        { label: 'Tinta', isi: ['kering, kusam', 'masih basah'], tinta: ['#6a5a48', '#12224a'], janggal: 'Tintanya masih basah. Ia menandatanganinya pagi ini, bukan dulu.' },
        { label: 'Kapal', isi: ['punyamu', 'The Wandering Gull'], biasa: 'Kapal itu memang lewat tadi. Kau lihat sendiri.' },
        { label: 'Palka', isi: ['besar', '30'], janggal: 'Palka tiga puluh. Tidak ada lagi orang yang berlayar dengan palka sekecil itu.' },
        { label: 'Tanggal', isi: [kini, j.tgl], janggal: 'Tanggalnya salah. Itu tanggal kau berlayar untuk <b>pertama kali</b>.' },
        { label: 'Tujuan', isi: ['-', 'belum tahu'], biasa: '"Belum tahu." Yah. Banyak orang begitu.' } ],
      salah: ['Yang itu wajar.', 'Bukan itu. Lihat lagi pelan-pelan.'], bantu: 'Perhatikan tintanya, palkanya, lalu tanggalnya.', temu: 'Tiga yang janggal', usai: 'Ada orang yang berangkat tadi pagi memakai namamu, di kapal lamamu, pada tanggal <b>' + j.tgl + '</b>.' }; }]
  ] },
  3: { judul: 'Syahbandar Tertidur Sambil Berdiri', kota: 'sunda_empire', jam: 0.36, next: 'Kapal besar butuh angin besar. Yang kecil cukup butuh alasan.', alur: [
    ['kata', 'syahbandar', ['<i>Syahbandar tertidur sambil berdiri, teropong masih di tangan. Kau berdeham dua kali.</i>', '"Hah! Selamat... selamat apa, ya. Maaf, Tuan Kapten. Sudah lama tidak ada yang berangkat. Saya sampai lupa caranya menyambut."'], ['Kenapa tidak ada yang berangkat?', 'Tuan kurang tidur?']],
    ['keliling', { tanya: 'Syahbandar menguap. "Tanya mereka saja, Tuan Kapten. Kenapa mereka tidak berlayar."', orang: {
      tasks: ['ijah', '"Cucuku di Bjorneo sudah bisa jalan. Katanya. Aku mau ke sana, kok. <b>Nanti</b>, kalau lututku enak."'],
      market: ['bayu', '"Dagang ke luar pulau? Sudah kurencanakan tiga tahun. Petanya bagus. <b>Nanti</b>, habis musim ini."'],
      cargo: ['onah', '"Aku mau belajar baca dulu, biar tidak salah naik kapal. <b>Nanti</b>. Sekarang banyak karung."'],
      bank: ['rizal', '"Berlayar itu berisiko. Diam juga berisiko, tapi risikonya tidak kelihatan. <b>Nanti</b> saya hitung lagi."'],
      library: ['dayang', '"Aku mau menulis buku sendiri. Judulnya sudah ada. Isinya <b>nanti</b>."'],
      tavern: ['bobby', '"Resep kopiku tinggal dicoba sekali lagi, Kapten. Dari tahun kemarin. <b>Nanti</b> pasti enak."'],
      ship: ['udin', '"Aku ini tukang kapal. Kapalku sendiri belum ada. Kayunya sudah kubeli. <b>Nanti</b> kumulai."'] } }],
    ['kata', 'syahbandar', ['"Tujuh orang, tujuh alasan, satu kata." <i>Ia membuka sampul buku dermaga. Di baliknya ada tulisan yang sudah ada sebelum ia bekerja di sini.</i>', '<i>Ia ikut di setiap pelayaranmu sejak hari pertama. Tak pernah bayar, tak pernah tercatat di manifes. Kau mengira ia penumpang. Ternyata dialah kirimannya.</i>', '"Belum pernah ada yang bisa jawab, Tuan Kapten. Saya juga tidak. Simpan saja. Barangkali ketemu di jalan."'], ['Juru Mudi?', 'Kusimpan dulu']]
  ] },
  4: { judul: 'Lima Ribu', kota: 'sunda_empire', jam: 0.44, next: 'Modalnya ada. Kapalnya harus yang tidak minta angin.', alur: [
    ['kata', 'syahbandar', ['"Kapal Tuan Kapten terlalu besar. Tanpa angin ia cuma rumah yang basah." <i>Ia merogoh laci dan mengeluarkan satu kantong.</i>', '"Lima ribu gold. Sama seperti waktu Tuan Kapten pertama datang. Jangan tanya uang siapa."'], ['Seperti hari pertama', 'Kukembalikan nanti']],
    ['pundi', 5000],
    ['jawab', { tokoh: 'bayu', tanya: '"Semua orang kegerahan. Barang yang laku cuma satu, tapi aku gengsi menyebutnya: <b>namanya justru disebut waktu ia tidak ada.</b>"', hampir: '"Itu selalu ada, Kapten. Makanya tak pernah disebut."', salah: ['"Bukan. Yang itu kalau tidak ada, orang diam saja."', '"Bukan. Coba ingat kata orang tua."', '"Panasnya bikin susah mikir, ya?"'], bantu: 'Ada peribahasanya. Kalau yang ini tidak ada, akar pun jadi.', benar: '"Nah. Dianyam jadi kipas. Hari ini harganya lebih mahal dari sutra."' }],
    ['main', 'pasar', { judul: 'Pasar Tanpa Angin', cara: 'Dengarkan dulu apa yang dikeluhkan orang, <b>baru belanja</b>. Yang tidak laku dilepas murah sore harinya. Tiga hari, untung paling sedikit 1.900.', palka: 30, target: 1900, barang: { kipas: { nama: 'Kipas rotan', modal: 40, jual: 95 }, kelapa: { nama: 'Es kelapa', modal: 20, jual: 35 }, domino: { nama: 'Kartu domino', modal: 30, jual: 70 }, layar: { nama: 'Kain layar', modal: 60, jual: 160 } },
      hari: [
        { dengar: ['"Dua puluh kuli di gudang basah kuyup keringatan. Tidak ada yang punya apa-apa untuk mengibas."', '"Haus sih haus, tapi sepuluh orang saja yang pegang uang."'], bantu: 'Kipas 20, es kelapa 10.', minta: { kipas: 20, kelapa: 10 }, bagus: 900, ramai: 'Gudang berbunyi seperti sarang lebah: dua puluh kipas sekaligus.', sepi: 'Gudang masih basah kuyup. Besok dengarkan lebih lama.' },
        { dengar: ['"Kipas? Sudah punya. Lima orang saja yang kipasnya dipakai istri."', '"Yang parah itu bosannya. Lima belas nelayan duduk dari pagi, tangannya gatal."', '"Es kelapa sepuluh, seperti kemarin."'], bantu: 'Kipas 5, domino 15, es kelapa 10.', minta: { kipas: 5, domino: 15, kelapa: 10 }, bagus: 700, ramai: 'Seluruh dermaga berbunyi <i>tak, tak, tak</i>. Ada yang sudah kalah tiga ronde dan menyalahkan angin.', sepi: 'Nelayan masih bengong memandangi laut yang juga bengong.' },
        { dengar: ['"Bayi-bayi tidak bisa tidur. Sepuluh ibu mencari pengibas."', '"Lima orang kartunya hilang satu, sejak ada yang kalah."', '"Siang ini paling panas. Es kelapa lima belas, cepat!"'], bantu: 'Kipas 10, domino 5, es kelapa 15.', minta: { kipas: 10, domino: 5, kelapa: 15 }, bagus: 650, ramai: 'Sepuluh bayi tidur. Seluruh Sunda ikut pelan-pelan.', sepi: 'Ada bayi menangis. Ibunya melihat ke arah lapakmu.' } ],
      usai: 'Kain layar tidak laku selembar pun. Semua orang melihatnya sebentar, lalu bertanya harga kipas.', rugi: 'Mas Bayu menepuk bahumu. "Jangan beli yang kau suka. Beli yang mereka keluhkan."', kalah: '"Besok buka lagi, Kapten. Pasar tidak pernah dendam."' }]
  ] },
  5: { judul: 'Kalau Tak Ada Angin, Ada Lengan', kota: 'sunda_empire', jam: 0.3, next: 'Ada orang tua yang selalu duduk di tanah paling subur. Kopinya pahit.', alur: [
    ['kata', 'udin', ['"Jukung sewaan. Dua dayung, satu bocor kecil. Bocornya gratis."', '"Yang punya nama Kapten tadi mengayuh ke timur. Sambil bersiul. Aku sampai ikut semangat, padahal aku cuma berdiri."'], ['Kusewa', 'Bocornya di sebelah mana?']],
    ['main', 'kayuh', { menang: 'Merapat juga. Itiknya sudah duluan.', kalah: 'Jukungnya berputar di tempat. Itik itu menoleh sekali, lalu pergi.' }],
    ['kota', { kota: 'joungjava', jam: 0.42 }],
    ['kata', null, ['<i>Joungjava. Di pasir ada bekas satu perahu kecil ditarik sendirian, dan jejak kaki yang melompat-lompat seperti anak yang baru pertama kali tiba di mana pun.</i>']]
  ] },
  6: { judul: 'Yang Minum Kopi Duluan', kota: 'joungjava', jam: 0.48, next: 'Di teluk ada kapal-kapal yang warnanya seperti hari Senin.', alur: [
    ['cari', { di: 'tavern', samar: 'Carilah lelaki tua yang minum kopi paling pahit. Kau pernah mencarinya sekali, dulu sekali.', jelas: 'Coba warung di pantai.', salah: { bank: 'Penjaga Javasche Bank menggeleng. "Pak Karto? Ia menabungnya ampas."' } }],
    ['kata', 'karto', ['<i>Pak Tua Karto tidak menoleh. Di depannya ada dua cangkir. Satu masih berasap.</i>', '"Kau lagi? Kopimu yang tadi belum kau bayar."', '"Mau tahu ke mana kau pergi? Jawab dulu. Di Jawa orang tidak menunjuk pakai telunjuk. Pakai cangkriman."'], ['Yang tadi bukan aku', 'Silakan, Mbah']],
    ['main', 'tebak', { sebut: 'Cangkriman', salah: ['"Hus. Ngawur."', '"Kopinya kurang pahit itu, makanya belum nyambung."', '"Yang tadi pagi menjawabnya sambil tertawa. Salah juga, tapi tertawa."'], soal: [
      { tokoh: 'karto', tanya: '"<b>Kabaketan.</b> Itu kependekan. Apa panjangnya?"', pilih: ['Nangka tiba ing suketan: nangka jatuh di rumput', 'Kabar baik dari ketan', 'Kakak berangkat ke hutan', 'Kabut tebal di selatan'], bagus: '"Nang<b>ka</b> ti<b>ba</b> ing su<b>ketan</b>. Ambil buntutnya saja. Nah, sekarang kau tahu caranya."' },
      { tokoh: 'karto', tanya: '"<b>Burnaskopen.</b>"', pilih: ['Bubur panas kokopen: bubur panas, diseruput', 'Burung nasar kopi pendek', 'Kubur emas di kota lama', 'Buru-buru naik, kompasnya ketinggalan'], bagus: '"Bu<b>bur</b> pa<b>nas</b> ko<b>kopen</b>. Jangan diseruput kalau panas. Yang tadi pagi lidahnya melepuh, tapi ia bilang enak."' },
      { tokoh: 'karto', tanya: '"<b>Tuwan Sinyo.</b> Bukan orang Belanda."', pilih: ['Untu dawa, gusi menyonyo: gigi panjang, gusinya maju', 'Tuan muda dari seberang', 'Batu licin di tepi nyiur', 'Hantu rawan di simpang nyonya'], bagus: '"Un<b>tu</b> da<b>wa</b>, gu<b>si</b> me<b>nyonyo</b>. Itu mantan atasanku."' },
      { tokoh: 'karto', tanya: '"Yang terakhir kubikin sendiri, untukmu. Ke mana orang itu pergi? <b>Lukjo Gigi.</b>"', pilih: ['Teluk Joungjava, pagi-pagi', 'Pelukis Joungjava yang gigih', 'Luka Jojo di gigi', 'Peluk jodoh, lalu pergi'], bagus: '"Te<b>luk</b> <b>Jo</b>ungjava, pa<b>gi</b>-pa<b>gi</b>. Sana. Dan kopimu dua cangkir, kucatat."', salah: { 1: '"Pelukis tidak pernah bangun pagi."', 2: '"Jojo siapa?"', 3: '"Itu aku, tahun tujuh puluhan."' } } ] }]
  ] },
  7: { judul: 'Demi Keselamatan Anda', kota: 'joungjava', jam: 0.3, next: 'Di Warung Pantai ada yang menunggumu. Enam orang. Semuanya membawa catatan.', alur: [
    ['cine', { kind: 's8_tambat', intro: 3600, slides: ['"Selamat pagi. Mohon perahunya diikat, ya. <b>Demi keselamatan Anda.</b>"'] }],
    ['kata', 'penambat', ['"Kami Armada Penambat. Laut sedang tidak pasti. Jadi kami bantu Anda untuk tidak ke mana-mana."', '"Talinya lembut. Gratis. Simpulnya dijamin seumur hidup."'], ['Lepaskan perahu mereka', 'Terima kasih, tidak']],
    ['main', 'tali', { menang: '"Baik. Nanti kami coba lagi, ya."', kalah: '"Nah. Lebih tenang, kan?" Sekali lagi, Kapten, sebelum simpulnya kering.' }]
  ] },
  8: { judul: 'Kasbon', kota: 'joungjava', jam: 0.5, next: 'Seorang bankir di kota ini punya layar yang sudah lama tidak dipakai.', alur: [
    ['kata', 'sems', ['"Ini dia orangnya! Eh. Kok tadi pagi lebih muda?"', '"Ya sudah. Enam orang menagih. Kopi buat nelayan, sandal anak orang, obat. Semuanya bilang: <i>catat atas namaku, nanti aku bayar</i>. Nah. Ini nanti."'], ['Siapa yang berutang semanis ini?', 'Keluarkan catatannya']],
    ['main', 'bagi', { judul: 'Siapa Dulu?', cara: 'Uang di tangan <b>1.100</b>, utangnya lebih banyak. Baca ucapan tiap orang: siapa yang harus lunas hari ini, siapa cukup dicicil, siapa malah tersinggung kalau dibayar.', uang: 1100, orang: [
      { nama: 'Bang Sems, warung', utang: 420, perlu: 2, kata: '"Kopi buat empat puluh nelayan. Besok pagi aku kulakan biji. Kalau laci ini kosong, warung tutup, mereka minum air laut."', kecewa: '"Separuh? Aku juga cuma bisa buka separuh pintu, dong."' },
      { nama: 'Mbok Sri, pasar', utang: 90, perlu: 0, kata: '"Sandal buat anak yang kakinya lecet. Sudah, itu kuanggap aku yang kasih. Kau bayar malah aku malu."', kecewa: '' },
      { nama: 'Penyewa jukung', utang: 380, perlu: 1, kata: '"Jukungku bocor. Separuhnya kubelikan damar hari ini. Separuh lagi terserah, asal kau masih hidup."', kecewa: '"Tanpa damar ini bukan jukung, Kapten. Ini bak mandi."' },
      { nama: 'Seorang bapak', utang: 300, perlu: 2, kata: '"Ia menebuskan obat anakku, lalu pergi sebelum kutanya namanya. Semalam panasnya naik lagi. Tukang obat tidak mau dicicil."', kecewa: '<i>Bapak itu tidak marah. Ia cuma melipat kertasnya lagi, kecil-kecil.</i>' },
      { nama: 'Kak Dayang, titip lewat surat', utang: 260, perlu: 1, kata: '"Buku dibawa, dibacakan keras-keras di dermaga. Setengahnya dulu, buat beli kertas. Sisanya, ceritanya bagus."', kecewa: '"Tanpa kertas aku tidak bisa mencatat utangmu yang lain."' },
      { nama: 'Nelayan tua', utang: 240, perlu: 0, kata: '"Ikan sisa kok ditagih. Aku ke sini cuma mau lihat orangnya. Yang kemarin lucu."', kecewa: '' } ],
      usai: 'Orang itu berutang kecil-kecil, selalu untuk orang lain, selalu sambil lari. <i>"Dulu aku juga begitu,"</i> pikirmu, lalu kau diam agak lama.' }]
  ] },
  9: { judul: 'Sisa Angin', kota: 'joungjava', jam: 0.34, next: 'Besok pagi ada kabut. Dengarkan, jangan cuma dilihat.', alur: [
    ['cari', { di: 'bank', samar: 'Orang yang menjaga uang orang lain, demi kesenangan pribadi. Dulu ia punya kedai kopi.', jelas: 'Coba Javasche Bank.', salah: { tavern: '"coco? Ia ke sini cuma untuk mengkritik kopiku."' } }],
    ['kata', 'coco', ['"Layar ini dari kedaiku yang pertama. Dulu jadi tenda. Ada noda kopi di pojoknya, jangan dicuci, itu yang paling enak."', '"Kulihat kapal tua itu lewat. Di belakangnya tertinggal secarik angin, tidak lama. Seperti wangi orang yang baru keluar ruangan. <b>Tangkap sebelum habis.</b>"'], ['Kupinjam, kukembalikan', 'Kenapa kedainya tidak dibuka lagi?']],
    ['main', 'angin', { jarak: 330, sulit: 0.7, lawan: 'depan', jam: 0.31, menang: 'Layarnya penuh. Kau tertawa sendiri, dan kaget mendengarnya.', kalah: 'Anginnya lepas. Di depan sana masih ada sisanya.', habis: 'Anginnya lepas.' }]
  ] },
  10: { judul: 'Maaf, Aku Buru-buru', kota: 'joungjava', jam: 0.235, next: 'Anginnya pergi ke utara. Orang yang pandai membacanya sudah kau gaji bertahun-tahun.', alur: [
    ['kata', null, ['<i>Kabut pagi, tebal seperti santan. Tinggal beberapa kayuh lagi. Dari balik putih itu terdengar orang bersenandung. Nadanya sumbang di tempat yang selalu kau sumbangkan juga.</i>']],
    ['jalan', function (c, lanjut) {
      var P = S8.P, n = 0, B = { nama: ['"Hei! Siapa namamu?"', '<i>Senandungnya berhenti.</i> "Kau dulu!" <i>Lalu terdengar tawa, dan kayuhan yang makin cepat.</i>'], kapal: ['"Itu kapalku!"', '"Bukan! Ini kapalku! Baru kubeli! Masih bau cat!"'], tunggu: ['"Tunggu sebentar!"', '"Tidak bisa! Kalau aku berhenti, nanti aku mikir! Kalau aku mikir, nanti aku takut!"'] }, sisa = ['nama', 'kapal', 'tunggu'];
      (function tanya(balas) { P.kotak('<p>' + (balas || 'Siluetnya kelihatan sebentar: kurus, berdiri di buritan, tidak berpegangan. Apa yang kau teriakkan?') + '</p>', n >= 2 ? [['Kejar', lanjut, 1]] : sisa.map(function (k) { return [B[k][0].replace(/"/g, ''), function () { n++; sisa = sisa.filter(function (x) { return x !== k; }); tanya(B[k][1]); }]; })); })();
    }],
    ['cine', { kind: 's8_kabut', intro: 6200, slides: ['Secarik kertas jatuh di haluanmu. <i>"Maaf, aku buru-buru. Ini pelayaran pertamaku."</i>'] }],
    ['jalan', function (c, lanjut) {
      var P = S8.P, nm = S8.alat.esc(S8.alat.namaKapten()), TL = 'font:italic 700 20px/1.5 \'Segoe Script\',\'Bradley Hand\',\'Snell Roundhand\',cursive;color:#12224a';
      var k = P.kotak('<p>Tulisannya miring ke kiri, huruf akhirnya selalu terangkat. Kau mengambil pensil dan menulis namamu sendiri di bawahnya, untuk memastikan.</p><div style="padding:12px;background:#fffdf2;border:1px solid rgba(90,60,30,.35);border-radius:6px"><div style="' + TL + '">Maaf, aku buru-buru.<br>Ini pelayaran pertamaku.</div><div data-t style="' + TL + ';color:#7a3a1c;min-height:30px;margin-top:8px"></div></div><form class="s8-isian"><input type="text" maxlength="24" autocomplete="off" aria-label="Tulis namamu" placeholder="Tulis namamu"><button type="submit" class="btn btn-gold">Tulis</button></form>'), i = k.querySelector('input');
      k.querySelector('form').onsubmit = function (e) { e.preventDefault(); k.querySelector('[data-t]').textContent = i.value.trim() || S8.alat.namaKapten(); k.querySelector('form').remove(); S8.alat.au('page'); P.nanti(function () { var b = document.createElement('div'); b.innerHTML = '<p style="margin-top:10px">Miring ke kiri. Huruf akhirnya terangkat.<br><b>Itu tulisan tanganmu, ' + nm + '.</b></p><div class="s8-aksi"><button type="button" class="btn btn-gold">Lipat kertasnya</button></div>'; k.appendChild(b); b.querySelector('button').onclick = lanjut; k.parentNode.scrollTop = 9999; }, 900); };
    }]
  ] }
} });
