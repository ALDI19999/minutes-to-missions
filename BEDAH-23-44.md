# BEDAH 23:44 — Netlify Minutes to Missions (9 Des 2026)

Cek live 23:45–23:47 WIB. Tanpa deploy/submit. Skor paket ±94/100 dan peluang
lama Grand 12% / Track 2 24% adalah dua angka terpisah; peluang TIDAK dinilai
ulang (tidak ada bukti baru yang cukup kuat).

## Status live terverifikasi
- Mirror ALDI19999/minutes-to-missions HEAD `606c5ac` (6 commit), lokal sama.
- Situs live 200; `/walkthrough.mp4` 200; **`/board-export.js` 404** — perbaikan
  9 Des (checklist/export/upload/draft) BELUM live. Netlify tidak auto-deploy
  dari mirror; deploy pending kode sudo GitHub dari Boy (rekomendasi parent).
- Smoke AI terakhir tercatat `source=offline` 24/25 — Gateway belum terbukti
  menjawab lagi; ini risiko primitif #1 saat juri mencoba.
- Showcase live: **181 app** ("All apps (181)"), tema tampil Games/Gifting
  (Week 1); "Work tools" dan "Minutes to Missions" tidak ditemukan di showcase.
- Rival kingsyakur/year-wrapped live 200, tercatat beku HEAD `b91e491`.
- Tes lokal ulang malam ini: **43/43 hijau**.

## S&K / mekanisme penentu
Track 2 (Work tools/Year in review, AI Gateway atau Database sebagai fitur
inti), tutup 14 Des 23:59 PT = **15 Des 14:59 WIB**; yang dinilai deploy
produksi terakhir sebelum deadline; sesudah itu freeze sampai pengumuman
18 Des. Pass/fail tema+primitif+S&K, lalu CEO/CPO menilai Creativity,
Use of primitive, Polish bobot sama. **Tiebreak: creativity → primitive →
polish.** Grand 3 diambil lintas track dulu, baru top-3 tiap track dari sisa.
Hadiah Grand $3.000/$1.500/$1.000; Track $1.000/$750/$500 (+kredit).
Tidak ada edisi sebelumnya sebagai resep pemenang; field terdekat = Week 1
showcase 181 app yang didominasi game/gifting — kreativitas + delight yang
memisahkan, bukan kelengkapan fitur semata.

## Angka target & pembeda
Target #1 bukan angka skor publik (tidak ada leaderboard): kalahkan app
Week 1 terkuat di 3 kriteria sama bobot, dengan creativity sebagai tiebreak.
Pembeda kita: notulen berantakan → papan aksi hidup (pemilik/tenggat/
keputusan/risiko) + meter "could this have been an email", dua primitif
sekaligus inti (Gateway = transformasi, Database = board/share/wall/cache/
limit), fallback ekstraktif jujur berlabel offline, kartu 9:16, OG dinamis.

## Celah tersisa (urut dampak)
1. **Deploy belum live + AI offline** — juri menilai deploy terakhir; bila
   Gateway tetap offline, kriteria primitif runtuh walau fallback jalan.
   Butuh parent: deploy produksi + cek kredit/toggle Gateway + smoke
   `--require-ai` harus `source=gateway` sebelum 15 Des 14:59 WIB.
2. **Belum tampil di showcase** — pastikan form submit benar-benar masuk
   (parent); showcase 181 belum memuat kita.
3. Kreativitas vs 181 app game/gifting: video/screenshot submit harus
   menonjolkan meter email + sample 1 klik dalam detik pertama.
4. Kredit free plan habis saat judging → cache 24 jam + limit sudah ada;
   pantau dashboard sebelum deadline (parent).

## Perbaikan lokal malam ini (teruji)
README + docs/SUBMIT.md dikoreksi 39→43 tes, status 9 Des, fitur
checklist/export/upload/draft + board-export.js masuk daftar repo.
`npm test` 43/43 hijau sesudah edit. Belum di-commit/push/deploy (parent).

## Modal / EV
Modal $0. EV kasar peluang lama (tidak aditif, Grand dan Track saling
meniadakan): Grand 12% × $3.000 = $360; Track 24% × $1.000 = $240.

## Verdict langkah berikut
Satu-satunya gerbang: deploy + Gateway hijau + submit terkonfirmasi sebelum
15 Des 14:59 WIB, lalu freeze total. Tanpa itu paket 94 tidak sampai ke juri.
