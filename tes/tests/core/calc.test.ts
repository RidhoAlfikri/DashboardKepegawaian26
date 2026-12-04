import { describe, it, expect } from 'vitest';
import {
  attendancePenalty,
  taxRate,
  computeRincian,
  defaultConfig,
  emptyCounts,
  classRates,
} from '../../src/core/calc';

const counts = (p: Partial<ReturnType<typeof emptyCounts>>) => ({
  ...emptyCounts(),
  ...p,
});

describe('attendancePenalty', () => {
  it('Ani: TL2=1, PSW4=1 dari 9.896.000 = 247.400', () => {
    expect(
      attendancePenalty(9896000, counts({ tl2: 1, psw4: 1 }), defaultConfig),
    ).toBe(247400);
  });

  it('Fadhl: TL1=1 TL2=8 TL3=4 TL4=3 PSW4=2 TD=1 dari 4.595.150 = 24%', () => {
    // 0.5 + 8 + 5 + 4.5 + 3 + 3 = 24%
    expect(
      attendancePenalty(
        4595150,
        counts({ tl1: 1, tl2: 8, tl3: 4, tl4: 3, psw4: 2, td: 1 }),
        defaultConfig,
      ),
    ).toBeCloseTo(1102836, 5);
  });

  it('Reza: TL1=1 TL2=3 TL3=6 TL4=3 PSW4=1 TD=7 dari 3.915.950 = 38%', () => {
    // 0.5 + 3 + 7.5 + 4.5 + 1.5 + 21 = 38%
    expect(
      attendancePenalty(
        3915950,
        counts({ tl1: 1, tl2: 3, tl3: 6, tl4: 3, psw4: 1, td: 7 }),
        defaultConfig,
      ),
    ).toBeCloseTo(1488061, 5);
  });

  it('tanpa pelanggaran = 0', () => {
    expect(attendancePenalty(5000000, emptyCounts(), defaultConfig)).toBe(0);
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
    const r = computeRincian(
      {
        base: 19280000,
        penambahan: 0,
        potonganLain: 0,
        counts: emptyCounts(),
        golongan: 'IV/c',
      },
      defaultConfig,
    );
    expect(r.totalPotongan).toBe(0);
    expect(r.jumlahTunjangan).toBe(19280000);
    expect(r.tunjanganPajak).toBeCloseTo(2892000, 5);
    expect(r.jumlahKotor).toBeCloseTo(22172000, 5);
    expect(r.pajak).toBeCloseTo(2892000, 5);
    expect(r.jumlahBersih).toBeCloseTo(19280000, 5);
  });

  it('Ani: potongan 247.400 memakai golongan IV/b', () => {
    const r = computeRincian(
      {
        base: 9896000,
        penambahan: 0,
        potonganLain: 0,
        counts: counts({ tl2: 1, psw4: 1 }),
        golongan: 'IV/b',
      },
      defaultConfig,
    );
    expect(r.potonganKehadiran).toBe(247400);
    expect(r.totalPotongan).toBe(247400);
    expect(r.jumlahTunjangan).toBe(9648600);
    expect(r.pajak).toBeCloseTo(1447290, 5);
    expect(r.jumlahBersih).toBeCloseTo(9648600, 5);
  });

  it('total potongan tidak melebihi besar tunjangan', () => {
    const r = computeRincian(
      {
        base: 1000000,
        penambahan: 0,
        potonganLain: 5000000,
        counts: emptyCounts(),
        golongan: 'III/a',
      },
      defaultConfig,
    );
    expect(r.totalPotongan).toBe(1000000);
    expect(r.jumlahTunjangan).toBe(0);
  });
});

describe('classRates', () => {
  it('memuat 17 kelas sesuai Perpres 6/2024', () => {
    expect(Object.keys(classRates)).toHaveLength(17);
    expect(classRates[17]).toBe(33240000);
    expect(classRates[1]).toBe(2531250);
  });
});
