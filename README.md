# Dashboard Tukin

Aplikasi desktop Windows untuk menyusun **Daftar Rincian Tunjangan Kinerja** dan
**Daftar Potongan Tunjangan Kinerja** pegawai dari data presensi e-Office.
Dipakai satu pengguna, offline, tanpa server.

Dibangun untuk Pusat Data dan Informasi Pertanahan dan Tata Ruang, Kementerian
ATR/BPN.

## Yang bisa dilakukan

- Membuat periode bulanan dan menyimpan data per periode.
- Mengimpor `Rekap Presensi.xlsx` e-Office (2.900+ baris) tanpa mengetik jam
  masuk/pulang satu per satu.
- Menghitung usulan TL1–TL4, PSW1–PSW4, Dinas, Cuti, dan hari yang perlu dicek.
- Mengoreksi satu hari per pegawai; potongan langsung berubah.
- Mengisi potongan non-kehadiran (SKP, hukuman disiplin, cuti, CPNS, tugas
  belajar, pembebasan JFT) dan penambahan.
- Menghitung Rincian Tukin, termasuk pajak per golongan.
- Mengekspor Excel dan mencetak PDF dengan susunan kolom seperti file asli.
- Menyimpan cadangan database dan memulihkannya.

## Rumus yang dipakai

Potongan kehadiran:

```
0,5% × TL1 + 1% × TL2 + 1,25% × TL3 + 1,5% × TL4
+ 0,5% × PSW1 + 0% × PSW2 + 0% × PSW3 + 1,5% × PSW4
+ 3% × Tidak Hadir
```

Dikalikan besar tunjangan. Rumus ini sudah diuji terhadap 76 pegawai data
Oktober 2026 dengan selisih **Rp 0,00**.

Pajak:

| Golongan | Tarif |
|---|---|
| IV | 15% |
| III | 5% |
| II | 0% |
| I | 0% |

Perhitungan:

```
Jumlah Tunjangan = max(0, Besar Tunjangan + Penambahan − Total Potongan)
Tunjangan Pajak  = Jumlah Tunjangan × tarif
Jumlah Kotor     = Jumlah Tunjangan + Tunjangan Pajak
Pajak            = Jumlah Tunjangan × tarif
Jumlah Bersih    = Jumlah Kotor − Pajak
```

## Menjalankan

Prasyarat: Node.js 20 atau lebih baru, Windows 10/11.

```powershell
npm install
npm run dev
```

Build produksi:

```powershell
npm run build
npx electron .
```

Membuat installer Windows:

```powershell
npm run dist
```

Installer ada di folder `release/`.

## Alur bulanan

1. **Pegawai** — tambah pegawai, atau impor dari file Daftar Rincian bulan
   sebelumnya. Grade harus 1–17.
2. **Periode** — buat periode bulan baru. Data pegawai dan tarif disalin
   (snapshot) saat periode dibuat.
3. **Impor Presensi** — pilih `Rekap Presensi.xlsx`. Periksa ringkasan, lalu
   impor. Impor ulang akan mengganti data presensi periode itu.
4. **Rekap Kehadiran** — periksa pegawai yang ditandai kuning. Klik
   **Periksa hari** untuk mengubah status atau tier. Hari tanpa catatan
   ditandai *Belum ada catatan*, bukan otomatis TD.
5. **Potongan Tukin** — isi potongan non-kehadiran bila ada. Kehadiran
   dihitung otomatis.
6. **Rincian Tukin** — periksa total, lalu **Ekspor Excel** atau **Cetak PDF**.
7. Lanjutkan proses ND dan tanda tangan elektronik di e-Office seperti biasa.

## Catatan penting

- **Hari libur** diatur di halaman Impor Presensi. Setelah menambah hari libur,
  impor ulang presensi agar hari itu tidak diusulkan sebagai TD.
- **NIP di luar master** dilewati dan ditampilkan pada hasil impor. File
  presensi e-Office bisa memuat pegawai unit lain.
- **Koreksi manual** memang diperlukan. Rekap Oktober 2026 menunjukkan beberapa
  penyesuaian yang tidak bisa diturunkan langsung dari log mentah (mis. Rudi
  Firman: telat 38 dan 34 menit, tetapi rekap mencatat TL2=2 dan TL4=1).
  Aplikasi memberi usulan otomatis, operator memegang keputusan akhir.
- **Tarif anomali** ditandai di halaman Rincian. Contoh: Imam Nurhidayat
  bergrade 8 tetapi Excel memakai tarif grade 7. Gunakan kolom **Tarif
  override** pada data pegawai bila memang disengaja.
- **Data tersimpan** di `%APPDATA%\dashboard-tukin\tukin.sqlite`. Gunakan
  **Pengaturan → Simpan cadangan** secara berkala.

## Verifikasi

```powershell
npm test
npx tsx scripts/verify-october.ts
```

`verify-october.ts` membaca file Excel Oktober 2026 di folder proyek,
menghitung ulang 76 pegawai, dan membandingkan 532 nilai dengan file asli.
Keluaran yang benar:

```
Selisih terbesar     : Rp 0.00
Selisih > Rp 1       : 0
LULUS — perhitungan aplikasi sama dengan Excel Oktober 2026.
```

## Struktur proyek

```
electron/            main process dan preload (IPC aman)
src/core/            perhitungan murni, parser presensi, laporan
src/main/            database SQLite, repositori, impor/ekspor Excel, PDF
src/pages/           layar React
src/components.tsx   komponen bersama
tests/               tes Vitest
scripts/             verifikasi data Oktober
docs/superpowers/    spesifikasi dan rencana implementasi
```

## Teknologi

Electron, React, TypeScript, Vite, sql.js (SQLite WASM), SheetJS, ExcelJS,
Vitest, electron-builder.
