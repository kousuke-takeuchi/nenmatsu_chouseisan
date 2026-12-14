/** 上限 (以下) と値の組。最後は Infinity */
export interface Bracket<T> {
  upTo: number;
  value: T;
}

export interface AbcRow {
  upTo: number;
  a: number;
  b: number;
  c: number;
}

export const R8 = {
  taxYear: 2026,
  basicDeduction: [
    { upTo: 4_890_000, value: 1_040_000 },
    { upTo: 6_550_000, value: 670_000 },
    { upTo: 23_500_000, value: 620_000 },
    { upTo: 24_000_000, value: 480_000 },
    { upTo: 24_500_000, value: 320_000 },
    { upTo: 25_000_000, value: 160_000 },
    { upTo: Infinity, value: 0 },
  ] as Bracket<number>[],
  /** 扶養親族・同一生計配偶者の合計所得の上限 */
  dependentIncomeLimit: 620_000,
  /** 改正前の上限。令和8年分の扶養控除等申告書を出し直すべきかの判定に使う */
  oldDependentIncomeLimit: 580_000,
  /** 配偶者控除を受けられる本人の合計所得の上限 */
  spouseSelfIncomeLimit: 10_000_000,
  spouseDeduction: {
    elderly: { a: 480_000, b: 320_000, c: 160_000 },
    normal: { a: 380_000, b: 260_000, c: 130_000 },
  },
  /** 配偶者特別控除。62万円超から */
  spouseSpecialTable: [
    { upTo: 950_000, a: 380_000, b: 260_000, c: 130_000 },
    { upTo: 1_000_000, a: 360_000, b: 240_000, c: 120_000 },
    { upTo: 1_050_000, a: 310_000, b: 210_000, c: 110_000 },
    { upTo: 1_100_000, a: 260_000, b: 180_000, c: 90_000 },
    { upTo: 1_150_000, a: 210_000, b: 140_000, c: 70_000 },
    { upTo: 1_200_000, a: 160_000, b: 110_000, c: 60_000 },
    { upTo: 1_250_000, a: 110_000, b: 80_000, c: 40_000 },
    { upTo: 1_300_000, a: 60_000, b: 40_000, c: 20_000 },
    { upTo: 1_330_000, a: 30_000, b: 20_000, c: 10_000 },
  ] as AbcRow[],
  /** 特定親族特別控除。62万円超から */
  tokuteiShinzokuTable: [
    { upTo: 850_000, value: 630_000 },
    { upTo: 900_000, value: 610_000 },
    { upTo: 950_000, value: 510_000 },
    { upTo: 1_000_000, value: 410_000 },
    { upTo: 1_050_000, value: 310_000 },
    { upTo: 1_100_000, value: 210_000 },
    { upTo: 1_150_000, value: 110_000 },
    { upTo: 1_200_000, value: 60_000 },
    { upTo: 1_230_000, value: 30_000 },
  ] as Bracket<number>[],
  personal: {
    ippan: 380_000,
    tokutei: 630_000,
    rojin: 480_000,
    dokyoRoshin: 580_000,
    disabled: 270_000,
    specialDisabled: 400_000,
    cohabitingSpecialDisabled: 750_000,
    widow: 270_000,
    singleParent: 350_000,
    workingStudent: 270_000,
  },
  widowSelfIncomeLimit: 5_000_000,
  workingStudentIncomeLimit: 890_000,
  workingStudentOtherIncomeLimit: 100_000,
  incomeAdjustment: { threshold: 8_500_000, cap: 10_000_000, max: 150_000 },
  /** 年末調整の対象となる給与収入の上限 */
  yearEndAdjustmentRevenueLimit: 20_000_000,
  age: { minDependent: 16, tokuteiFrom: 19, tokuteiTo: 22, under: 23, elderly: 70 },
} as const;
