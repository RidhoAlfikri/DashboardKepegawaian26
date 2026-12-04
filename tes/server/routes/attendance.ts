import type { FastifyInstance } from 'fastify';
import {
  updatePeriodEmployee,
  updateAttendanceDay,
  addHoliday,
  removeHoliday,
  listHolidays,
} from '../repository';
import type { PeriodEmployeePatch } from '../repository';

const PERIOD_EMPLOYEE_PATCH_KEYS: (keyof PeriodEmployeePatch)[] = [
  'penambahan',
  'potSkp',
  'potHukuman',
  'potCuti',
  'potCpns',
  'potTugasBelajar',
  'potPembebasanJft',
  'baseTarif',
  'urutan',
];

const ATTENDANCE_PATCH_KEYS = [
  'status',
  'jamMasuk',
  'jamPulang',
  'tlTier',
  'pswTier',
  'menitTerlambat',
  'menitPulangCepat',
  'catatanOperator',
  'needsReview',
] as const;

function parseId(id: string): number | null {
  const n = Number(id);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function pickPatch<T extends Record<string, unknown>>(body: unknown, allowedKeys: string[]): T {
  const patch: Record<string, unknown> = {};
  if (body && typeof body === 'object') {
    for (const key of allowedKeys) {
      if (key in body) {
        patch[key] = (body as Record<string, unknown>)[key];
      }
    }
  }
  return patch as T;
}

export function registerAttendanceRoutes(app: FastifyInstance): void {
  app.patch<{ Params: { id: string }; Body: { patch: PeriodEmployeePatch } }>(
    '/api/period-employees/:id',
    async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) {
        return reply.status(400).send({ error: 'Invalid id' });
      }
      const patch = pickPatch<PeriodEmployeePatch>(request.body?.patch, PERIOD_EMPLOYEE_PATCH_KEYS);
      if (Object.keys(patch).length === 0) {
        return reply.status(400).send({ error: 'No valid fields to update' });
      }
      try {
        updatePeriodEmployee(app.db, id, patch);
        return reply.status(200).send({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Database error';
        return reply.status(500).send({ error: message });
      }
    },
  );

  app.patch<{ Params: { id: string }; Body: { patch: Record<string, unknown> } }>(
    '/api/attendance/:id',
    async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) {
        return reply.status(400).send({ error: 'Invalid id' });
      }
      const rawPatch = pickPatch<Record<string, unknown>>(request.body?.patch, ATTENDANCE_PATCH_KEYS);
      if (Object.keys(rawPatch).length === 0) {
        return reply.status(400).send({ error: 'No valid fields to update' });
      }
      // Normalize needsReview: boolean -> 0/1
      const patch: Record<string, unknown> = { ...rawPatch };
      if ('needsReview' in patch) {
        const val = patch.needsReview;
        if (typeof val === 'boolean') {
          patch.needsReview = val ? 1 : 0;
        } else if (typeof val !== 'number' || (val !== 0 && val !== 1)) {
          return reply.status(400).send({ error: 'needsReview must be boolean or 0/1' });
        }
      }
      try {
        updateAttendanceDay(app.db, id, patch);
        return reply.status(200).send({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Database error';
        return reply.status(500).send({ error: message });
      }
    },
  );

  app.post<{ Params: { id: string }; Body: { tanggal: string; keterangan: string } }>(
    '/api/periods/:id/holidays',
    async (request, reply) => {
      const periodId = parseId(request.params.id);
      if (periodId === null) {
        return reply.status(400).send({ error: 'Invalid period id' });
      }
      const { tanggal, keterangan } = request.body ?? {};
      if (!tanggal || typeof tanggal !== 'string') {
        return reply.status(400).send({ error: 'tanggal is required' });
      }
      if (!keterangan || typeof keterangan !== 'string') {
        return reply.status(400).send({ error: 'keterangan is required' });
      }
      try {
        addHoliday(app.db, periodId, tanggal, keterangan);
        return reply.status(200).send({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Database error';
        return reply.status(500).send({ error: message });
      }
    },
  );

  app.delete<{ Params: { id: string; tanggal: string } }>(
    '/api/periods/:id/holidays/:tanggal',
    async (request, reply) => {
      const periodId = parseId(request.params.id);
      if (periodId === null) {
        return reply.status(400).send({ error: 'Invalid period id' });
      }
      const { tanggal } = request.params;
      if (!tanggal || typeof tanggal !== 'string') {
        return reply.status(400).send({ error: 'Invalid tanggal' });
      }
      try {
        removeHoliday(app.db, periodId, tanggal);
        return reply.status(200).send({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Database error';
        return reply.status(500).send({ error: message });
      }
    },
  );
}