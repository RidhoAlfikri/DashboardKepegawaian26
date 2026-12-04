import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Database } from 'sql.js';
import { openDatabase, persistDatabase } from '../src/main/db';
import {
  addHoliday,
  createPeriod,
  deleteEmployee,
  deletePeriod,
  getEmployeeByNip,
  getPeriod,
  getSettings,
  listAttendance,
  listClassRates,
  listEmployees,
  listHolidays,
  listPeriodEmployees,
  listPeriods,
  removeHoliday,
  replaceAttendance,
  saveSettings,
  seedClassRates,
  snapshotEmployees,
  updateAttendanceDay,
  updatePeriodEmployee,
  updatePeriodStatus,
  upsertClassRate,
  upsertEmployee,
  type AttendanceInput,
} from '../src/main/repository';
import {
  buildAttendanceImport,
  readAttendanceFile,
  readEmployeeFile,
  type ImportedEmployee,
} from '../src/main/excelImport';
import {
  buildPotonganWorkbook,
  buildRincianWorkbook,
  BULAN_NAMES,
  type ReportMeta,
} from '../src/main/exportExcel';
import { buildReportHtml, type ReportKind } from '../src/main/printReport';
import type { PotonganRow, RincianRow } from '../src/core/report';

let db: Database | null = null;
let dbPath = '';
let mainWindow: BrowserWindow | null = null;

function getDb(): Database {
  if (!db) throw new Error('Database belum dibuka');
  return db;
}

function persist(): void {
  if (db) persistDatabase(db, dbPath);
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'Dashboard Tukin',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const isDev = process.argv.includes('--dev');
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  if (process.env.TUKIN_SMOKE === '1' || process.argv.includes('--smoke')) {
    mainWindow.webContents.on('console-message', (_event, level, message) => {
      console.log(`[renderer:${level}] ${message}`);
    });
    mainWindow.webContents.on('did-finish-load', () => {
      setTimeout(async () => {
        const logPath = path.join(os.tmpdir(), 'tukin-smoke.txt');
        try {
          const text = await mainWindow?.webContents.executeJavaScript(
            'document.body.innerText',
          );
          const summary = String(text).slice(0, 800).replace(/\s+/g, ' ');
          fs.writeFileSync(logPath, `OK\n${summary}`, 'utf8');
          console.log('SMOKE_TEXT:', summary);
        } catch (err) {
          fs.writeFileSync(logPath, `ERROR\n${String(err)}`, 'utf8');
          console.error('SMOKE_ERROR', err);
        } finally {
          app.quit();
        }
      }, 1500);
    });
  }
}

async function printHtmlToPdf(html: string, defaultName: string): Promise<string | null> {
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Simpan PDF',
    defaultPath: defaultName,
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (canceled || !filePath) return null;

  const tmpFile = path.join(os.tmpdir(), `tukin-print-${Date.now()}.html`);
  fs.writeFileSync(tmpFile, html, 'utf8');
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  try {
    await win.loadFile(tmpFile);
    const pdf = await win.webContents.printToPDF({
      landscape: true,
      pageSize: 'A4',
      printBackground: true,
      margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
    });
    fs.writeFileSync(filePath, pdf);
    return filePath;
  } finally {
    win.destroy();
    try {
      fs.unlinkSync(tmpFile);
    } catch {
      /* ignore */
    }
  }
}

function defaultExportName(kind: ReportKind, meta: ReportMeta): string {
  const label = kind === 'rincian' ? 'Daftar Rincian' : 'Daftar Potongan';
  return `${label} Tukin ${BULAN_NAMES[meta.bulan - 1]} ${meta.tahun}.xlsx`;
}

async function handle(action: string, payload: any): Promise<unknown> {
  const database = getDb();

  switch (action) {
    case 'bootstrap':
      return {
        employees: listEmployees(database, true),
        periods: listPeriods(database),
        settings: getSettings(database),
        classRates: listClassRates(database),
      };

    case 'employees:save': {
      const saved = upsertEmployee(database, payload);
      persist();
      return saved;
    }

    case 'employees:delete': {
      deleteEmployee(database, Number(payload.id));
      persist();
      return true;
    }

    case 'employees:import': {
      const incoming = (payload.employees ?? []) as ImportedEmployee[];
      let added = 0;
      let updated = 0;
      for (const employee of incoming) {
        const existing = getEmployeeByNip(database, employee.nip);
        if (existing) {
          upsertEmployee(database, { ...employee, id: existing.id });
          updated += 1;
        } else {
          upsertEmployee(database, employee);
          added += 1;
        }
      }
      persist();
      return { added, updated };
    }

    case 'periods:create': {
      const period = createPeriod(database, {
        tahun: Number(payload.tahun),
        bulan: Number(payload.bulan),
        namaUnit: String(payload.namaUnit ?? ''),
      });
      persist();
      return period;
    }

    case 'periods:delete':
      deletePeriod(database, Number(payload.id));
      persist();
      return true;

    case 'periods:status':
      updatePeriodStatus(database, Number(payload.id), payload.status);
      persist();
      return true;

    case 'periods:snapshot': {
      const inserted = snapshotEmployees(database, Number(payload.id));
      persist();
      return inserted;
    }

    case 'period:detail': {
      const id = Number(payload.id);
      const period = getPeriod(database, id);
      if (!period) throw new Error('Periode tidak ditemukan');
      return {
        period,
        employees: listPeriodEmployees(database, id),
        attendance: listAttendance(database, id),
        holidays: listHolidays(database, id),
      };
    }

    case 'periodEmployee:update':
      updatePeriodEmployee(database, Number(payload.id), payload.patch ?? {});
      persist();
      return true;

    case 'attendance:update':
      updateAttendanceDay(database, Number(payload.id), payload.patch ?? {});
      persist();
      return true;

    case 'attendance:import': {
      const periodId = Number(payload.periodId);
      const period = getPeriod(database, periodId);
      if (!period) throw new Error('Periode tidak ditemukan');
      const periodEmployees = listPeriodEmployees(database, periodId);
      const result = buildAttendanceImport({
        rows: payload.rows ?? [],
        periodEmployees,
        employees: listEmployees(database, true),
        holidays: listHolidays(database, periodId),
        settings: getSettings(database),
      });
      replaceAttendance(database, periodId, result.days as AttendanceInput[]);
      persist();
      return {
        inserted: result.days.length,
        unknown: result.unknown,
        start: result.start,
        end: result.end,
        totalRows: result.totalRows,
      };
    }

    case 'holidays:add':
      addHoliday(
        database,
        Number(payload.periodId),
        String(payload.tanggal),
        String(payload.keterangan ?? ''),
      );
      persist();
      return true;

    case 'holidays:remove':
      removeHoliday(database, Number(payload.periodId), String(payload.tanggal));
      persist();
      return true;

    case 'settings:save':
      saveSettings(database, payload);
      persist();
      return true;

    case 'classRates:update':
      upsertClassRate(database, Number(payload.grade), Number(payload.amount));
      persist();
      return true;

    case 'file:pickAttendance': {
      const result = await dialog.showOpenDialog({
        title: 'Pilih file Rekap Presensi',
        properties: ['openFile'],
        filters: [{ name: 'Excel', extensions: ['xlsx', 'xls'] }],
      });
      if (result.canceled || !result.filePaths[0]) return null;
      const filePath = result.filePaths[0];
      return { path: filePath, rows: readAttendanceFile(filePath) };
    }

    case 'file:pickEmployees': {
      const result = await dialog.showOpenDialog({
        title: 'Pilih file Daftar Rincian Tukin',
        properties: ['openFile'],
        filters: [{ name: 'Excel', extensions: ['xlsx', 'xls'] }],
      });
      if (result.canceled || !result.filePaths[0]) return null;
      const filePath = result.filePaths[0];
      return { path: filePath, employees: readEmployeeFile(filePath) };
    }

    case 'export:excel': {
      const kind = payload.kind as ReportKind;
      const meta = payload.meta as ReportMeta;
      const wb =
        kind === 'rincian'
          ? buildRincianWorkbook(payload.rows as RincianRow[], meta)
          : buildPotonganWorkbook(payload.rows as PotonganRow[], meta);
      const buffer = await wb.xlsx.writeBuffer();
      const { canceled, filePath } = await dialog.showSaveDialog({
        title: 'Simpan Excel',
        defaultPath: defaultExportName(kind, meta),
        filters: [{ name: 'Excel', extensions: ['xlsx'] }],
      });
      if (canceled || !filePath) return null;
      fs.writeFileSync(filePath, Buffer.from(buffer));
      return filePath;
    }

    case 'print:pdf': {
      const html = buildReportHtml(payload.kind, payload.rows, payload.meta);
      const label = payload.kind === 'rincian' ? 'Daftar Rincian' : 'Daftar Potongan';
      const meta = payload.meta as ReportMeta;
      return printHtmlToPdf(
        html,
        `${label} Tukin ${BULAN_NAMES[meta.bulan - 1]} ${meta.tahun}.pdf`,
      );
    }

    case 'backup:save': {
      const { canceled, filePath } = await dialog.showSaveDialog({
        title: 'Simpan cadangan database',
        defaultPath: `tukin-backup-${new Date().toISOString().slice(0, 10)}.sqlite`,
        filters: [{ name: 'Database', extensions: ['sqlite'] }],
      });
      if (canceled || !filePath) return null;
      fs.writeFileSync(filePath, Buffer.from(database.export()));
      return filePath;
    }

    case 'backup:open': {
      const result = await dialog.showOpenDialog({
        title: 'Pilih file cadangan database',
        properties: ['openFile'],
        filters: [{ name: 'Database', extensions: ['sqlite'] }],
      });
      if (result.canceled || !result.filePaths[0]) return null;
      const replacement = await openDatabase(result.filePaths[0]);
      db = replacement;
      seedClassRates(db);
      persist();
      return true;
    }

    default:
      throw new Error(`Aksi tidak dikenal: ${action}`);
  }
}

app.whenReady().then(async () => {
  dbPath = path.join(app.getPath('userData'), 'tukin.sqlite');
  db = await openDatabase(dbPath);
  seedClassRates(db);
  persist();

  ipcMain.handle('app:invoke', async (_event, action: string, payload: unknown) => {
    return handle(action, payload);
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  persist();
});
