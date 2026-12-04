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
