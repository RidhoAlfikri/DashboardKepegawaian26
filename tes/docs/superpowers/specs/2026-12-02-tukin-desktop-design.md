# Aplikasi Desktop Tukin — Design

Tanggal: 2 Desember 2026
Status: menunggu persetujuan

## 1. Ringkasan

Aplikasi desktop Windows, dipakai satu orang di satu komputer, untuk menyusun **Daftar Rincian Tunjangan Kinerja** dan **Daftar Potongan Tunjangan Kinerja** pegawai per bulan. Data presensi mentah dari e-Office diimpor dari file Excel, diubah menjadi rekap kehadiran yang bisa dikoreksi, lalu dipakai menghitung potongan, tunjangan, pajak, dan jumlah bersih.

Aplikasi menggantikan pekerjaan menginput jam masuk/pulang satu per satu dan menghitung potongan secara manual di Excel.

## 2. Latar belakang dan alasan

Saat ini proses bulanan dilakukan di Excel:

1. Operator membuka log presensi e-Office (`Rekap Presensi.xlsx`, sekitar 2.900 baris per bulan).
2. Jam masuk dan pulang setiap pegawai dimasukkan/diperiksa satu per satu.
3. Hasilnya menjadi Rekap Kehadiran dengan kolom TL1–TL4, PSW1–PSW4, ijin, dinas, cuti, hadir, dan tidak hadir.
4. Rekap itu dipakai mengisi Daftar Potongan, lalu Daftar Rincian.
5. ND beserta lampiran disusun dan ditandatangani secara elektronik.

Bagian yang paling melelahkan adalah langkah 2. Tujuannya bukan mengganti e-Office atau e-Office signing, melainkan menghilangkan input manual dan kesalahan hitung di langkah 2–4.

## 3. Goals

- Mengimpor `Rekap Presensi.xlsx` e-Office tanpa input ulang jam masuk/pulang.
- Menampilkan rekap kehadiran per pegawai yang bisa dikoreksi manual.
- Menghitung potongan kehadiran dengan rumus yang sudah terbukti sama dengan Excel Oktober 2026.
- Menghitung rincian tunjangan, pajak, dan jumlah bersih dengan pola yang sama dengan Excel.
- Menyimpan data per periode bulan, bisa dibuka kembali dan direvisi.
- Mengekspor Rincian Tukin dan Potongan Tukin ke Excel dengan susunan kolom yang sama, serta menyediakan cetak/PDF.
- Berjalan offline, satu pengguna, tanpa server.

## 4. Non-goals

- Tidak menggantikan e-Office, absensi online, atau tanda tangan elektronik.
- Tidak mengelola pembayaran/gaji, uang makan, pensiun, atau modul kepegawaian lain.
- Tidak membuat SPTJM, Daftar TK per Grade, atau Daftar Penambahan sebagai output utama.
- Tidak multi-user, tidak sinkronisasi jaringan, tidak aplikasi web.
- Tidak menghitung PPh 21 dari penghasilan lain; pajak mengikuti tarif yang sudah ada di Excel.

## 5. Anti-goals

Dianggap gagal kalau:

- Masih memaksa operator mengetik jam masuk/pulang satu per satu.
- Hasil Rincian/Potongan berbeda dari Excel untuk input yang sama.
- Data satu bulan tercampur dengan bulan lain.
- Aplikasi butuh internet atau instalasi server untuk dipakai.

## 6. Pengguna dan alur kerja

Satu pengguna: operator Tukin di Pusat Data dan Informasi Pertanahan dan Tata Ruang.

Alur bulanan:

1. Buat periode baru (mis. Oktober 2026).
2. Impor `Rekap Presensi.xlsx`.
3. Aplikasi mengelompokkan baris per NIP dan per tanggal, menghitung selisih jam masuk/pulang terhadap jam kantor, lalu memberi usulan TL/PSW.
4. Operator memeriksa layar Rekap Kehadiran, mengoreksi hari-hari yang perlu (Dinas, cuti, ijin, tidak hadir, atau ubah tier).
5. Operator mengisi potongan non-kehadiran bila ada (SKP, hukuman disiplin, cuti, CPNS, tugas belajar, pembebasan JFT) dan penambahan bila ada.
6. Aplikasi menghitung Potongan dan Rincian.
7. Operator mengekspor Excel/PDF, lalu melanjutkan proses ND di e-Office seperti biasa.

## 7. Pendekatan yang dipertimbangkan

**A. Desktop mandiri — Electron + React + SQLite.** Satu installer, offline, data lokal, impor Excel, ekspor Excel/PDF. **Dipilih.**

**B. Aplikasi lokal berbasis browser.** Server kecil di satu PC, diakses lewat browser. Fleksibel untuk beberapa orang, tetapi menambah kerumitan server dan tidak diperlukan karena hanya satu pengguna.

**C. Macro Excel.** Paling murah karena memakai file yang sudah ada, tetapi rapuh, sulit dirawat, dan tidak menyelesaikan masalah input satu per satu secara rapi.

Alasan memilih A: sesuai kebutuhan satu komputer, tidak butuh server, bisa mengakses file lokal, dan bisa menghasilkan Excel/PDF dengan format yang dikendalikan penuh.

## 8. Keputusan yang sudah diambil

- Platform: aplikasi desktop Windows, satu pengguna, offline.
- Fokus: modul Tukin bulanan, terutama Rincian Tukin dan Potongan Tukin.
- Sumber presensi: file `Rekap Presensi.xlsx` dari e-Office.
- Jam kantor: Senin–Kamis 08.00–16.30, Jumat 07.30–17.00 WIB.
- Rumus potongan kehadiran dan tarif pajak mengikuti Excel Oktober 2026.
- Data pegawai, tarif kelas, dan aturan TL/PSW disimpan lokal dan bisa diubah lewat Pengaturan.

## 9. Aturan perhitungan

### 9.1 Tarif tunjangan per kelas

Mengikuti Lampiran Perpres 6/2024:

| Kelas | Tunjangan | Kelas | Tunjangan |
|---|---|---|---|
| 17 | Rp33.240.000 | 8 | Rp4.595.150 |
| 16 | Rp27.577.500 | 7 | Rp3.915.950 |
| 15 | Rp19.280.000 | 6 | Rp3.510.400 |
| 14 | Rp17.064.000 | 5 | Rp3.134.250 |
| 13 | Rp10.936.000 | 4 | Rp2.985.000 |
| 12 | Rp9.896.000 | 3 | Rp2.898.000 |
| 11 | Rp8.757.600 | 2 | Rp2.708.250 |
| 10 | Rp5.979.200 | 1 | Rp2.531.250 |
| 9 | Rp5.079.200 | | |

Tarif disimpan sebagai tabel yang bisa diperbarui bila ada perpres baru.

### 9.2 Pajak

Mengikuti Excel:

- Golongan IV: tarif 15%
- Golongan III: tarif 5%
- Golongan II: tarif 0%
- Golongan I: tarif 0%

Perhitungan per baris:

```
Jumlah Tunjangan (L) = max(0, Besar Tunjangan (I) + Penambahan (J) − Total Potongan (K))
Tunjangan Pajak (M)  = L × tarif
Jumlah Kotor (N)     = L + M
Pajak (O)            = L × tarif
Jumlah Bersih (P)    = N − O  (= L)
```

Tarif per golongan bisa diubah di Pengaturan.

### 9.3 Potongan kehadiran

Rumus yang direproduksi dari 75 baris Excel Oktober 2026 dengan error nol:

```
persen = 0,5% × TL1 + 1% × TL2 + 1,25% × TL3 + 1,5% × TL4
       + 0,5% × PSW1 + 0% × PSW2 + 0% × PSW3 + 1,5% × PSW4
       + 3% × Tidak Hadir

Potongan Kehadiran = Besar Tunjangan × persen
```

PSW2 dan PSW3 tidak muncul di data Oktober; bobotnya disimpan sebagai konfigurasi (default 0) supaya bisa diubah bila aturan berubah.

### 9.4 Potongan lain dan penambahan

Kategori potongan: SKP, Kehadiran, Hukuman Disiplin, Cuti, CPNS, Tugas Belajar, Pembebasan JFT.

- Kehadiran dihitung otomatis.
- Kategori lain diisi nominal manual (default 0).
- Total Potongan = min(jumlah semua kategori, Besar Tunjangan).
- Penambahan diisi manual (default 0).

### 9.5 Pembulatan

- Perhitungan internal memakai nilai penuh (boleh pecahan).
- Tampilan layar dan PDF dibulatkan ke rupiah terdekat.
- Ekspor Excel menyimpan nilai penuh seperti Excel asli.

## 10. Aturan TL/PSW

Aplikasi memakai ambang menit yang bisa diatur. Default awal:

| Kode | Arti | Ambang | Bobot |
|---|---|---|---|
| TL1 | Terlambat ringan | >15–30 menit | 0,5% |
| TL2 | Terlambat sedang | >30–60 menit | 1% |
| TL3 | Terlambat berat | >60–90 menit | 1,25% |
| TL4 | Terlambat sangat berat | >90 menit | 1,5% |
| PSW1 | Pulang cepat | >15–60 menit | 0,5% |
| PSW4 | Pulang cepat berat / tidak absen pulang | >60 menit atau jam pulang kosong | 1,5% |
| TD | Tidak hadir tanpa keterangan | hari kerja tanpa catatan | 3% |

Catatan penting: rekap Oktober tidak selalu bisa diturunkan otomatis dari log mentah. Contoh Rudi (telat 38 dan 34 menit, tetapi TL2=2 dan TL4=1) dan Noviandini (tanpa catatan terlambat, tetapi TL1=2). Karena itu:

- Aplikasi memberi **usulan otomatis**, bukan keputusan final.
- Setiap hari bisa dikoreksi manual: status kehadiran dan tier TL/PSW.
- Angka rekap selalu dihitung dari koreksi terakhir.
- Ambang dan bobot bisa diubah di Pengaturan tanpa mengubah kode.

## 11. Model data

SQLite lokal.

**employees**
- id, nip, nama, golongan, eselon, jabatan_struktural, jabatan_fungsional, grade, aktif
- tarif_override (opsional, untuk kasus anomali seperti grade 8 dengan tarif grade 7)

**class_rates**
- grade, amount

**periods**
- id, tahun, bulan, nama_unit, status (`draft`/`final`), created_at

**attendance_days**
- id, period_id, employee_id, tanggal, hari
- jam_masuk, jam_pulang (teks HH:MM)
- catatan_masuk, catatan_keluar
- status: `hadir`, `dinas`, `ijin`, `cuti_tahunan`, `cuti_besar`, `cuti_sakit`, `cuti_alasan_penting`, `cuti_bersalin`, `cuti_diluar`, `td`, `kosong`
- tl_tier (0–4), psw_tier (0–4)
- menit_terlambat, menit_pulang_cepat
- is_override, catatan_operator

**period_employees**
- period_id, employee_id
- penambahan
- pot_skp, pot_hukuman, pot_cuti, pot_cpns, pot_tugas_belajar, pot_pembebasan_jft

**settings**
- key/value: tarif pajak per golongan, ambang TL/PSW, bobot TL/PSW, tarif TD, nama unit, pejabat penanda tangan

Data presensi mentah yang diimpor disimpan pada `attendance_days`; file asli tidak perlu disimpan.

## 12. Layar

1. **Periode** — daftar periode, buat periode baru, buka, hapus (dengan konfirmasi).
2. **Pegawai** — daftar pegawai, tambah/edit, impor dari Excel Rincian, validasi NIP dan grade.
3. **Impor Presensi** — pilih file `Rekap Presensi.xlsx`, pratinjau jumlah baris/pegawai, impor.
4. **Rekap Kehadiran** — tabel per pegawai; klik pegawai untuk melihat hari-hari; ubah status/tier; indikator hari yang perlu dicek.
5. **Potongan Tukin** — tabel 7 kategori + total; Kehadiran read-only hasil hitung; kategori lain editable.
6. **Rincian Tukin** — tabel lengkap seperti Excel; semua kolom hitung read-only; ekspor.
7. **Pengaturan** — tarif kelas, tarif pajak, ambang/bobot TL/PSW, data unit.

Header aplikasi selalu menampilkan periode aktif.

## 13. Impor presensi

- Format utama: `.xlsx` dengan sheet `Rekap Presensi` dan kolom A–P seperti file e-Office.
- Kelompokkan per `NIP/NIK` dan `Periode`.
- Abaikan baris yang bukan pegawai (header, total).
- Hari Dinas: status `dinas`, tidak dihitung terlambat/pulang cepat.
- Jam masuk/pulang kosong: status `kosong`, perlu dicek operator; jika ada jam masuk tetapi tidak ada jam pulang, usulkan PSW4.
- Hari kerja tanpa baris sama sekali: usulkan `td` hanya jika tidak ada keterangan dinas/cuti; operator harus mengonfirmasi.
- NIP yang belum ada di master: tampilkan daftar dan minta tambah/lewati.
- File yang sama diimpor ulang: tawarkan ganti data periode atau batalkan.

## 14. Ekspor

**Excel** — dua sheet utama:

- `rincian`: kolom A–P sama dengan file asli (No, NIP, Nama, Gol, Eselon, Jabatan Struktural, Jabatan Fungsional, Grade, Besar Tunjangan, Penambahan, Potongan, Jumlah Tunjangan, Tunjangan Pajak, Jumlah Kotor, Pajak, Jumlah Bersih).
- `potongan`: kolom A–O sama dengan file asli (7 kategori + Jumlah Potongan).

Format angka rupiah, lebar kolom, dan judul dibuat menyerupai file asli. Nama file: `Daftar Rincian Tukin <Bulan> <Tahun>.xlsx`.

**PDF/cetak** — pratinjau Rincian dan Potongan dengan kop unit, judul, periode, dan blok tanda tangan. Dicetak dari aplikasi; tanda tangan elektronik tetap dilakukan di e-Office.

## 15. Teknologi

- Electron + React + TypeScript + Vite.
- SQLite lokal (`better-sqlite3`; bila native build bermasalah, gunakan penyimpanan SQLite berbasis WASM dengan model data yang sama).
- Impor Excel: SheetJS (`xlsx`).
- Ekspor Excel: ExcelJS.
- PDF: `webContents.printToPDF` dari Electron, merender tampilan laporan HTML.
- Pengemasan: electron-builder, installer Windows.
- Tidak ada koneksi jaringan.

## 16. Validasi dan penanganan kesalahan

- NIP duplikat ditolak.
- Grade di luar 1–17 ditolak.
- Tarif kelas yang tidak ada ditandai dan tidak dihitung diam-diam.
- Total potongan tidak boleh melebihi besar tunjangan; aplikasi memotong ke batas dan menampilkan peringatan.
- Baris presensi tanpa NIP valid dilewati dengan ringkasan.
- Perubahan pada periode `final` memerlukan konfirmasi untuk membuka kembali.
- Sebelum ekspor, aplikasi menampilkan daftar pegawai yang datanya belum lengkap.
- Backup: menu ekspor/impor file database.

## 17. Yang diserahkan ke builder

- Struktur komponen dan state React.
- Skema SQLite final dan migrasi.
- Tata letak visual dan gaya.
- Cara parsing tanggal/jam yang tahan terhadap format e-Office.
- Mekanisme pemilihan file dan penyimpanan path.
- Detail format Excel (lebar kolom, border, format angka).
- Strategi pengujian otomatis untuk rumus.

## 18. Kriteria penerimaan

- `Rekap Presensi.xlsx` Oktober 2026 (2.905 baris, 76 pegawai) dapat diimpor tanpa error dan terkelompok dengan benar.
- Dengan input rekap yang sama dengan Excel Oktober, Potongan Kehadiran dan Rincian menghasilkan selisih ≤ Rp1 per pegawai.
- Operator dapat mengubah tier/status satu hari dan angka rekap/potongan langsung berubah.
- Data tersimpan setelah aplikasi ditutup dan dibuka lagi.
- Ekspor Excel menghasilkan kolom dan urutan yang sama dengan file asli.
- Cetak/PDF menampilkan Rincian dan Potongan dengan periode yang benar.
- Aplikasi berjalan tanpa internet.

## 19. Risiko dan pertanyaan terbuka

- **Ambang TL/PSW belum sepenuhnya terbukti.** Rekap Oktober tampaknya memiliki koreksi manual. Aplikasi mengatasinya dengan konfigurasi + override, tetapi perlu validasi operator pada beberapa bulan pertama.
- **Anomali data:** Imam Nurhidayat bergrade 8 tetapi tarif di Excel Rp3.915.950 (tarif grade 7). Aplikasi akan menandai ketidaksesuaian dan meminta konfirmasi, bukan menebak.
- **Cuti/ijin** tidak ada di file presensi mentah; operator perlu mengisinya manual pada layar Rekap.
- **Hari libur nasional** belum otomatis; operator perlu menandai agar tidak diusulkan sebagai TD.
