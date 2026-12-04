# Aplikasi Desktop Tukin — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun aplikasi desktop Windows satu pengguna untuk mengimpor presensi e-Office, mengoreksi rekap kehadiran, lalu menghitung dan mengekspor Rincian Tukin serta Potongan Tukin.

**Architecture:** Electron main process menangani file, database SQLite (sql.js), impor/ekspor Excel, dan cetak PDF. Renderer React menampilkan layar periode, pegawai, impor, rekap, potongan, dan rincian. Semua perhitungan murni berada di `src/core` agar bisa diuji tanpa Electron.

**Tech Stack:** Electron, React, TypeScript, Vite, Vitest, sql.js, SheetJS (`xlsx`), ExcelJS, electron-builder.

**Spec:** `docs/superpowers/specs/2026-12-02-tukin-desktop-design.md`

## Global Constraints

- Platform: Windows, satu pengguna, offline.
- Jam kantor: Senin–Kamis 08.00–16.30; Jumat 07.30–17.00 WIB.
- Pajak: golongan IV 15%, III 5%, II 0%, I 0%.
- Bobot potongan: TL1 0,5%; TL2 1%; TL3 1,25%; TL4 1,5%; PSW1 0,5%; PSW2 0%; PSW3 0%; PSW4 1,5%; TD 3%.
- Total potongan dibatasi sebesar besar tunjangan.
- Ekspor Excel memakai urutan kolom yang sama dengan `Daftar Rincian Tukin Bulan Oktober 2026.xlsx` (sheet `rincian` dan `potongan`).
- Tidak ada koneksi jaringan.

## Review Focus

- File presensi dengan NIP baru, baris total, atau tanggal kosong tidak boleh membuat impor gagal total.
- Hari Dinas dan hari tanpa jam pulang harus dibedakan dari tidak hadir (TD).
- Nilai desimal (mis. 804.151,25) tidak boleh berubah karena pembulatan saat ekspor Excel.
- Impor ulang file yang sama tidak boleh menggandakan data periode.
- Pegawai dengan grade di luar 1–17 atau tarif tidak dikenal harus ditandai, bukan dihitung diam-diam.

---

### Task 1: Scaffold dan inti perhitungan

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `.gitignore`
- Create: `src/core/calc.ts`
- Create: `tests/calc.test.ts`

**Interfaces:**
- Produces:
  - `type AttendanceCounts = { tl1: number; tl2: number; tl3: number; tl4: number; psw1: number; psw2: number; psw3: number; psw4: number; td: number }`
  - `type CalcConfig = { weights: AttendanceCounts; taxRates: Record<'I'|'II'|'III'|'IV', number> }`
  - `attendancePenalty(base: number, counts: AttendanceCounts, config: CalcConfig): number`
  - `taxRate(golongan: string, config: CalcConfig): number`
  - `computeRincian(input: { base: number; penambahan: number; potonganLain: number; counts: AttendanceCounts; golongan: string }, config: CalcConfig): { potonganKehadiran: number; totalPotongan: number; jumlahTunjangan: number; tunjanganPajak: number; jumlahKotor: number; pajak: number; jumlahBersih: number }`

- [ ] **Step 1: Tulis tes yang gagal**

```ts
import { describe, it, expect } from 'vitest';
import { attendancePenalty, taxRate, computeRincian, defaultConfig } from '../src/core/calc';

const counts = (p: Partial<Parameters<typeof attendancePenalty>[1]>) => ({
  tl1: 0, tl2: 0, tl3: 0, tl4: 0,
  psw1: 0, psw2: 0, psw3: 0, psw4: 0, td: 0, ...p,
});

describe('attendancePenalty', () => {
  it('Ani: TL2=1, PSW4=1 dari 9.896.000 = 247.400', () => {
    expect(attendancePenalty(9896000, counts({ tl2: 1, psw4: 1 }), defaultConfig)).toBe(247400);
  });
  it('Fadhl: TL1=1 TL2=8 TL3=4 TL4=3 PSW4=2 TD=1 dari 4.595.150 = 24%', () => {
    expect(attendancePenalty(4595150, counts({ tl1: 1, tl2: 8, tl3: 4, tl4: 3, psw4: 2, td: 1 }), defaultConfig)).toBeCloseTo(1102836, 5);
  });
  it('Reza: TL1=1 TL2=3 TL3=6 TL4=3 PSW4=1 TD=7 dari 3.915.950 = 38%', () => {
    expect(attendancePenalty(3915950, counts({ tl1: 1, tl2: 3, tl3: 6, tl4: 3, psw4: 1, td: 7 }), defaultConfig)).toBeCloseTo(1488061, 5);
  });
});

describe('taxRate', () => {
  it('golongan IV = 15%, III = 5%, II = 0%', () => {
    expect(taxRate('IV/c', defaultConfig)).toBe(0.15);
    expect(taxRate('III/d', defaultConfig)).toBe(0.05);
    expect(taxRate('II/a', defaultConfig)).toBe(0);
  });
});

describe('computeRincian', () => {
  it('Farid: base 19.280.000, tanpa potongan', () => {
    const r = computeRincian({ base: 19280000, penambahan: 0, potonganLain: 0, counts: counts({}), golongan: 'IV/c' }, defaultConfig);
    expect(r.totalPotongan).toBe(0);
    expect(r.jumlahTunjangan).toBe(19280000);
    expect(r.tunjanganPajak).toBeCloseTo(2892000, 5);
    expect(r.jumlahKotor).toBeCloseTo(22172000, 5);
    expect(r.pajak).toBeCloseTo(2892000, 5);
    expect(r.jumlahBersih).toBeCloseTo(19280000, 5);
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/calc.test.ts`
Expected: FAIL karena `src/core/calc.ts` belum ada.

- [ ] **Step 3: Implementasikan `src/core/calc.ts`**

```ts
export type AttendanceCounts = { tl1: number; tl2: number; tl3: number; tl4: number; psw1: number; psw2: number; psw3: number; psw4: number; td: number };
export type CalcConfig = { weights: AttendanceCounts; taxRates: Record<'I'|'II'|'III'|'IV', number> };
export const defaultConfig: CalcConfig = {
  weights: { tl1: 0.005, tl2: 0.01, tl3: 0.0125, tl4: 0.015, psw1: 0.005, psw2: 0, psw3: 0, psw4: 0.015, td: 0.03 },
  taxRates: { I: 0, II: 0, III: 0.05, IV: 0.15 },
};
export function attendancePenalty(base: number, c: AttendanceCounts, cfg: CalcConfig): number {
  const w = cfg.weights;
  const pct = w.tl1*c.tl1 + w.tl2*c.tl2 + w.tl3*c.tl3 + w.tl4*c.tl4 + w.psw1*c.psw1 + w.psw2*c.psw2 + w.psw3*c.psw3 + w.psw4*c.psw4 + w.td*c.td;
  return base * pct;
}
export function taxRate(golongan: string, cfg: CalcConfig): number {
  const roman = (golongan.trim().toUpperCase()[0] || 'I') as keyof CalcConfig['taxRates'];
  return cfg.taxRates[roman] ?? 0;
}
export function computeRincian(input, cfg) {
  const potonganKehadiran = attendancePenalty(input.base, input.counts, cfg);
  const totalPotongan = Math.min(input.potonganLain + potonganKehadiran, input.base);
  const jumlahTunjangan = Math.max(0, input.base + input.penambahan - totalPotongan);
  const rate = taxRate(input.golongan, cfg);
  const tunjanganPajak = jumlahTunjangan * rate;
  const jumlahKotor = jumlahTunjangan + tunjanganPajak;
  const pajak = jumlahTunjangan * rate;
  const jumlahBersih = jumlahKotor - pajak;
  return { potonganKehadiran, totalPotongan, jumlahTunjangan, tunjanganPajak, jumlahKotor, pajak, jumlahBersih };
}
```

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/calc.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git init
git add .
git commit -m "feat: scaffold app and tukin calculation core"
```

---

### Task 2: Parser presensi dan klasifikasi hari

**Files:**
- Create: `src/core/attendance.ts`
- Create: `tests/attendance.test.ts`

**Interfaces:**
- Produces:
  - `type RawAttendanceRow = { nip: string; nama: string; tanggal: string; jamMasuk: string | null; jamPulang: string | null; catatanMasuk: string; catatanKeluar: string; jamKerja: string }`
  - `parseAttendanceRows(rows: unknown[][]): RawAttendanceRow[]`
  - `classifyDay(row: RawAttendanceRow, officeHours?: OfficeHours): { status: DayStatus; lateMinutes: number | null; earlyMinutes: number | null; tlTier: 0|1|2|3|4; pswTier: 0|1|2|3|4 }`
  - `defaultOfficeHours: { startMonThu: 480; endMonThu: 990; startFri: 450; endFri: 1020; tolerance: 15 }`

- [ ] **Step 1: Tulis tes yang gagal**

```ts
import { describe, it, expect } from 'vitest';
import { parseAttendanceRows, classifyDay } from '../src/core/attendance';

const row = (over = {}) => ({
  nip: '197106241997031002', nama: 'Farid', tanggal: '2026-10-01',
  jamMasuk: '07:15', jamPulang: '16:45', catatanMasuk: '', catatanKeluar: '', jamKerja: '09:30', ...over,
});

describe('parseAttendanceRows', () => {
  it('melewati header dan baris tanpa NIP valid', () => {
    const rows = [['#','NIP/NIK','Nama'], [1,'197106241997031002','Farid'], [2,'x','Bukan']];
    expect(parseAttendanceRows(rows)).toHaveLength(1);
  });
});

describe('classifyDay', () => {
  it('07:15-16:45 tidak terlambat dan tidak pulang cepat', () => {
    const d = classifyDay(row());
    expect(d.tlTier).toBe(0);
    expect(d.pswTier).toBe(0);
  });
  it('Selasa 08:17 menghasilkan TL1', () => {
    const d = classifyDay(row({ tanggal: '2026-10-06', jamMasuk: '08:17' }));
    expect(d.lateMinutes).toBe(17);
    expect(d.tlTier).toBe(1);
  });
  it('Jumat 08:05 dihitung terlambat 35 menit (mulai 07.30)', () => {
    const d = classifyDay(row({ tanggal: '2026-10-02', jamMasuk: '08:05' }));
    expect(d.lateMinutes).toBe(35);
    expect(d.tlTier).toBe(2);
  });
  it('Dinas tidak dihitung terlambat', () => {
    const d = classifyDay(row({ catatanMasuk: 'Dinas', jamMasuk: null, jamPulang: null }));
    expect(d.status).toBe('dinas');
    expect(d.lateMinutes).toBeNull();
  });
  it('jam pulang kosong menghasilkan PSW4', () => {
    const d = classifyDay(row({ jamPulang: null }));
    expect(d.pswTier).toBe(4);
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/attendance.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementasikan `src/core/attendance.ts`**

Aturan: `parseTime` mendukung `HH:MM` dan `HH:MM:SS`; `Dinas` pada catatan masuk/keluar/jam kerja → status `dinas`; tanggal Jumat memakai jam 07.30–17.00; toleransi 15 menit; TL1 16–30, TL2 31–60, TL3 61–90, TL4 >90; PSW1 16–60, PSW4 >60 atau jam pulang kosong. Hari Sabtu/Minggu → status `libur`.

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/attendance.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/attendance.ts tests/attendance.test.ts
git commit -m "feat: parse e-office attendance and classify lateness"
```

---

### Task 3: Database dan repositori

**Files:**
- Create: `src/main/db.ts`
- Create: `src/main/repository.ts`
- Create: `tests/repository.test.ts`

**Interfaces:**
- Produces:
  - `createDatabase(filePath: string): Promise<Database>` (sql.js)
  - `migrate(db: Database): void`
  - `seedClassRates(db: Database): void`
  - `listPeriods(db): Period[]`, `createPeriod(db, {tahun,bulan,namaUnit}): Period`
  - `listEmployees(db): Employee[]`, `upsertEmployee(db, employee): void`
  - `saveAttendance(db, periodId, rows: AttendanceDay[]): void`
  - `loadAttendance(db, periodId): AttendanceDay[]`
  - `savePeriodEmployee(db, periodId, employeeId, values): void`
  - `loadPeriodEmployees(db, periodId): PeriodEmployee[]`
  - `getSettings(db): Settings`, `saveSettings(db, settings): void`

- [ ] **Step 1: Tulis tes yang gagal**

Tes membuat database in-memory (`createDatabase(':memory:')`), migrasi, menambah periode/pegawai, menyimpan presensi, lalu membacanya kembali dan memastikan jumlah serta nilai TL/PSW sama.

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/repository.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementasikan skema dan repositori**

Tabel: `employees`, `class_rates`, `periods`, `attendance_days`, `period_employees`, `settings`. Semua waktu disimpan sebagai teks ISO. `class_rates` di-seed dari Perpres 6/2024. `settings` menyimpan tarif pajak, bobot, ambang, nama unit.

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/repository.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/main/db.ts src/main/repository.ts tests/repository.test.ts
git commit -m "feat: persist periods, employees, attendance, and settings"
```

---

### Task 4: Electron shell, IPC, dan dialog file

**Files:**
- Create: `electron/main.ts`, `electron/preload.ts`
- Modify: `package.json` (main, scripts)
- Create: `src/vite-env.d.ts` (deklarasi `window.api`)

**Interfaces:**
- Produces `window.api`:
  - `openAttendanceFile(): Promise<{ path: string; rows: RawAttendanceRow[] }>`
  - `openEmployeeFile(): Promise<{ path: string; rows: EmployeeRow[] }>`
  - `saveExcel(defaultName: string, buffer: Uint8Array): Promise<string | null>`
  - `printPdf(html: string, defaultName: string): Promise<string | null>`
  - `dbQuery(action: string, payload?: unknown): Promise<unknown>`

- [ ] **Step 1: Implementasikan main process**

Membuat BrowserWindow, memuat Vite dev server saat development atau `dist/index.html` saat produksi. Handler IPC memakai `dialog.showOpenDialog`, `dialog.showSaveDialog`, SheetJS untuk membaca Excel, dan `webContents.printToPDF` untuk PDF. Database dibuka dari `app.getPath('userData')/tukin.sqlite`.

- [ ] **Step 2: Implementasikan preload dengan `contextBridge`**

Hanya mengekspos fungsi di atas, tanpa `ipcRenderer` mentah.

- [ ] **Step 3: Verifikasi build**

Run: `npm run build`
Expected: build renderer dan main selesai tanpa error TypeScript.

- [ ] **Step 4: Commit**

```bash
git add electron src/vite-env.d.ts package.json
git commit -m "feat: electron shell and secure ipc bridge"
```

---

### Task 5: UI shell, periode, dan pegawai

**Files:**
- Create: `src/main.tsx`, `src/App.tsx`, `src/styles.css`
- Create: `src/pages/PeriodsPage.tsx`, `src/pages/EmployeesPage.tsx`, `src/pages/SettingsPage.tsx`

**Interfaces:**
- `App` memegang `activePeriod` dan navigasi tab.
- `PeriodsPage` memanggil `window.api.dbQuery('periods:list' | 'periods:create')`.
- `EmployeesPage` menampilkan tabel, form tambah/edit, dan tombol impor dari Excel.

- [ ] **Step 1: Implementasikan shell**

Sidebar: Periode, Pegawai, Impor Presensi, Rekap Kehadiran, Potongan, Rincian, Pengaturan. Header menampilkan periode aktif.

- [ ] **Step 2: Implementasikan halaman Periode dan Pegawai**

Form pegawai: NIP, nama, golongan, eselon, jabatan struktural, jabatan fungsional, grade, tarif override opsional. Validasi NIP unik dan grade 1–17.

- [ ] **Step 3: Jalankan build**

Run: `npm run build`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src
git commit -m "feat: app shell, period and employee management"
```

---

### Task 6: Impor presensi dan layar rekap

**Files:**
- Create: `src/pages/ImportPage.tsx`, `src/pages/RecapPage.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- `ImportPage` memanggil `window.api.openAttendanceFile()`, menampilkan ringkasan (jumlah baris, pegawai, tanggal), lalu `dbQuery('attendance:import', { periodId, rows })`.
- `RecapPage` memuat `attendance:list`, menampilkan satu baris per pegawai dengan kolom TL1–TL4, PSW1–PSW4, TD, dan tombol "Periksa Hari".
- Editor hari: tanggal, jam masuk, jam pulang, status, TL tier, PSW tier, catatan; menyimpan lewat `attendance:updateDay`.

- [ ] **Step 1: Implementasikan impor**

Tampilkan pratinjau sebelum menyimpan. Impor ulang menawarkan "ganti data periode" atau "batal".

- [ ] **Step 2: Implementasikan rekap dan editor hari**

Angka rekap dihitung dari daftar hari (bukan disimpan terpisah). Hari yang perlu dicek ditandai: jam kosong, TD usulan, NIP tidak dikenal.

- [ ] **Step 3: Jalankan build dan tes**

Run: `npm run build && npx vitest run`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/pages/ImportPage.tsx src/pages/RecapPage.tsx src/App.tsx
git commit -m "feat: attendance import and editable recap"
```

---

### Task 7: Potongan dan Rincian

**Files:**
- Create: `src/pages/PotonganPage.tsx`, `src/pages/RincianPage.tsx`
- Create: `src/core/report.ts`
- Create: `tests/report.test.ts`

**Interfaces:**
- `buildRincianRows(employees, periodEmployees, attendance, config, classRates): RincianRow[]`
- `buildPotonganRows(...): PotonganRow[]`
- `RincianRow` memakai nama kolom: `no, nip, nama, gol, eselon, jabatanStruktural, jabatanFungsional, grade, besarTunjangan, penambahan, potongan, jumlahTunjangan, tunjanganPajak, jumlahKotor, pajak, jumlahBersih`.

- [ ] **Step 1: Tulis tes agregasi**

Tes dengan 2 pegawai memastikan urutan baris, total potongan per kategori, dan nilai rincian sama dengan `computeRincian`.

- [ ] **Step 2: Implementasikan `report.ts`**

Menggabungkan data pegawai, presensi, potongan lain, dan tarif. Jika tarif pegawai tidak ada, lemparkan error yang menyebut NIP (bukan menghasilkan 0).

- [ ] **Step 3: Implementasikan halaman Potongan dan Rincian**

Tabel dengan kolom persis seperti Excel. Potongan Kehadiran read-only. Kategori lain berupa input angka. Footer total.

- [ ] **Step 4: Jalankan tes dan build**

Run: `npx vitest run && npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/report.ts tests/report.test.ts src/pages/PotonganPage.tsx src/pages/RincianPage.tsx
git commit -m "feat: potongan and rincian reports"
```

---

### Task 8: Ekspor Excel dan cetak PDF

**Files:**
- Create: `src/main/exportExcel.ts`
- Create: `src/main/printReport.ts`
- Create: `tests/exportExcel.test.ts`

**Interfaces:**
- `buildRincianWorkbook(rows: RincianRow[], meta): Buffer`
- `buildPotonganWorkbook(rows: PotonganRow[], meta): Buffer`
- `buildReportHtml(kind: 'rincian'|'potongan', rows, meta): string`

- [ ] **Step 1: Tulis tes ekspor**

Tes memakai ExcelJS untuk membaca kembali buffer dan memastikan header kolom A–P sama, jumlah baris benar, dan nilai desimal tidak dibulatkan.

- [ ] **Step 2: Implementasikan ekspor Excel**

Dua sheet dengan judul, header, border, format angka `#,##0.00`, dan footer total. Nama file dari bulan/tahun.

- [ ] **Step 3: Implementasikan HTML cetak**

HTML mandiri dengan CSS cetak A4 landscape, kop unit, judul, periode, tabel, dan blok tanda tangan. `printToPDF` menyimpannya ke file pilihan pengguna.

- [ ] **Step 4: Jalankan tes dan build**

Run: `npx vitest run && npm run build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/main/exportExcel.ts src/main/printReport.ts tests/exportExcel.test.ts
git commit -m "feat: excel export and printable reports"
```

---

### Task 9: Validasi akhir dengan data Oktober

**Files:**
- Create: `scripts/verify-october.ts`
- Modify: `README.md`

- [ ] **Step 1: Tulis skrip verifikasi**

Skrip membaca `Daftar Rincian Tukin Bulan Oktober 2026.xlsx`, mengambil sheet `Rekapitulasi` dan `potongan`, lalu menghitung ulang dengan `computeRincian`. Bandingkan dengan kolom `rincian` dan laporkan selisih > Rp1.

- [ ] **Step 2: Jalankan skrip**

Run: `npx tsx scripts/verify-october.ts`
Expected: 75 baris cocok, 0 selisih > Rp1; satu baris (Imam) dilaporkan sebagai anomali tarif.

- [ ] **Step 3: Tulis README**

Cara install, menjalankan development, build installer, backup database, dan alur bulanan.

- [ ] **Step 4: Commit**

```bash
git add scripts/verify-october.ts README.md
git commit -m "test: verify october data and document usage"
```
