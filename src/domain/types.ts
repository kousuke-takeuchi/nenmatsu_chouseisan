export type Yen = number;
export type Disability = 'none' | 'general' | 'special';
export type RelationKind =
  | 'child' | 'grandchild' | 'parent' | 'grandparent'
  | 'spouseParent' | 'spouseGrandparent' | 'sibling' | 'other';

/** 給与収入と、給与以外の所得 (所得金額。収入ではない) の見込み */
export interface IncomeEstimate {
  salaryRevenue: Yen;
  otherIncome: Yen;
}

export interface PersonBase {
  name: string;
  kana: string;
  /** YYYY-MM-DD。未入力は '' */
  birthDate: string;
  /** 12 桁の数字。未入力は '' */
  myNumber: string;
}

export interface CompanyInfo {
  name: string;
  corporateNumber: string;
  address: string;
  taxOffice: string;
}

export interface SelfInfo extends PersonBase {
  postalCode: string;
  address: string;
  householderName: string;
  householderRelation: string;
  disability: Disability;
  widowStatus: 'none' | 'widow' | 'singleParent';
  workingStudent: boolean;
}

export interface SpouseInfo extends PersonBase {
  exists: boolean;
  cohabiting: boolean;
  /** 別居している場合の住所 */
  address: string;
  nonResident: boolean;
  income: IncomeEstimate;
  disability: Disability;
}

export interface Relative extends PersonBase {
  id: string;
  /** あなたとの関係。'' は未選択 (追加したばかり) */
  relationKind: RelationKind | '';
  /** 申告書に書く続柄 (例: 長男、母) */
  relationLabel: string;
  cohabiting: boolean;
  address: string;
  nonResident: boolean;
  income: IncomeEstimate;
  disability: Disability;
  /** 令和8年中の異動の内容 (例: 令和8年5月 出生)。無ければ '' */
  changeNote: string;
}

export interface LifePolicy {
  id: string;
  company: string;
  kind: string;
  period: string;
  holderName: string;
  beneficiaryName: string;
  era: 'new' | 'old';
  category: 'general' | 'care' | 'pension';
  paid: Yen;
  /** 個人年金の支払開始日 (YYYY-MM-DD) */
  pensionStartDate: string;
}

export interface EarthquakePolicy {
  id: string;
  company: string;
  kind: string;
  period: string;
  holderName: string;
  /** 保険の目的 (例: 家屋) */
  object: string;
  /** 家屋に居住又は家財を利用している者等の氏名 (空なら契約者と同じ) */
  residentName: string;
  type: 'earthquake' | 'oldLongTerm';
  paid: Yen;
}

export interface SocialInsurance {
  id: string;
  /** 種類 (例: 国民年金保険料) */
  kind: string;
  payee: string;
  /** 負担することになっている人の氏名 */
  burdenName: string;
  paid: Yen;
}

export interface SmallBusiness {
  smeMutual: Yen;
  dcCorporate: Yen;
  ideco: Yen;
  disabilityMutual: Yen;
}

export interface Options {
  /** この会社が主たる給与の支払者 (扶養控除等申告書をここに出す) か */
  isMainEmployer: boolean;
  includeMyNumber: boolean;
  /** 令和8年分の扶養控除等申告書を出すか。null は未回答 */
  submitFuyoR8: boolean | null;
}

export interface Answers {
  schemaVersion: 1;
  taxYear: 2026;
  company: CompanyInfo;
  self: SelfInfo;
  income: IncomeEstimate;
  spouse: SpouseInfo;
  relatives: Relative[];
  lifePolicies: LifePolicy[];
  earthquakePolicies: EarthquakePolicy[];
  socialInsurances: SocialInsurance[];
  smallBusiness: SmallBusiness;
  options: Options;
}
