import type { FastifyInstance } from 'fastify';
import {
  createPeriod,
  deletePeriod,
  updatePeriodStatus,
  snapshotEmployees,
  getPeriod,
  listPeriodEmployees,
  listAttendance,
  listHolidays,
} from '../repository';

export function registerPeriodRoutes(app: FastifyInstance): void {
  app.post<{ Body: { tahun: number; bulan: number; namaUnit: string } }>(
    '/api/periods',
    async (request, reply) => {
      const { tahun, bulan, namaUnit } = request.body;
      if (
        typeof tahun !== 'number' ||
        typeof bulan !== 'number' ||
        typeof namaUnit !== 'string' ||
        !Number.isFinite(tahun) ||
        !Number.isFinite(bulan) ||
        tahun < 1900 ||
        tahun > 2100 ||
        bulan < 1 ||
        bulan > 12 ||
        !namaUnit.trim()
      ) {
        return reply.status(400).send({ error: 'Invalid input' });
      }
      const period = createPeriod(app.db, { tahun, bulan, namaUnit: namaUnit.trim() });
      return reply.status(200).send(period);
    },
  );

  app.delete<{ Params: { id: string } }>('/api/periods/:id', async (request, reply) => {
    const id = Number(request.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return reply.status(400).send({ error: 'Invalid id' });
    }
    const period = getPeriod(app.db, id);
    if (!period) {
      return reply.status(404).send({ error: 'Period not found' });
    }
    deletePeriod(app.db, id);
    return reply.status(200).send({ ok: true });
  });

  app.patch<{ Params: { id: string }; Body: { status: 'draft' | 'final' } }>(
    '/api/periods/:id/status',
    async (request, reply) => {
      const id = Number(request.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        return reply.status(400).send({ error: 'Invalid id' });
      }
      const period = getPeriod(app.db, id);
      if (!period) {
        return reply.status(404).send({ error: 'Period not found' });
      }
      const { status } = request.body;
      if (status !== 'draft' && status !== 'final') {
        return reply.status(400).send({ error: 'Invalid status' });
      }
      updatePeriodStatus(app.db, id, status);
      return reply.status(200).send({ ok: true });
    },
  );

  app.post<{ Params: { id: string } }>('/api/periods/:id/snapshot', async (request, reply) => {
    const id = Number(request.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return reply.status(400).send({ error: 'Invalid id' });
    }
    const period = getPeriod(app.db, id);
    if (!period) {
      return reply.status(404).send({ error: 'Period not found' });
    }
    const inserted = snapshotEmployees(app.db, id);
    return reply.status(200).send({ inserted });
  });

  app.get<{ Params: { id: string } }>('/api/periods/:id', async (request, reply) => {
    const id = Number(request.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return reply.status(400).send({ error: 'Invalid id' });
    }
    const period = getPeriod(app.db, id);
    if (!period) {
      return reply.status(404).send({ error: 'Period not found' });
    }
    const employees = listPeriodEmployees(app.db, id);
    const attendance = listAttendance(app.db, id);
    const holidays = listHolidays(app.db, id);
    return reply.status(200).send({ period, employees, attendance, holidays });
  });
}