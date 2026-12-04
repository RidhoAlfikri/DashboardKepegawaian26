import { classRates, defaultConfig } from './calc';
import { defaultOfficeHours } from './attendance';
import type { Settings } from './types';

export const defaultSettings: Settings = {
  taxRates: { ...defaultConfig.taxRates },
  weights: { ...defaultConfig.weights },
  officeHours: { ...defaultOfficeHours },
  namaUnit: 'PUSAT DATA DAN INFORMASI PERTANAHAN DAN TATA RUANG',
  pejabatNama: '',
  pejabatNip: '',
  pejabatJabatan: 'Kepala Pusat Data dan Informasi Pertanahan dan Tata Ruang',
};

export { classRates };
