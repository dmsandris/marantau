/* Tokoh Mare untuk Saga 8. Wajahnya sama dengan yang sudah dikenal pemain: benih, peran, dan pakaiannya diambil dari modul asalnya. */
(function () {
  'use strict';
  var A = S8.alat, T = {};
  function w(nama, gelar, a, bg, lain) { return function () { return [nama, gelar, MTFace.svg(typeof a === 'function' ? a() : a, Object.assign({ bgColors: bg || ['#3a4a5a', '#10161c'], raut: S8.raut || null }, lain || {}))]; }; }
  function n(benih, peran, fem, ubah) { return function () { return A.ap(benih, peran, fem, ubah); }; }
  function kota(k, peran, nama, gelar, fem, ubah, bg) { return w(nama, gelar, n(k + '|' + peran, peran, fem, ubah), bg); }
  function robot(nama, gelar, warna, bg) { return function () { var s = ''; try { s = WW.robotSvg(warna, bg); } catch (e) { } return [nama, gelar, s]; }; }
  // Sunda
  T.ijah = w('Mak Ijah', 'Menunggu di dermaga Sunda', n('mak-ijah-sunda', 'syahbandar', 1, { age: 0.8, head: 'none' }), ['#6a4a3a', '#1e120c']);
  T.udin = w('Bang Udin', 'Tukang kapal Sunda', n('bang-udin-sunda', 'tukang', 0, { age: 0.5, head: 'ikat', facial: 1, outfit: 'rompi' }), ['#4a5a3a', '#12180c']);
  T.bayu = w('Mas Bayu', 'Saudagar Pasar Sunda', n('mas-bayu-sunda', 'saudagar', 0, { age: 0.35, head: 'peci', facial: 0, outfit: 'kemeja' }), ['#7a5a2a', '#20160a']);
  T.dayang = w('Kak Dayang', 'Pustaka Sunda', n('kak-dayang-pustaka', 'pustakawan', 1, { age: 0.3, head: 'none', eye: 'glasses', outfit: 'kebaya' }), ['#3a4a6a', '#0e1420']);
  T.rizal = w('Uda Rizal', 'Bank Saudagar', n('uda-rizal-bank', 'bankir', 0, { age: 0.55, head: 'none', eye: 'glasses', facial: 1 }), ['#4a4a3a', '#14140e']);
  T.bobby = w('Bobby', 'Penjaga Lapau Tepi Air', n('bobby-lapau-sunda', 'lapau', 0, { age: 0.28, head: 'none', facial: 0, outfit: 'rompi' }), ['#6a4020', '#1c0f06']);
  T.onah = w('Bi Onah', 'Gudang Sunda', n('bi-onah-gudang', 'gudang', 1, { age: 0.65, head: 'none', outfit: 'kebaya' }), ['#5a4a3a', '#18120c']);
  // Joungjava
  T.karto = w('Pak Tua Karto', 'Peminum Kopi Pahit', { fem: 0, skin: 3, hair: 4, hairStyle: 5, facial: 2, head: 'arch', eyes: 0, seed: 1717, role: 'lapau', age: 0.95 }, ['#5a4028', '#1a1008']);
  T.sems = w('Bang Sems', 'Warung Pantai, Joungjava', n('bang-sems-joungjava', 'lapau', 0, { age: 0.5 }), ['#6a5030', '#1c140a']);
  T.sri = w('Mbok Sri', 'Pasar Pantai, Joungjava', n('mbok-sri-joungjava', 'saudagar', 1, { age: 0.7, head: 'none', outfit: 'kebaya' }), ['#6a3a3a', '#1c0c0c']);
  T.coco = function () { var c = cocoEpan_(); return [c.name, 'Javasche Bank, Joungjava', MTFace.svg(c.ap, { bgColors: ['#4a3a2a', '#140e08'] })]; };
  T.pieter = w('Tuan Pieter', 'Perpustakaan Residen', n('tuan-pieter-residen', 'pustakawan', 0, { age: 0.7, skin: 0, hair: 4, head: 'none', eye: 'halfmoon', facial: 6 }), ['#3a4a4a', '#0e1414']);
  T.etalase = w('Bu Etalase', 'Lapak etalase kaca, Joungjava', n('bu-etalase-joungjava', 'saudagar', 1, { age: 0.62, head: 'none', outfit: 'kebaya' }), ['#5a4a2a', '#1a140a']);
  // Skitraw
  T.gala = w('Uda Gala', 'Galangan Gaul-Wash, Skitraw', { fem: 0, skin: 2, hair: 0, hairStyle: 1, facial: 4, head: 'arch', eyes: 1, seed: 424242, role: 'tukang', age: 0.55 }, ['#5a2a3a', '#1a0a10']);
  T.chafik = w('Chafik', 'Putra kecil Uda Gala', n('chafik-kecil', 'lapau', 0, { head: 'none', facial: 0, hair: 0, hairStyle: 3, skin: 2, age: 0, outfit: 'kemeja' }), ['#5a8ab0', '#1a2c3c']);
  T.hasiolan = w('Hasiolan', 'Galangan Gaul-Wash, Skitraw', n('hasiolan-black-pearl', 'kapten', 0, { age: 0.5, head: 'ikat', facial: 1 }), ['#3a4a5a', '#12181f']);
  T.ros = w('Uni Ros', 'RM Padang Bopet Bassamo', n('uni-ros-skitraw', 'lapau', 1, { age: 0.55, head: 'none' }), ['#7a3a20', '#200e06']);
  T.rahmi = w('Uni Rahmi', 'Kios Kuliner, Skitraw', n('uni-rahmi-skitraw', 'saudagar', 1, { age: 0.45, head: 'hijab' }), ['#7a5a20', '#201606']);
  T.jalil = w('Wak Jalil', 'Langganan lapau, Skitraw', n('wak-jalil-skitraw', 'lapau', 0, { age: 0.85, head: 'peci', facial: 2, hair: 4 }), ['#4a4a4a', '#121212']);
  T.made = w('Bli Made', 'Museum Sepeda, Skitraw', n('bli-made-museum', 'pustakawan', 0, { age: 0.5, head: 'udeng', facial: 1 }), ['#3a5a5a', '#0e1818']);
  // TooGood
  T.zafa = w('zafachmie', 'Gubernur TooGood', { fem: 0, skin: 4, hair: 0, hairStyle: 5, facial: 3, head: 'none', eyes: 1, seed: 90909, role: 'pustakawan', age: 0.5 }, ['#2a2a3a', '#0a0a12'], { fat: true });
  T.euis = w('Teh Euis', 'Perpustakaan Rakyat, TooGood', { fem: 1, skin: 1, hair: 0, hairStyle: 0, facial: 0, head: 'none', eyes: 2, seed: 31313, role: 'saudagar', age: 0.4 }, ['#5a3a3a', '#1a0e0e']);
  T.dwi = w("dwi de'clown", "Black's Alley, TooGood", { fem: 0, skin: 2, hair: 2, hairStyle: 3, facial: 0, head: 'none', eyes: 0, seed: 70707, role: 'lapau', age: 0.4 }, ['#3a2a4a', '#120c18'], { clown: true });
  T.daeng = w('Daeng Sore', "Black's Alley, TooGood", { fem: 0, skin: 3, hair: 0, hairStyle: 0, facial: 1, head: 'none', eyes: 1, seed: 51515, role: 'lapau', age: 0.6 }, ['#5a4028', '#160e06']);
  T.ujang = w('Mang Ujang', 'Tukang Dok Kering, TooGood', n('tukang-dok-toogood', 'tukang', 0, { age: 0.85, head: 'iket' }), ['#4a4a3a', '#12120c']);
  T.tadah = w('Mbok Sri', 'Tukang tadah, Pasar TooGood', n('mbok-sri-tukang-tadah', 'saudagar', 1, { age: 0.66, head: 'bandana', ear: 'hoop', neck: 'chain' }), ['#5a2a2a', '#180a0a']);
  T.aly = w('Ms. alyfindi', 'Penjual peta', n('alyfindi-peta', 'saudagar', 1, { hair: 9, head: 'none', ear: 'hoop', skin: 1, age: 0.38 }), ['#4a2a4a', '#140a14']);
  // IKN
  T.tedsky = function () { var a = null; try { a = QT.N && QT.N().tedsky; } catch (e) { } return ['Jendral Tedsky', 'Tukang cat Garuda', MTFace.svg((a && a.ap) || A.ap('tedsky', 'syahbandar', 0), { bgColors: ['#4a3a1a', '#1a1408'], medals: 1 })]; };
  T.rajo = w('Datuk Rajo', 'Dok Karat, IKN', n('datuk-rajo-ikn', 'tukang', 0, { age: 0.8, head: 'peci', facial: 3, hair: 4 }), ['#5a3a20', '#180e06']);
  T.siss = w('Cik Siss', 'Kamp Pemulung, IKN', n('cik-siss-ikn', 'lapau', 1, { age: 0.5, head: 'none' }), ['#4a5a4a', '#101810']);
  T.yuli = w('Mama Yuli', 'Monumen Restorasi, IKN', n('mama-yuli-ikn', 'syahbandar', 1, { age: 0.6, head: 'none' }), ['#4a6a3a', '#101a0c']);
  T.liong = w('Koh Liong', 'Penjaga Brankas, IKN', n('ikn|bankir', 'bankir', 0), ['#4a4a5a', '#12121a']);
  T.laras = w('Nyai Laras', 'Arsip Nusantara, IKN', n('nyai-laras-arsip', 'pustakawan', 1, { age: 0.75, head: 'none', eye: 'halfmoon', hair: 4 }), ['#5a4a5a', '#161016']);
  T.mei = w('Cik Mei', 'Gudang IKN', n('cik-mei-gudang', 'gudang', 1, { age: 0.4, head: 'none' }), ['#4a5a6a', '#10161c']);
  // Paradiso, Marie Regal
  T.chasong = w('Chasong', 'Beach Club, Paradiso', n('chasong-paradiso', 'lapau', 0, { age: 0.5 }), ['#2a7a7a', '#082020']);
  T.clara = w('Nona Clara', 'Pasar Paradiso', n('nona-clara-paradiso', 'saudagar', 1, { age: 0.25, head: 'none', ear: 'pearl' }), ['#7a4a6a', '#20101c']);
  T.rimba = w('Bang Rimba', 'Ruang VIP, Paradiso', n('bang-rimba-paradiso-vip', 'saudagar', 0, { age: 0.55, facial: 2, head: 'none', outfit: 'mantel' }), ['#5a3a4a', '#18101a']);
  T.marlya = w('Ratu Marlya', 'Istana, Marie Regal', n('ratu-marlya-marie-regal', 'saudagar', 1, { age: 0.55, head: 'mahkota', outfit: 'kebaya' }), ['#5a3a6a', '#160f1e']);
  T.r02 = robot('R-02', 'Petugas Dermaga, Marie Regal', [120, 235, 255]); T.p14 = robot('P-14', 'Otomat Pasar, Marie Regal', [150, 255, 170], '#122a1c'); T.l07 = robot('L-07', 'Unit Laboratorium', [220, 245, 255], '#14242c');
  T.d03 = robot('D-03', 'Lengan Dok', [255, 160, 90], '#2a1810'); T.q01 = robot('Q-01', 'Inti Bank Kuantum', [190, 170, 255], '#1a1430'); T.k11 = robot('K-11', 'Unit Kafe', [255, 205, 110], '#2a2010'); T.g05 = robot('G-05', 'Penjaga Gudang', [255, 226, 150], '#2a2418'); T.b09 = robot('B-09', 'Unit Balai', [255, 140, 170], '#2a1018');
  // Bjorneo
  T.ulin = w('Nenek Ulin', 'Penjaga Mercusuar Bjorneo', { fem: 1, skin: 3, hair: 4, hairStyle: 0, facial: 0, head: 'arch', eyes: 2, seed: 2929, role: 'pustakawan', age: 0.95 }, ['#3a4a5a', '#101820']);
  T.omphutss = w('Omphutss', 'Kedai Tuak, Bjorneo', n('omphutss-bjorneo', 'lapau', 0, { age: 0.7, facial: 2 }), ['#4a3a20', '#140e06']);
  T.mossam = w('Opung Mossam', 'Bangku pojok, Kedai Tuak', n('opung-mossam-bjorneo', 'lapau', 0, { age: 0.94, facial: 2, hair: 4, head: 'ikat', outfit: 'mantel' }), ['#3a4a3a', '#101810']);
  T.ratna = w('Ibu Ratna', 'Pasar Hutan, Bjorneo', n('ibu-ratna-bjorneo', 'saudagar', 1, { age: 0.6, head: 'none' }), ['#2a5a5a', '#081818']);
  // Gading, Otoland, em pe'er
  T.felyx = w('felyx', 'Kedai Stumpy, Gading', n('felyx-stumpy-gading', 'lapau', 0, { age: 0.32, head: 'none', item: 'none' }), ['#6a4a2a', '#1c120a']);
  T.kokho = kota('gading_island', 'syahbandar', 'Pak Lim Kok Ho', 'Ketua Balai Kongsi, Gading', 0); T.meilan = kota('gading_island', 'saudagar', 'Ibu Mei Lan', 'Saudagar Pasar Lampion', 1); T.sinshe = kota('gading_island', 'pustakawan', 'Sinshe Tan', 'Peracik Toko Obat', 0);
  T.hendrik = kota('gading_island', 'bankir', 'Koh Hendrik', 'Bankir Bank Giok', 0); T.lili = kota('gading_island', 'lapau', 'Cik Lili', 'Pemilik Rumah Mahjong', 1); T.pliong = kota('gading_island', 'tukang', 'Pak Liong', 'Tukang Perahu, Gading', 0); T.kobonn = kota('gading_island', 'gudang', 'Kobonn', 'Gudang Pelabuhan, Gading', 0);
  T.hakyym = kota('otoland', 'syahbandar', 'Pak Hakyym', 'Ketua Balai Nelayan, Otoland', 0); T.devvi = kota('otoland', 'saudagar', 'Bu Devvi', 'Pedagang Garam, Otoland', 1); T.wiryo = kota('otoland', 'pustakawan', 'Pak Wiryo', 'Juru Tulis Pulau, Otoland', 0); T.tarni = kota('otoland', 'bankir', 'Bu Tarni', 'Koperasi Otoland', 1);
  T.rah = kota('otoland', 'lapau', 'Mbok Rah', 'Warung Jaring, Otoland', 1); T.gimin = kota('otoland', 'tukang', 'Pak Gimin', 'Tukang Perahu, Otoland', 0); T.varkam = kota('otoland', 'gudang', 'Mas Varkam', 'Gudang Garam, Otoland', 0); T.nelayan = w('Nelayan Otoland', 'Jaringnya belum kering', n('nelayan-otoland', 'gudang', 0, { age: 0.45, head: 'caping' }), ['#3a5a6a', '#0c181e']);
  T.upayy = w('Ny. Upayy', 'Penjaga kincir tua, Otoland', n('upayy-otoland-kincir', 'lapau', 1, { age: 0.95, hair: 4, head: 'none', outfit: 'kebaya' }), ['#5a5a3a', '#18180c']);
  T.roy = kota('empeer_depeer', 'syahbandar', 'Opung Roy Pratama', 'Sekretariat Dewan Mahkota', 0); T.menier = kota('empeer_depeer', 'saudagar', 'Nyonya Menier', 'Pedagang Sutra Berizin', 1); T.kopdas = kota('empeer_depeer', 'bankir', 'Manager Kopdas', 'Bank Mahkota', 0); T.sriee = kota('empeer_depeer', 'lapau', 'Sriee muljane', 'Kantin Pegawai', 1);
  T.suryo = kota('empeer_depeer', 'tukang', 'Pak Suryo', 'Dermaga Protokol', 0); T.bahlul = kota('empeer_depeer', 'gudang', 'Mas bahlul', 'Pencap Gudang', 0); T.ocid = w('Paman Ocid', 'Arsip dan Jam Agung', n('ocid-kubah-arsip', 'pustakawan', 0, { age: 0.9 }), ['#3a3a4a', '#10101a']);
  T.garlyena = w('Miss Garlyena', 'Ketua Dewan Mahkota', n('garlyena-dewan-mahkota', 'saudagar', 1, { age: 0.5, ear: 'pearl', neck: 'pearls' }), ['#5a3a4a', '#180c12']);
  // FreeYork
  T.togar = w('Bang Togar', 'Penjaga Dok Legenda', n('bang-togar-freeyork', 'tukang', 0, { age: 0.62, facial: 2 }), ['#5a3a1a', '#160c04']); T.tassy = w('Tassyaaa', 'Pandai besi, FreeYork', n('tassyaaa-freeyork-tempa', 'tukang', 1, { age: 0.5, outfit: 'apron', head: 'ikat', facial: 0 }), ['#6a3a1a', '#1a0c04']);
  T.petrik = w('Petrik', 'Anak Tassyaaa', n('petrik-freeyork-juru', 'tukang', 0, { age: 0.25, head: 'none', facial: 0 }), ['#5a4a2a', '#161208']);
  T.bonar = kota('freeyork', 'syahbandar', 'Pak Bonar', 'Ketua Balai Serikat', 0); T.rumi = kota('freeyork', 'saudagar', 'Bu Rumi', 'Pedagang Besi, FreeYork', 1); T.sapto = kota('freeyork', 'pustakawan', 'Pak Sapto', 'Pengukir Nama Kapal', 0); T.lukas = kota('freeyork', 'bankir', 'Pak Lukas', 'Bank Rantai, FreeYork', 0);
  T.ijahf = kota('freeyork', 'lapau', 'Mak Ijah', 'Kedai Arang, FreeYork', 1); T.udinf = kota('freeyork', 'gudang', 'Bang Udin', 'Gudang Senjata, FreeYork', 0);
  // perompak
  function bajak(nama, gelar, benih, fem, ubah, lain) { return w(nama, gelar, n(benih, 'bajak', fem, ubah), ['#3a2a2a', '#0e0808'], lain); }
  T.krieq = bajak('Bon Krieq', 'Perompak, sedang mogok', 'bon-krieq', 0, { age: 0.6, facial: 3, head: 'bicorne', eye: 'patch' }); T.slim = bajak('SlimRabbit', 'Perompak, adik', 'slimrabbit', 0, { age: 0.25, head: 'bandana', facial: 0 }); T.fat = bajak('Fatrabbit', 'Perompak, kakak', 'fatrabbit', 1, { age: 0.45, head: 'bandana', ear: 'hoop2' }, { fat: true });
  T.cipeng = bajak('Dokter CipengWolf', 'Perompak, katanya dokter', 'cipengwolf', 0, { age: 0.5, head: 'none', eye: 'monocle', facial: 5 }); T.zuma = bajak('Bartholomew Zuma', 'Perompak, tak bisa berenang', 'bartholomew-zuma', 0, { age: 0.7, head: 'tricorne', facial: 7, skin: 5 });
  T.buddy = w('Buddy The Clown', 'Perompak, sedang mogok', { fem: 0, skin: 1, hair: 5, hairStyle: 2, facial: 0, head: 'tricorne', cloth: 3, eyes: 1, seed: 90417, role: 'lapau', age: 0.42 }, ['#7a2f4a', '#1c0f2a'], { clown: true });
  T.tony = w('Tony', 'Kabut Abu-abu', function () { return MTFace.npc('tony|juru hitung tangan panjang', 'bajak', 0); }, ['#3a3a40', '#0c0c0e']);   // wajah yang sama dengan Tony di laut
  // Karang Garam, Rantai Lama, Zentul
  T.lamuru = kota('karang_garam', 'syahbandar', 'Pak Lamuru', 'Kepala Desa Tiang', 0); T.waode = kota('karang_garam', 'saudagar', 'Bu Wa Ode', 'Pedagang Garam Karang', 1); T.laode = kota('karang_garam', 'pustakawan', 'Pak Laode', 'Pencatat Pasang Surut', 0); T.nurmi = kota('karang_garam', 'bankir', 'Bu Nurmi', 'Kas Desa', 1);
  T.sitti = kota('karang_garam', 'lapau', 'Mak Sitti', 'Dapur Penyelam', 1); T.sabri = kota('karang_garam', 'tukang', 'Bang Sabri', 'Tukang Perahu', 0); T.lalo = kota('karang_garam', 'gudang', 'Pak Daeng Lalo', 'Lumbung Garam', 0);
  T.ipo = w('Ipo', 'Cucu Ama Kerang', n('ipo-karang-garam', 'lapau', 1, { age: 0, head: 'none' }), ['#3a7a8a', '#0c2026']); T.ama = w('Ama Kerang', 'Tetua penyelam, Karang Garam', n('ama-kerang-karang-garam', 'gudang', 1, { age: 0.95 }), ['#2a4a5a', '#0a161c']);
  T.dorus = w('Ki Dorus', 'Balai Kongsi, Rantai Lama', n('ki-dorus-rantai-lama', 'pustakawan', 0, { age: 0.95, head: 'peci', eye: 'glasses', outfit: 'koko', neck: 'chain', facial: 2, hair: 5 }), ['#4a3e2e', '#14100a']);
  T.angin = kota('rantai_lama', 'syahbandar', 'Angin', 'Syahbandar Rantai Lama', 0);
  T.yaptob = w('Yaptob', 'Garasi Yaptob, Zentul', n('yaptob-garasi-zentul-yusaintjolt', 'tukang', 0, { age: 0.78, facial: 2, head: 'ikat', outfit: 'apron' }), ['#7a4a1a', '#1a0e06'], { medals: 1 }); T.cangcimen = w('cangcimen', 'Juara Turnamen Obor, Zentul', n('cangcimen-juru-sita-zentul', 'kapten', 0, { age: 0.28, head: 'ikat', outfit: 'mantel' }), ['#24477a', '#0c1420']);
  T.rayan = w('Rayan Bazzy', 'Lapau Oli, Zentul', n('rayan-bazzy-lapau-oli-zentul', 'lapau', 0, { age: 0.42, head: 'ikat', outfit: 'rompi', facial: 1 }), ['#6a4a2a', '#1e1208']); T.pario = w('Pariopelan', 'Pembalap Selat Lurus', n('pariopelan-zentul-pembalap', 'kapten', 0, { age: 0.3, head: 'ikat' }), ['#4a5a3a', '#121a0e']); T.kapalmber = w('KapalMber', 'Tidak pernah kalah start', n('kapalmber-zentul', 'kapten', 0, { age: 0.35, head: 'bandana' }), ['#5a5a5a', '#161616']);
  // tokoh Saga 8. Kapten Muda: wajah pemain sendiri tanpa hiasan, sebelum laut mengenalnya
  T.muda = function () { return ['Kapten Muda', 'Kau, pada hari pertama', A.wajahKapten({ age: 0.02, head: 'none', facial: 0, eye: 'none', neck: 'none', mark: 'none', item: 'none', ear: 'none', outfit: 'kemeja', cloth: 6 }, ['#6a9ab0', '#1c3440'])]; };
  T.asing = function () { return ['Orang di kabut', 'Tidak mau menoleh', siluet('#22303a', '#0a1014')]; };
  T.sampai = function () { return ['Tuan Sampai', 'Bandar Sampai', topi()]; };
  T.penambat = function () { return ['Perwira Penambat', 'Sopan sekali', MTFace.svg(A.ap('perwira-penambat', 'syahbandar', 0, { skin: 1, hair: 4, age: 0.4, head: 'kapten', outfit: 'seragam', facial: 0, item: 'none' }), { bgColors: ['#8a9298', '#2c3236'] })]; };
  T.warga = function () { return ['Orang dermaga', '', siluet('#3a4a50', '#10161a')]; };
  function siluet(a, b) { return '<svg viewBox="0 0 100 100"><defs><linearGradient id="s8sl" x2="0" y2="1"><stop stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs><rect width="100" height="100" fill="url(#s8sl)"/><path d="M50 22c12 0 19 9 19 21 0 10-5 18-11 22v6c16 3 27 10 31 29H11c4-19 15-26 31-29v-6c-6-4-11-12-11-22 0-12 7-21 19-21Z" fill="#05080b"/><path d="M31 40q-2-20 19-20t19 20q-8-9-19-9t-19 9Z" fill="#0c1216"/></svg>'; }
  function topi() { return '<svg viewBox="0 0 100 100"><defs><linearGradient id="s8tp" x2="0" y2="1"><stop stop-color="#f4ead2"/><stop offset="1" stop-color="#b9a886"/></linearGradient></defs><rect width="100" height="100" fill="url(#s8tp)"/><path d="M50 66c-20 0-35 11-39 34h78c-4-23-19-34-39-34Z" fill="#ece4d4"/><path d="M42 62h16v12q-8 7-16 0Z" fill="#a97f58"/><path d="M34 46q0 24 16 24t16-24Z" fill="#b98e66"/><path d="M34 46h32v8q-16 8-32 0Z" fill="#3a2e24" opacity=".75"/><path d="M42 62q8 5 16 0" stroke="#7a4f34" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="50" cy="44" rx="40" ry="9" fill="#d9cdb2" stroke="#8a7a58"/><path d="M29 43q1-25 21-25t21 25q-21 7-42 0Z" fill="#e8dec6" stroke="#8a7a58"/><path d="M29 41q21 7 42 0v-5q-21 7-42 0Z" fill="#8a3a2a"/></svg>'; }
  // wajah dengan raut: S8.wajahRaut('tadah', 'kesal')
  var RAUT = { biasa: { s: 0.3 }, senang: { s: 1.5, r: 0.8 }, girang: { s: 1, g: 1, r: 1.6 }, ragu: { s: -0.3, r: 0.2, r2: 2.4 }, kesal: { s: -1.1, t: 1.8 }, kaget: { s: -0.2, r: 2.8 }, sedih: { s: -1, r: 1.2 } };
  S8.wajahRaut = function (id, r) { var s = ''; S8.raut = RAUT[r] || null; try { var x = S8.alat && T[id] ? T[id]() : null; s = x ? x[2] : (S8.tokoh(id) || {}).wajah || ''; } catch (e) { } S8.raut = null; return s; };
  S8.tambah({ tokoh: T });
})();
