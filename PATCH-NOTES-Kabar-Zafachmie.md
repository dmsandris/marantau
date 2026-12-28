# Kabar zafachmie (0258) dan pertahanan Colosseum separuh (0259)

## Kabar zafachmie
- Selama Panggung Agung diserbu (lumbung putus, dinding masih berdiri), **zafachmie** mengirim kabar di Obrolan Dunia sekali tiap hari game: ajakan lapor di Balai Gubernur TooGood dan ajakan menyerbu. **Tanpa angka HP.**
- Hanya kabar terbarunya yang tersisa di chat. Obrolan kapten tidak disentuh.
- Dinding runtuh: satu pesan pamit, lalu berhenti. Event usai: semua kabarnya disapu.
- **Bawaan mati.** Nyalakan: panel GM → Kabar zafachmie → Nyalakan siaran (kabar pertama langsung terkirim).
- Pemicu malas: kabar hari game baru terkirim saat ada pemain yang memuat data.

## Pertahanan Colosseum separuh
- Tiap serbuan ke dinding Panggung Agung mengikis **dua kali lipat**. Langsung berlaku sesudah merge.
- HP, kontribusi yang sudah tercatat, dan serbuan lumbung tidak diubah.
- Serbuan sebelum perubahan ini tercatat dengan bobot lama di pembagian hadiah.
- Pengatur: config `JdColDef` (0.5 = separuh, 1 = normal).

Tes: `test/0258-zafachmie-siar.test.js`, `test/0170-jd-colosseum.test.js`.
