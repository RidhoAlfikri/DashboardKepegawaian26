export type AttendanceCounts = {
  tl1: number;
  tl2: number;
  tl3: number;
  tl4: number;
  psw1: number;
  psw2: number;
  psw3: number;
  psw4: number;
  td: number;
};

export type TaxBracket = 'I' | 'II' | 'III' | 'IV';

export type CalcConfig = {
  weights: AttendanceCounts;
  taxRates: Record<TaxBracket, number>;
};

export const defaultConfig: CalcConfig = {
  weights: {
    tl1: 0.005,
    tl2: 0.01,
    tl3: 0.0125,
    tl4: 0.015,
    psw1: 0.005,
    psw2: 0,
    psw3: 0,
    psw4: 0.015,
    td: 0.03,
  },
  taxRates: { I: 0, II: 0, III: 0.05, IV: 0.15 },
};

export const classRates: Record<number, number> = {
  17: 33240000,
  16: 27577500,
  15: 19280000,
  14: 17064000,
  13: 10936000,
  12: 9896000,
  11: 8757600,
  10: 5979200,
  9: 5079200,
  8: 4595150,
  7: 3915950,
  6: 3510400,
  5: 3134250,
  4: 2985000,
  3: 2898000,
  2: 2708250,
  1: 2531250,
};

export function emptyCounts(): AttendanceCounts {
  return {
    tl1: 0,
    tl2: 0,
    tl3: 0,
    tl4: 0,
    psw1: 0,
    psw2: 0,
    psw3: 0,
    psw4: 0,
    td: 0,
  };
}

export function attendancePenalty(
  base: number,
  counts: AttendanceCounts,
  config: CalcConfig = defaultConfig,
): number {
  const w = config.weights;
  const pct =
    w.tl1 * counts.tl1 +
    w.tl2 * counts.tl2 +
    w.tl3 * counts.tl3 +
    w.tl4 * counts.tl4 +
    w.psw1 * counts.psw1 +
    w.psw2 * counts.psw2 +
    w.psw3 * counts.psw3 +
    w.psw4 * counts.psw4 +
    w.td * counts.td;
  return base * pct;
}

export function attendancePercent(
  counts: AttendanceCounts,
  config: CalcConfig = defaultConfig,
): number {
  const w = config.weights;
  return (
    w.tl1 * counts.tl1 +
    w.tl2 * counts.tl2 +
    w.tl3 * counts.tl3 +
    w.tl4 * counts.tl4 +
    w.psw1 * counts.psw1 +
    w.psw2 * counts.psw2 +
    w.psw3 * counts.psw3 +
    w.psw4 * counts.psw4 +
    w.td * counts.td
  );
}

export function taxRate(golongan: string, config: CalcConfig = defaultConfig): number {
  const text = (golongan || '').trim().toUpperCase();
  const match = text.match(/^(IV|III|II|I)(?![IVX])/);
  const bracket = (match?.[1] ?? 'I') as TaxBracket;
  return config.taxRates[bracket] ?? 0;
}

export type RincianInput = {
  base: number;
  penambahan: number;
  potonganLain: number;
  counts: AttendanceCounts;
  golongan: string;
};

export type RincianResult = {
  potonganKehadiran: number;
  totalPotongan: number;
  jumlahTunjangan: number;
  tunjanganPajak: number;
  jumlahKotor: number;
  pajak: number;
  jumlahBersih: number;
};

export function computeRincian(
  input: RincianInput,
  config: CalcConfig = defaultConfig,
): RincianResult {
  const potonganKehadiran = attendancePenalty(input.base, input.counts, config);
  const totalPotongan = Math.min(
    input.potonganLain + potonganKehadiran,
    input.base,
  );
  const jumlahTunjangan = Math.max(
    0,
    input.base + input.penambahan - totalPotongan,
  );
  const rate = taxRate(input.golongan, config);
  const tunjanganPajak = jumlahTunjangan * rate;
  const jumlahKotor = jumlahTunjangan + tunjanganPajak;
  const pajak = jumlahTunjangan * rate;
  const jumlahBersih = jumlahKotor - pajak;
  return {
    potonganKehadiran,
    totalPotongan,
    jumlahTunjangan,
    tunjanganPajak,
    jumlahKotor,
    pajak,
    jumlahBersih,
  };
}

export function roundRupiah(value: number): number {
  return Math.round(value);
}

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}
