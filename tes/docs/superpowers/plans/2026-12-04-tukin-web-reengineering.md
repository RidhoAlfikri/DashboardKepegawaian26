# Dashboard Tukin — Reengineering ke Node.js + Vanilla JS — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mengubah aplikasi desktop Electron/React menjadi aplikasi web lokal (Node.js backend + Vanilla JS frontend + npm + SQLite) tanpa mengubah hasil perhitungan Tukin yang sudah teruji (selisih Rp 0,00 terhadap Excel Oktober 2026).

**Architecture:** Aplikasi web lokal yang diakses di `http://localhost:3000` dan dijalankan dengan `npm start`. Backend Node.js (Fastify) menyajikan REST API dan file statis. Logika bisnis murni di `src/core/` dipertahankan (TypeScript, sudah teruji). Lapisan database memakai `node:sqlite` bawaan Node. Frontend adalah HTML + Vanilla JS (ES Modules) tanpa build step. Electron, React, IPC, dan dialog native **dihapus sepenuhnya**, diganti dengan HTTP: upload file lewat `<input type="file">`, unduh Excel lewat respons biner, dan PDF lewat halaman cetak browser. Pada akhir pengerjaan folder hanya berisi kode arsitektur baru (ditambah `src/core/` yang dipakai).

**Tech Stack:** Node.js 24 LTS, Fastify, `@fastify/static`, `@fastify/multipart`, `node:sqlite` (bawaan), TypeScript (hanya untuk core + server, dijalankan via `tsx`), Vitest, SheetJS (`xlsx`), ExcelJS. Frontend: HTML + CSS + ES Modules (tanpa framework, tanpa bundler).

**Spec:** `docs/reengineering/CODEBASE_REENGINEERING_ASSESSMENT.md` dan `docs/superpowers/specs/2026-12-02-tukin-desktop-design.md`

## Keputusan yang Menggantikan Sebagian Assessment

Bagian assessment menulis "JavaScript + JSDoc" dan "Node native test runner". Plan ini sengaja menyimpang pada dua hal, demi menurunkan risiko:

1. **`src/core/` tetap TypeScript dan tetap diuji dengan Vitest.** File ini adalah aset paling bernilai (rumus terverifikasi Rp 0,00). Menerjemahkannya ke JS murni hanya menambah risiko regresi tanpa manfaat. Server juga TypeScript dan dijalankan dengan `tsx` (sudah ada di devDependencies).
2. **Frontend benar-benar Vanilla JS tanpa build.** Ini yang dimaksud "vanilla" pada permintaan.

Database memakai `node:sqlite` bawaan Node 24 sehingga **tidak ada dependensi native yang perlu dikompilasi** (menghindari masalah build `better-sqlite3` di Windows).

## Global Constraints

- Jam kantor: Senin–Kamis 08.00–16.30; Jumat 07.30–17.00 WIB; toleransi 15 menit.
- Pajak: golongan IV 15%, III 5%, II 0%, I 0%.
- Bobot potongan: TL1 0,5%; TL2 1%; TL3 1,25%; TL4 1,5%; PSW1 0,5%; PSW2 0%; PSW3 0%; PSW4 1,5%; TD 3%.
- Total potongan = `min(potonganLain + potonganKehadiran, base)`; jumlah tunjangan = `max(0, base + penambahan − totalPotongan)`.
- Tarif kelas mengikuti Perpres 6/2024 (grade 1–17) seperti di `src/core/calc.ts`.
- Ekspor Excel memakai urutan kolom yang sama dengan `Daftar Rincian Tukin Bulan Oktober 2026.xlsx` (sheet `rincian` dan `potongan`).
- Aplikasi diakses lewat browser di `http://localhost:3000` dan dijalankan dengan `npm start`.
- Aplikasi berjalan lokal/offline, satu pengguna; server hanya mendengarkan `127.0.0.1` secara default.
- Database file default: `data/tukin.sqlite` (dapat dioverride lewat env `TUKIN_DB`).
- Folder akhir hanya berisi kode arsitektur baru: `server/`, `web/`, `src/core/` (dipakai ulang), `tests/`, `scripts/`, `docs/`, `data/`. Tidak ada Electron, React, Vite, `sql.js`, atau artefak build lama.
- Semua angka desimal disimpan penuh; pembulatan hanya untuk tampilan/PDF, bukan untuk Excel.

## Review Focus

- Impor file presensi dengan NIP baru, baris total, atau tanggal kosong tidak boleh menggagalkan seluruh impor.
- Hari Dinas dan hari tanpa jam pulang harus dibedakan dari tidak hadir (TD).
- Nilai desimal (mis. 804.151,25) tidak boleh berubah karena pembulatan saat ekspor Excel.
- Impor ulang file yang sama tidak boleh menggandakan data periode.
- Pegawai dengan grade di luar 1–17 atau tarif tak dikenal harus ditandai, bukan dihitung diam-diam.
- Endpoint yang menerima file tidak boleh mempercayai `Content-Type`; parsing harus toleran terhadap format e-Office.
- Server yang dijalankan tanpa `TUKIN_DB` harus membuat folder `data/` dan file DB secara otomatis.
- Upload backup harus menolak file yang bukan database SQLite yang valid, tanpa merusak DB yang sedang berjalan.

---

### Task 1: Clean slate — hapus arsitektur lama, siapkan struktur baru

**Files:**
- Delete: `electron/`, `src/pages/`, `src/components.tsx`, `src/App.tsx`, `src/main.tsx`, `src/api.ts`, `src/vite-env.d.ts`, `src/main/db.ts`, `src/main/repository.ts`, `index.html` (root), `vite.config.ts`, `tsconfig.electron.json`, `dist/`, `dist-electron/`, `release/`
- Move: `src/main/excelImport.ts` → `server/excel/import.ts`; `src/main/exportExcel.ts` → `server/excel/export.ts`; `src/main/printReport.ts` → `server/excel/printReport.ts`
- Keep (dipakai ulang): `src/core/**` (tidak diubah), `src/main/report.ts` bila ada, `tests/*.test.ts` (tes core) → `tests/core/`, `scripts/verify-october.ts`, `docs/`
- Rewrite: `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`
- Create: `server/`, `web/`, `data/.gitkeep`

**Interfaces:**
- Produces: struktur folder bersih + skrip `npm start`/`npm run dev`/`npm test` sebagai pintu masuk semua task berikutnya.
- Menjaga: isi `src/core/*` **byte-identik** (tidak boleh diubah).

- [ ] **Step 1: Catat baseline yang harus tetap hijau (sebelum menghapus apa pun)**

Run: `npm test` dan `npm run verify:october`
Expected: semua tes lulus dan `verify-october` mencetak `LULUS — perhitungan aplikasi sama dengan Excel Oktober 2026.` Simpan output sebagai pembanding permanen (tempel di catatan task).

- [ ] **Step 2: Hapus arsitektur lama yang tidak dipakai**

Hapus file/folder pada daftar **Delete** di atas. Ini menghapus Electron main/preload, seluruh layar React, entry renderer, konfigurasi Vite renderer/Electron, serta artefak `dist/`, `dist-electron/`, dan `release/`.

- [ ] **Step 3: Pindahkan modul yang dipakai ulang ke `server/excel/`**

Pindahkan `excelImport.ts`, `exportExcel.ts`, `printReport.ts`. Sesuaikan import internal:
- `import { classRates } from '../core/calc'` → `'../../src/core/calc'`
- `import type { AttendanceInput } from './repository'` → `'../repository'` (dibuat pada Task 3; karena `import type`, tidak dieksekusi saat runtime)
- `import type { ... } from '../core/types'` → `'../../src/core/types'`

Bila `src/main/report.ts` ada dan masih dipakai, pindahkan ke `src/core/report.ts` dan perbarui import; bila tidak, hapus.

Perbarui juga `scripts/verify-october.ts` agar tetap bisa dijalankan:
- `import { buildAttendanceImport, readAttendanceFile } from '../src/main/excelImport'` → `'../server/excel/import'`.
- Ganti `__dirname` (tidak tersedia di ESM karena `"type": "module"`) dengan `import.meta.dirname` (Node ≥ 20.11), atau `path.dirname(fileURLToPath(import.meta.url))`.

- [ ] **Step 4: Kelompokkan tes dan perbarui `vitest.config.ts`**

- **Pindah ke `tests/core/`** (uji logika murni, path import jadi `../../src/core/...`): `calc.test.ts`, `attendance.test.ts`, `report.test.ts`.
- **Pindah ke `tests/server/`** (uji modul yang dipindah): `exportExcel.test.ts` → import `../../server/excel/export`.
- **Hapus** `repository.test.ts` dan `integration.test.ts` — keduanya mengimpor `src/main/db` dan `src/main/repository` (sql.js) yang sudah dihapus. Penggantinya: `tests/server/repository.test.ts` (Task 3–4) dan verifikasi paritas di Task 16.

`vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
```

- [ ] **Step 5: Tulis ulang `package.json` hanya dengan dependensi baru**

```json
{
  "name": "dashboard-tukin",
  "version": "2.0.0",
  "description": "Aplikasi web lokal perhitungan Tunjangan Kinerja ATR/BPN",
  "type": "module",
  "engines": { "node": ">=24.0.0" },
  "scripts": {
    "start": "tsx server/index.ts",
    "dev": "tsx watch server/index.ts",
    "test": "vitest run",
    "verify:october": "tsx scripts/verify-october.ts",
    "db:reset": "node -e \"require('node:fs').rmSync('data/tukin.sqlite',{force:true})\""
  },
  "dependencies": {
    "@fastify/multipart": "^9.0.0",
    "@fastify/static": "^8.0.0",
    "exceljs": "^4.4.0",
    "fastify": "^5.0.0",
    "xlsx": "^0.18.5"
  },
  "devDependencies": {
    "@types/node": "^22.10.0",
    "tsx": "^4.19.2",
    "typescript": "^5.7.2",
    "vitest": "^2.1.8"
  }
}
```

Catat: `react`, `react-dom`, `electron`, `electron-builder`, `vite`, `@vitejs/plugin-react`, `sql.js`, `concurrently`, `wait-on` **tidak lagi ada**.

- [ ] **Step 6: Tulis ulang `tsconfig.json`**

Target kan `src/core` + `server` + `scripts`; `module: "NodeNext"`, `moduleResolution: "NodeNext"`, `strict: true`, `verbatimModuleSyntax: true`, `skipLibCheck: true`, `types: ["node"]`. Jangan sertakan `web/` (itu JS murni).

- [ ] **Step 7: Rewrite `.gitignore` dan buat `data/.gitkeep`**

`.gitignore`: `node_modules/`, `data/*.sqlite`, `dist/`, `*.log`, `.DS_Store`.

- [ ] **Step 8: Install ulang dependensi bersih**

Run: `Remove-Item -Recurse -Force node_modules, package-lock.json` lalu `npm install`
Expected: install sukses tanpa Electron/Vite.

- [ ] **Step 9: Verifikasi baseline pasca-cleanup**

Run: `npm test`
Expected: semua tes core di `tests/core/` lulus (tidak ada tes Electron/React yang tersisa).

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "chore!: clean slate — hapus Electron/React, siapkan struktur web (server, web, data)"
```

---

### Task 2: Lapisan database `node:sqlite`

**Files:**
- Create: `server/db.ts`
- Test: `tests/server/db.test.ts`

**Interfaces:**
- Produces:
  - `openDatabase(filePath: string): DatabaseSync` — membuka/membuat DB, mengaktifkan `PRAGMA foreign_keys`, menjalankan `migrate` bila tabel belum ada.
  - `migrate(db: DatabaseSync): void` — DDL identik dengan `src/main/db.ts` (tabel `employees`, `class_rates`, `periods`, `period_employees`, `attendance_days`, `period_holidays`, `settings`, plus index).
  - `closeDatabase(db: DatabaseSync): void`

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// tests/server/db.test.ts
import { describe, it, expect } from 'vitest';
import { openDatabase, migrate } from '../../server/db';

describe('database', () => {
  it('membuat semua tabel yang dibutuhkan', () => {
    const db = openDatabase(':memory:');
    const rows = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[];
    const names = rows.map((r) => r.name);
    for (const t of ['employees','class_rates','periods','period_employees','attendance_days','period_holidays','settings']) {
      expect(names).toContain(t);
    }
  });
  it('foreign_keys aktif', () => {
    const db = openDatabase(':memory:');
    expect((db.prepare('PRAGMA foreign_keys').get() as any).foreign_keys).toBe(1);
  });
  it('migrate idempoten', () => {
    const db = openDatabase(':memory:');
    expect(() => migrate(db)).not.toThrow();
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/server/db.test.ts`
Expected: FAIL karena `server/db.ts` belum ada.

- [ ] **Step 3: Implementasi `server/db.ts`**

Gunakan `import { DatabaseSync } from 'node:sqlite'` dan `node:fs`/`node:path`. Pindahkan string DDL dari `src/main/db.ts` apa adanya ke `migrate()`. `openDatabase` membuat direktori induk bila perlu (kecuali `:memory:`).

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/server/db.test.ts`
Expected: PASS (3 tes).

- [ ] **Step 5: Commit**

```bash
git add server/db.ts tests/server/db.test.ts
git commit -m "feat: lapisan SQLite node:sqlite dengan skema identik"
```

---

### Task 3: Port repository — employees, periods, period_employees

**Files:**
- Create: `server/repository.ts`
- Test: `tests/server/repository.test.ts`

**Interfaces:**
- Consumes: fungsi dari `server/db.ts`.
- Produces (tipe dari `src/core/types.ts`):
  - `seedClassRates(db: DatabaseSync): void`
  - `listClassRates(db): Record<number, number>` / `upsertClassRate(db, grade: number, amount: number): void`
  - `listEmployees(db, includeInactive?: boolean): Employee[]` / `getEmployee(db, id)` / `getEmployeeByNip(db, nip)` / `upsertEmployee(db, input: EmployeeInput): number` / `deleteEmployee(db, id): void`
  - `listPeriods(db): Period[]` / `getPeriod(db, id)` / `createPeriod(db, {tahun,bulan,namaUnit}): Period` / `updatePeriodStatus(db, id, status)` / `deletePeriod(db, id): void` / `snapshotEmployees(db, periodId): number`
  - `listPeriodEmployees(db, periodId): PeriodEmployee[]` / `updatePeriodEmployee(db, id, patch: PeriodEmployeePatch): void`
  - Re-export `defaultSettings` dari `src/core/settings.ts`.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// tests/server/repository.test.ts
import { describe, it, expect } from 'vitest';
import { openDatabase } from '../../server/db';
import { seedClassRates, upsertEmployee, listEmployees, createPeriod, snapshotEmployees, listPeriodEmployees } from '../../server/repository';

const emp = (nip: string, grade: number) => ({
  nip, nama: `Pegawai ${nip}`, gol: 'III/a', eselon: '', jabatanStruktural: '',
  jabatanFungsional: '', grade, tarifOverride: null, aktif: true,
});

describe('repository employees/periods', () => {
  it('seed class rates berisi grade 1..17', () => {
    const db = openDatabase(':memory:');
    seedClassRates(db);
    const rates = db.prepare('SELECT COUNT(*) c FROM class_rates').get() as any;
    expect(Number(rates.c)).toBe(17);
  });
  it('upsert lalu list employee', () => {
    const db = openDatabase(':memory:');
    const id = upsertEmployee(db, emp('199001012020011001', 8));
    expect(id).toBeGreaterThan(0);
    expect(listEmployees(db)).toHaveLength(1);
  });
  it('createPeriod menyalin pegawai aktif (snapshot)', () => {
    const db = openDatabase(':memory:');
    seedClassRates(db);
    upsertEmployee(db, emp('199001012020011001', 8));
    upsertEmployee(db, emp('199001012020011002', 9));
    const p = createPeriod(db, { tahun: 2026, bulan: 10, namaUnit: 'Pusdatin' });
    expect(listPeriodEmployees(db, p.id)).toHaveLength(2);
  });
  it('snapshot tidak menggandakan pegawai', () => {
    const db = openDatabase(':memory:');
    seedClassRates(db);
    upsertEmployee(db, emp('199001012020011001', 8));
    const p = createPeriod(db, { tahun: 2026, bulan: 10, namaUnit: 'X' });
    expect(snapshotEmployees(db, p.id)).toBe(0);
    expect(listPeriodEmployees(db, p.id)).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/server/repository.test.ts`
Expected: FAIL (modul belum ada).

- [ ] **Step 3: Implementasi**

Port 1:1 dari `src/main/repository.ts`. Perbedaan API:
- `db.prepare(sql).all(...params)` menggantikan helper `all()`.
- `db.prepare(sql).run(...params)` mengembalikan `{ lastInsertRowid }`; bungkus dengan `Number(...)`.
- `db.exec(sql)` untuk multi-statement.

Pertahankan SQL, nama kolom snake_case, dan pemetaan ke camelCase persis seperti aslinya.

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/server/repository.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/repository.ts tests/server/repository.test.ts
git commit -m "feat: port repository employees/periods ke node:sqlite"
```

---

### Task 4: Repository — attendance, holidays, settings

**Files:**
- Modify: `server/repository.ts`
- Test: `tests/server/repository.test.ts` (tambahkan blok)

**Interfaces:**
- Produces:
  - `listAttendance(db, periodId): AttendanceDay[]` / `insertAttendance(db, day: AttendanceInput): number` / `replaceAttendance(db, periodId, days): number` / `updateAttendanceDay(db, id, patch): void`
  - `listHolidays(db, periodId): Holiday[]` / `addHoliday(db, periodId, tanggal, keterangan): void` / `removeHoliday(db, periodId, tanggal): void`
  - `getSettings(db): Settings` / `saveSettings(db, settings: Settings): void`

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// tambahkan di tests/server/repository.test.ts
import { listAttendance, replaceAttendance, updateAttendanceDay, listHolidays, addHoliday, getSettings, saveSettings } from '../../server/repository';
import { defaultSettings } from '../../src/core/settings';

describe('repository attendance/holidays/settings', () => {
  it('replaceAttendance mengganti, bukan menggandakan', () => {
    const db = openDatabase(':memory:');
    seedClassRates(db);
    const id = upsertEmployee(db, emp('199001012020011001', 8));
    const p = createPeriod(db, { tahun: 2026, bulan: 10, namaUnit: 'X' });
    const day = { periodId: p.id, employeeId: id, tanggal: '2026-10-01', status: 'hadir' as const,
      jamMasuk: '08:05', jamPulang: '16:30', catatanMasuk: '', catatanKeluar: '',
      tlTier: 0 as const, pswTier: 0 as const, menitTerlambat: 0, menitPulangCepat: 0,
      isOverride: false, needsReview: false, catatanOperator: '' };
    replaceAttendance(db, p.id, [day]);
    replaceAttendance(db, p.id, [day]);
    expect(listAttendance(db, p.id)).toHaveLength(1);
  });
  it('updateAttendanceDay menandai is_override', () => {
    const db = openDatabase(':memory:');
    seedClassRates(db);
    const id = upsertEmployee(db, emp('199001012020011001', 8));
    const p = createPeriod(db, { tahun: 2026, bulan: 10, namaUnit: 'X' });
    replaceAttendance(db, p.id, [{ periodId: p.id, employeeId: id, tanggal: '2026-10-02', status: 'hadir',
      jamMasuk: '08:00', jamPulang: '16:30', catatanMasuk: '', catatanKeluar: '', tlTier: 0, pswTier: 0,
      menitTerlambat: 0, menitPulangCepat: 0, isOverride: false, needsReview: false, catatanOperator: '' } as any]);
    const row = listAttendance(db, p.id)[0];
    updateAttendanceDay(db, row.id, { status: 'dinas' });
    expect(listAttendance(db, p.id)[0].isOverride).toBe(true);
  });
  it('settings round-trip', () => {
    const db = openDatabase(':memory:');
    saveSettings(db, { ...defaultSettings, namaUnit: 'Pusdatin' });
    expect(getSettings(db).namaUnit).toBe('Pusdatin');
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/server/repository.test.ts`
Expected: FAIL (fungsi belum di-export).

- [ ] **Step 3: Implementasi**

Port dari `src/main/repository.ts` (bagian attendance, holidays, settings). Pertahankan `ON CONFLICT(period_id, employee_id, tanggal) DO UPDATE`, `is_override = 1`, dan `JSON.parse/stringify` nilai settings.

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/server/repository.test.ts`
Expected: PASS (semua blok).

- [ ] **Step 5: Commit**

```bash
git add server/repository.ts tests/server/repository.test.ts
git commit -m "feat: port repository attendance/holidays/settings"
```

---

### Task 5: Kerangka HTTP server (Fastify) + route bootstrap

**Files:**
- Create: `server/app.ts`, `server/index.ts`
- Test: `tests/server/app.test.ts`

**Interfaces:**
- Produces:
  - `buildApp(opts: { dbPath: string }): Promise<FastifyInstance>` — mendaftarkan plugin statis (`web/`), multipart, error handler JSON `{ error: string }`, dan route `/api/*`.
  - `server/index.ts` — membaca `process.env.TUKIN_DB ?? 'data/tukin.sqlite'`, `await buildApp(...)`, `listen({ host: '127.0.0.1', port: 3000 })`.
  - `GET /api/bootstrap` → `{ employees, periods, settings, classRates }`.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// tests/server/app.test.ts
import { describe, it, expect } from 'vitest';
import { buildApp } from '../../server/app';

describe('GET /api/bootstrap', () => {
  it('mengembalikan bentuk bootstrap', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const res = await app.inject({ method: 'GET', url: '/api/bootstrap' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toHaveProperty('employees');
    expect(body).toHaveProperty('periods');
    expect(body).toHaveProperty('settings');
    expect(body).toHaveProperty('classRates');
    await app.close();
  });
  it('error handler mengembalikan JSON', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const res = await app.inject({ method: 'GET', url: '/api/does-not-exist' });
    expect(res.statusCode).toBe(404);
    await app.close();
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/server/app.test.ts`
Expected: FAIL (modul belum ada).

- [ ] **Step 3: Implementasi**

`buildApp` membuka DB via `openDatabase(dbPath)`, menyimpan di instance (`app.decorate('db', db)` atau closure), mendaftarkan `@fastify/static` root `web/` (prefix `/`), `@fastify/multipart`, dan `setErrorHandler` yang mengembalikan `{ error: err.message }` dengan status 400/500. Daftarkan route bootstrap.

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/server/app.test.ts`
Expected: PASS.

- [ ] **Step 5: Smoke manual**

Run: `npm run dev` lalu buka `http://127.0.0.1:3000/api/bootstrap`
Expected: JSON valid, aplikasi tidak crash.

- [ ] **Step 6: Commit**

```bash
git add server/app.ts server/index.ts tests/server/app.test.ts
git commit -m "feat: kerangka Fastify + route bootstrap"
```

---

### Task 6: Route employees

**Files:**
- Create: `server/routes/employees.ts`
- Modify: `server/app.ts`
- Test: `tests/server/routes.employees.test.ts`

**Interfaces:**
- Consumes: `upsertEmployee`, `deleteEmployee`, `listEmployees` dari `server/repository.ts`.
- Produces endpoint:
  - `POST /api/employees` body `EmployeeInput` → `{ id: number }`
  - `DELETE /api/employees/:id` → `{ ok: true }`
  - `POST /api/employees/import` body `{ employees: ImportedEmployee[] }` → `{ added, updated }`

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// tests/server/routes.employees.test.ts
import { describe, it, expect } from 'vitest';
import { buildApp } from '../../server/app';
import { listEmployees } from '../../server/repository';

const emp = { nip: '199001012020011001', nama: 'Budi', gol: 'III/a', eselon: '', jabatanStruktural: '',
  jabatanFungsional: '', grade: 8, tarifOverride: null, aktif: true };

describe('routes employees', () => {
  it('POST membuat pegawai', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const res = await app.inject({ method: 'POST', url: '/api/employees', payload: emp });
    expect(res.statusCode).toBe(200);
    expect(res.json().id).toBeGreaterThan(0);
    await app.close();
  });
  it('import menghitung added', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const res = await app.inject({ method: 'POST', url: '/api/employees/import', payload: { employees: [emp] } });
    expect(res.json()).toEqual({ added: 1, updated: 0 });
    await app.close();
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/server/routes.employees.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementasi route + daftarkan di `buildApp`**

Port logika `case 'employees:save' | 'employees:delete' | 'employees:import'` dari `electron/main.ts`.

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/server/routes.employees.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/routes/employees.ts server/app.ts tests/server/routes.employees.test.ts
git commit -m "feat: route employees"
```

---

### Task 7: Route periods

**Files:**
- Create: `server/routes/periods.ts`
- Modify: `server/app.ts`
- Test: `tests/server/routes.periods.test.ts`

**Interfaces:**
- Produces endpoint:
  - `POST /api/periods` body `{ tahun, bulan, namaUnit }` → `Period`
  - `DELETE /api/periods/:id` → `{ ok: true }`
  - `PATCH /api/periods/:id/status` body `{ status: 'draft'|'final' }` → `{ ok: true }`
  - `POST /api/periods/:id/snapshot` → `{ inserted: number }`
  - `GET /api/periods/:id` → `{ period, employees, attendance, holidays }`

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// tests/server/routes.periods.test.ts
import { describe, it, expect } from 'vitest';
import { buildApp } from '../../server/app';

describe('routes periods', () => {
  it('create lalu detail', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const created = await app.inject({ method: 'POST', url: '/api/periods', payload: { tahun: 2026, bulan: 10, namaUnit: 'Pusdatin' } });
    const period = created.json();
    const detail = await app.inject({ method: 'GET', url: `/api/periods/${period.id}` });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().period.id).toBe(period.id);
    expect(Array.isArray(detail.json().attendance)).toBe(true);
    await app.close();
  });
  it('detail periode tidak ada -> 404', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const res = await app.inject({ method: 'GET', url: '/api/periods/9999' });
    expect(res.statusCode).toBe(404);
    await app.close();
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/server/routes.periods.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementasi + daftarkan**

Port `case 'periods:*'` dan `case 'period:detail'`. `GET` detail mengembalikan 404 bila periode tidak ada.

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/server/routes.periods.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/routes/periods.ts server/app.ts tests/server/routes.periods.test.ts
git commit -m "feat: route periods"
```

---

### Task 8: Route period-employee, attendance, holidays

**Files:**
- Create: `server/routes/attendance.ts`
- Modify: `server/app.ts`
- Test: `tests/server/routes.attendance.test.ts`

**Interfaces:**
- Produces endpoint:
  - `PATCH /api/period-employees/:id` body `{ patch: PeriodEmployeePatch }` → `{ ok: true }`
  - `PATCH /api/attendance/:id` body `{ patch }` → `{ ok: true }`
  - `POST /api/periods/:id/holidays` body `{ tanggal, keterangan }` → `{ ok: true }`
  - `DELETE /api/periods/:id/holidays/:tanggal` → `{ ok: true }`

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// tests/server/routes.attendance.test.ts
import { describe, it, expect } from 'vitest';
import { buildApp } from '../../server/app';

describe('routes attendance/holidays', () => {
  it('tambah lalu hapus hari libur', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const p = (await app.inject({ method: 'POST', url: '/api/periods', payload: { tahun: 2026, bulan: 10, namaUnit: 'X' } })).json();
    await app.inject({ method: 'POST', url: `/api/periods/${p.id}/holidays`, payload: { tanggal: '2026-10-01', keterangan: 'Libur' } });
    const detail = await app.inject({ method: 'GET', url: `/api/periods/${p.id}` });
    expect(detail.json().holidays).toHaveLength(1);
    await app.inject({ method: 'DELETE', url: `/api/periods/${p.id}/holidays/2026-10-01` });
    const after = await app.inject({ method: 'GET', url: `/api/periods/${p.id}` });
    expect(after.json().holidays).toHaveLength(0);
    await app.close();
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/server/routes.attendance.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementasi + daftarkan**

Port `case 'periodEmployee:update'`, `case 'attendance:update'`, `case 'holidays:add'`, `case 'holidays:remove'`.

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/server/routes.attendance.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/routes/attendance.ts server/app.ts tests/server/routes.attendance.test.ts
git commit -m "feat: route period-employee, attendance, holidays"
```

---

### Task 9: Route settings dan class rates

**Files:**
- Create: `server/routes/settings.ts`
- Modify: `server/app.ts`
- Test: `tests/server/routes.settings.test.ts`

**Interfaces:**
- Produces endpoint:
  - `PUT /api/settings` body `Settings` → `{ ok: true }`
  - `PATCH /api/class-rates/:grade` body `{ amount: number }` → `{ ok: true }`

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// tests/server/routes.settings.test.ts
import { describe, it, expect } from 'vitest';
import { buildApp } from '../../server/app';
import { defaultSettings } from '../../src/core/settings';

describe('routes settings', () => {
  it('simpan settings lalu terbaca di bootstrap', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    await app.inject({ method: 'PUT', url: '/api/settings', payload: { ...defaultSettings, namaUnit: 'Pusdatin' } });
    const boot = await app.inject({ method: 'GET', url: '/api/bootstrap' });
    expect(boot.json().settings.namaUnit).toBe('Pusdatin');
    await app.close();
  });
  it('update class rate', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    await app.inject({ method: 'PATCH', url: '/api/class-rates/8', payload: { amount: 4600000 } });
    const boot = await app.inject({ method: 'GET', url: '/api/bootstrap' });
    expect(boot.json().classRates['8']).toBe(4600000);
    await app.close();
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/server/routes.settings.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementasi + daftarkan**

Port `case 'settings:save'` dan `case 'classRates:update'`. Pastikan `seedClassRates` dipanggil saat startup agar grade 1–17 selalu ada.

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/server/routes.settings.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/routes/settings.ts server/app.ts tests/server/routes.settings.test.ts
git commit -m "feat: route settings dan class rates"
```

---

### Task 10: Impor Excel (preview + apply) via upload

**Files:**
- Modify: `server/excel/import.ts` (tambah varian berbasis Buffer)
- Create: `server/routes/import.ts`
- Modify: `server/app.ts`
- Test: `tests/server/routes.import.test.ts`

**Interfaces:**
- Consumes: `buildAttendanceImport` dari `server/excel/import.ts`.
- Produces:
  - Di `server/excel/import.ts`:
    - `readAttendanceBuffer(buffer: Buffer): RawAttendanceRow[]`
    - `readEmployeeBuffer(buffer: Buffer): ImportedEmployee[]`
    - `readAttendanceFile`/`readEmployeeFile` didelegasikan ke varian Buffer (agar helper CLI tetap jalan).
  - Endpoint:
    - `POST /api/import/attendance/preview` (multipart `file`) → `{ rows, start, end, totalRows }`
    - `POST /api/import/employees/preview` (multipart `file`) → `{ employees }`
    - `POST /api/periods/:id/attendance/import` body `{ rows }` → `{ inserted, unknown, start, end, totalRows }`

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// tests/server/routes.import.test.ts
import { describe, it, expect } from 'vitest';
import { buildApp } from '../../server/app';

describe('import routes', () => {
  it('preview tanpa file -> 400', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const res = await app.inject({ method: 'POST', url: '/api/import/attendance/preview', payload: {} });
    expect(res.statusCode).toBe(400);
    await app.close();
  });
  it('apply import menolak periode tak dikenal', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const res = await app.inject({ method: 'POST', url: '/api/periods/9999/attendance/import', payload: { rows: [] } });
    expect(res.statusCode).toBe(404);
    await app.close();
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/server/routes.import.test.ts`
Expected: FAIL.

- [ ] **Step 3: Refactor pembaca Excel ke Buffer**

`XLSX.read(buffer, { type: 'buffer', cellDates: true })`. Fungsi `readAttendanceFile` menjadi `readAttendanceBuffer(fs.readFileSync(path))`.

- [ ] **Step 4: Implementasi route**

Gunakan `@fastify/multipart`: `const data = await req.file(); const buf = await data.toBuffer()`. Preview presensi memanggil `readAttendanceBuffer`, lalu hitung `start/end/totalRows` seperti di `handle` lama. Apply memanggil `buildAttendanceImport` dengan `periodEmployees`, `employees`, `holidays`, `settings` dari repository, lalu `replaceAttendance`.

- [ ] **Step 5: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/server/routes.import.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add server/excel/import.ts server/routes/import.ts server/app.ts tests/server/routes.import.test.ts
git commit -m "feat: impor Excel berbasis upload Buffer"
```

---

### Task 11: Ekspor Excel dan cetak/PDF

**Files:**
- Create: `server/routes/export.ts`
- Modify: `server/app.ts`
- Test: `tests/server/routes.export.test.ts`

**Interfaces:**
- Consumes: `buildRincianWorkbook`, `buildPotonganWorkbook`, `BULAN_NAMES` dari `server/excel/export.ts`; `buildReportHtml` dari `server/excel/printReport.ts`.
- Produces:
  - `POST /api/export/excel` body `{ kind: 'rincian'|'potongan', meta, rows }` → respons `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` + `Content-Disposition` nama file.
  - `POST /api/export/print` body `{ kind, meta, rows }` → `text/html` (dokumen siap cetak dengan tombol auto-print).

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// tests/server/routes.export.test.ts
import { describe, it, expect } from 'vitest';
import { buildApp } from '../../server/app';

describe('export routes', () => {
  it('excel mengembalikan xlsx', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const res = await app.inject({ method: 'POST', url: '/api/export/excel', payload: {
      kind: 'rincian', meta: { tahun: 2026, bulan: 10, namaUnit: 'Pusdatin' }, rows: [],
    }});
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('spreadsheetml');
    await app.close();
  });
  it('print mengembalikan html', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const res = await app.inject({ method: 'POST', url: '/api/export/print', payload: {
      kind: 'rincian', meta: { tahun: 2026, bulan: 10, namaUnit: 'Pusdatin' }, rows: [],
    }});
    expect(res.headers['content-type']).toContain('text/html');
    await app.close();
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/server/routes.export.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementasi**

`const buffer = await wb.xlsx.writeBuffer()` lalu `reply.type(...).header('Content-Disposition', ...).send(Buffer.from(buffer))`. Untuk print, `reply.type('text/html').send(buildReportHtml(...))`; tambahkan `<script>window.onload=()=>window.print()</script>` bila belum ada di `server/excel/printReport.ts` (jangan ubah struktur laporan).

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/server/routes.export.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/routes/export.ts server/app.ts tests/server/routes.export.test.ts
git commit -m "feat: ekspor Excel dan halaman cetak"
```

---

### Task 12: Backup dan restore database

**Files:**
- Create: `server/routes/backup.ts`
- Modify: `server/app.ts`
- Test: `tests/server/routes.backup.test.ts`

**Interfaces:**
- Produces:
  - `GET /api/backup` → unduh file `.sqlite` (menggunakan `db.serialize()`-ekuivalen: tutup & baca file, atau `VACUUM INTO` ke path sementara lalu kirim).
  - `POST /api/backup/restore` (multipart `file`) → validasi header `SQLite format 3\0`, tutup DB lama, ganti file, buka ulang, kembalikan `{ ok: true }`; bila invalid → 400 tanpa menyentuh DB.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// tests/server/routes.backup.test.ts
import { describe, it, expect } from 'vitest';
import { buildApp } from '../../server/app';

describe('backup routes', () => {
  it('restore file bukan sqlite -> 400', async () => {
    const app = await buildApp({ dbPath: ':memory:' });
    const boundary = '----test';
    const body = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="x.sqlite"\r\nContent-Type: application/octet-stream\r\n\r\nnot-a-db\r\n--${boundary}--\r\n`;
    const res = await app.inject({ method: 'POST', url: '/api/backup/restore',
      headers: { 'content-type': `multipart/form-data; boundary=${boundary}` }, payload: body });
    expect(res.statusCode).toBe(400);
    await app.close();
  });
});
```

> Catatan: untuk `:memory:` restore diuji hanya jalur validasinya. Restore file nyata diuji manual di Step 4.

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/server/routes.backup.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementasi + daftarkan**

Untuk `GET`, gunakan `db.prepare('VACUUM INTO ?').run(tmpPath)` lalu kirim file tmp dan hapus. Untuk restore, baca Buffer, cek 16 byte pertama `Buffer.from('SQLite format 3\0')`, lalu salin ke `dbPath` (bila bukan `:memory:`).

- [ ] **Step 4: Jalankan tes, pastikan lulus + uji manual**

Run: `npx vitest run tests/server/routes.backup.test.ts`
Expected: PASS. Lalu jalankan `npm run dev`, unduh backup, restore — aplikasi tetap hidup.

- [ ] **Step 5: Commit**

```bash
git add server/routes/backup.ts server/app.ts tests/server/routes.backup.test.ts
git commit -m "feat: backup dan restore database"
```

---

### Task 13: Frontend shell — HTML, API client, router, gaya

**Files:**
- Create: `web/index.html`, `web/assets/js/api.js`, `web/assets/js/app.js`, `web/assets/css/style.css`

**Interfaces:**
- Produces:
  - `api.js` mengekspor objek `api` dengan fungsi sesuai route: `bootstrap()`, `saveEmployee(e)`, `deleteEmployee(id)`, `importEmployees(list)`, `createPeriod(p)`, `deletePeriod(id)`, `setPeriodStatus(id, status)`, `snapshotPeriod(id)`, `periodDetail(id)`, `updatePeriodEmployee(id, patch)`, `updateAttendance(id, patch)`, `previewAttendance(file)`, `previewEmployees(file)`, `importAttendance(periodId, rows)`, `addHoliday(periodId, d)`, `removeHoliday(periodId, d)`, `saveSettings(s)`, `updateClassRate(grade, amount)`, `exportExcel(kind, meta, rows)` (unduh), `openPrint(kind, meta, rows)` (buka tab cetak).
  - `app.js` mengelola state `{ bootstrap, activePeriodId, detail }` dan merender halaman ke `#app` berdasarkan tombol navigasi.

- [ ] **Step 1: Buat `index.html` dengan kerangka navigasi**

Header menampilkan "Dashboard Tukin" + nama periode aktif; nav berisi tombol: Periode, Pegawai, Impor Presensi, Rekap Kehadiran, Potongan, Rincian, Pengaturan. `<div id="app">`. Muat `app.js` sebagai `type="module"`.

- [ ] **Step 2: Buat `api.js`**

Satu helper `request(path, { method, body, isFile })` yang memakai `fetch`, melempar `Error(body.error)` bila `!res.ok`. Untuk unduhan: `const blob = await res.blob(); const url = URL.createObjectURL(blob); ...` beri nama file dari header atau parameter.

- [ ] **Step 3: Buat `app.js` + `style.css`**

`app.js` memuat `api.bootstrap()`, menyimpan state, dan menampilkan halaman default (Periode). Tiap halaman adalah fungsi `renderX()` yang di-import dari modul terpisah (dibuat di Task 14). Untuk Task 13, cukup stubs yang menampilkan judul.

- [ ] **Step 4: Verifikasi manual**

Run: `npm run dev`, buka `http://127.0.0.1:3000/`
Expected: halaman tampil, nav bisa diklik, `bootstrap` terpanggil (cek Network).

- [ ] **Step 5: Commit**

```bash
git add web/
git commit -m "feat: shell frontend vanilla (html, api client, router)"
```

---

### Task 14: Halaman frontend — master data (Periode, Pegawai, Pengaturan)

**Files:**
- Create: `web/assets/js/pages/periods.js`, `employees.js`, `settings.js`
- Modify: `web/assets/js/app.js`

**Interfaces:**
- Produces: `renderPeriods({ state, refresh })`, `renderEmployees({ state, refresh })`, `renderSettings({ state, refresh })` — masing-masing mengisi `#app`.

- [ ] **Step 1: Halaman Periode**

Tabel daftar periode + tombol "Buat periode" (form tahun/bulan/nama unit) + tombol Buka/Hapus dengan konfirmasi. Membuka periode memanggil `api.periodDetail(id)` dan menyimpan ke `state.detail`.

- [ ] **Step 2: Halaman Pegawai**

Tabel pegawai (NIP, nama, gol, grade, aktif) + form tambah/edit (validasi NIP unik & grade 1–17 di klien, server tetap memvalidasi). Tombol impor memanggil `api.previewEmployees(file)` lalu menampilkan pratinjau dan `api.importEmployees(list)`.

- [ ] **Step 3: Halaman Pengaturan**

Form tarif pajak per golongan, bobot TL/PSW, tarif kelas 1–17, jam kantor, data unit/pejabat. Simpan memanggil `api.saveSettings` dan `api.updateClassRate`.

- [ ] **Step 4: Verifikasi manual**

Buat periode, tambah pegawai, ubah setting, refresh browser → data tetap ada (tersimpan di SQLite).

- [ ] **Step 5: Commit**

```bash
git add web/assets/js/pages/
git commit -m "feat: halaman periode, pegawai, pengaturan"
```

---

### Task 15: Halaman frontend — Impor, Rekap, Potongan, Rincian

**Files:**
- Create: `web/assets/js/pages/import.js`, `recap.js`, `potongan.js`, `rincian.js`
- Modify: `web/assets/js/app.js`

**Interfaces:**
- Consumes: `computeRincian`, `attendancePenalty`, `formatRupiah` dari `../../core` **tidak bisa** diimpor langsung oleh browser (TypeScript). Frontend menghitung ulang lewat data dari server: halaman Potongan/Rincian memanggil endpoint baca yang mengembalikan hasil terhitung, ATAU memakai salinan modul JS murni.
- **Keputusan:** tambahkan `server/routes/report.ts` yang mengekspor `GET /api/periods/:id/rincian` dan `/potongan`, memakai `src/core/report.ts` + `calc.ts` di server, sehingga browser hanya menampilkan angka (single source of truth). Task ini mencakup route tersebut.

- [ ] **Step 1: Route laporan di server**

`GET /api/periods/:id/rincian` → array baris rincian; `GET /api/periods/:id/potongan` → array baris potongan. Gunakan fungsi yang sudah ada di `src/core/report.ts`. Tambahkan tes kecil: periode kosong mengembalikan `[]`.

- [ ] **Step 2: Halaman Impor Presensi**

`<input type="file" accept=".xlsx,.xls">` → `api.previewAttendance(file)` → tampilkan ringkasan (jumlah baris, rentang tanggal, NIP tak dikenal) → tombol Impor memanggil `api.importAttendance(periodId, rows)`. Juga form tambah/hapus hari libur.

- [ ] **Step 3: Halaman Rekap Kehadiran**

Tabel per pegawai (TL1–4, PSW1–4, TD, hadir, perlu dicek). Klik pegawai → daftar hari; ubah status/tier via `api.updateAttendance(id, patch)` lalu muat ulang detail. Sorot hari `needsReview`.

- [ ] **Step 4: Halaman Potongan & Rincian**

Tampilkan tabel dari endpoint laporan; kategori non-kehadiran bisa diedit (memanggil `api.updatePeriodEmployee`), lalu muat ulang. Tombol "Ekspor Excel" memanggil `api.exportExcel`, "Cetak/PDF" memanggil `api.openPrint`.

- [ ] **Step 5: Verifikasi manual dengan data Oktober 2026**

Impor `Rekap Presensi.xlsx` asli, cek rekap, buka Rincian, ekspor Excel, dan bandingkan dengan file asli (minimal beberapa baris).

- [ ] **Step 6: Commit**

```bash
git add server/routes/report.ts web/assets/js/pages/
git commit -m "feat: halaman impor, rekap, potongan, rincian + route laporan"
```

---

### Task 16: Verifikasi paritas menyeluruh, audit folder, dan finalisasi

**Files:**
- Create: `scripts/verify-web.ts`
- Modify: `package.json` (tambah `verify:web`), `README.md`, `.gitignore`
- Audit: pastikan tidak ada sisa `electron/`, `src/pages/`, `dist/`, `sql.js`

**Interfaces:**
- Produces: `npm run verify:web` yang menjalankan seluruh alur lewat repository + core (tanpa Electron) dan membandingkan dengan Excel Oktober 2026.

- [ ] **Step 1: Tulis `scripts/verify-web.ts`**

Gunakan `openDatabase(':memory:')`, `seedClassRates`, impor karyawan + presensi dari file Excel Oktober (path root repo) via `readEmployeeFile`/`readAttendanceBuffer`, jalankan `buildAttendanceImport`, lalu hitung `computeRincian` per pegawai dan bandingkan 532 nilai seperti `scripts/verify-october.ts` lama. Reuse logika pembanding dari skrip lama.

- [ ] **Step 2: Daftarkan skrip dan jalankan verifikasi**

Tambahkan `"verify:web": "tsx scripts/verify-web.ts"` ke `package.json`.

Run: `npm run verify:web`
Expected: `Selisih terbesar: Rp 0.00`, `LULUS`.

- [ ] **Step 3: Audit kebersihan folder**

Run (PowerShell): `Get-ChildItem -Force` dan `npm ls --depth=0`
Expected:
- Tidak ada folder `electron`, `dist`, `dist-electron`, `release`, `src/pages`.
- `npm ls` tidak menampilkan `electron`, `react`, `react-dom`, `vite`, `sql.js`.
- Struktur akhir: `server/`, `web/`, `src/core/`, `tests/`, `scripts/`, `docs/`, `data/`.

- [ ] **Step 4: Jalankan seluruh tes**

Run: `npm test`
Expected: semua tes lulus (core + server).

- [ ] **Step 5: Uji `npm start` end-to-end**

Run: `npm start` lalu buka `http://localhost:3000`
Expected: aplikasi tampil; alur Periode → Impor Presensi → Rekap → Rincian → Ekspor Excel berjalan; `Ctrl+C` menghentikan server.

- [ ] **Step 6: Update README**

Ganti bagian "Menjalankan", "Teknologi", dan "Struktur proyek": cara `npm install` lalu `npm start` (akses `http://localhost:3000`), stack Node + Fastify + Vanilla JS + `node:sqlite`, dan cara backup (`GET /api/backup`).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "test: verifikasi paritas Rp 0.00 + finalisasi struktur web"
```

---

## Catatan Eksekusi

- Urutan task bersifat berurutan; Task 2–12 membangun backend tanpa menyentuh frontend, sehingga bisa diuji lewat `app.inject` bahkan sebelum UI ada.
- Task 1 bersifat destruktif (menghapus Electron/React). Pastikan baseline `npm test` + `npm run verify:october` sudah dicatat lebih dulu. Git branch disarankan agar mudah dibandingkan dengan versi lama.
- Setiap task backend menambah route ke `server/app.ts`; jalankan seluruh suite (`npm test`) sebelum commit, bukan hanya tes task tersebut.
- Jangan mengubah `src/core/*`. Paritas Rp 0,00 adalah gerbang utama.
- File `.xlsx` sumber ada di root repo (`Daftar Rincian Tukin Bulan Oktober 2026.xlsx`, `Rekap Presensi.xlsx`); verifikasi memakai file itu.
- Aplikasi dijalankan dengan `npm start` dan diakses di `http://localhost:3000`. Tidak ada build frontend; server menyajikan `web/` sebagai file statis.
- Bila `node:sqlite` belum tersedia di lingkungan, naikkan Node ke 24 LTS; jangan kembali ke `sql.js` (itu mengembalikan ketergantungan WASM yang ingin dihilangkan).
