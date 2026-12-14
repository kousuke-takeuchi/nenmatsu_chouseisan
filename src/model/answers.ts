import type { Answers, EarthquakePolicy, LifePolicy, Relative, SocialInsurance } from '../domain/types';

export const SCHEMA_VERSION = 1 as const;
export const TAX_YEAR = 2026 as const;

const id = (): string => crypto.randomUUID();

export function emptyAnswers(): Answers {
  return {
    schemaVersion: SCHEMA_VERSION,
    taxYear: TAX_YEAR,
    company: { name: '', corporateNumber: '', address: '', taxOffice: '' },
    self: {
      name: '', kana: '', birthDate: '', myNumber: '', postalCode: '', address: '',
      householderName: '', householderRelation: '', disability: 'none', widowStatus: 'none', workingStudent: false,
    },
    income: { salaryRevenue: 0, otherIncome: 0 },
    spouse: {
      exists: false, name: '', kana: '', birthDate: '', myNumber: '', cohabiting: true, address: '',
      nonResident: false, income: { salaryRevenue: 0, otherIncome: 0 }, disability: 'none',
    },
    relatives: [],
    lifePolicies: [],
    earthquakePolicies: [],
    socialInsurances: [],
    smallBusiness: { smeMutual: 0, dcCorporate: 0, ideco: 0, disabilityMutual: 0 },
    options: { isMainEmployer: true, includeMyNumber: false, submitFuyoR8: null },
  };
}

export function newRelative(): Relative {
  return {
    id: id(), name: '', kana: '', birthDate: '', myNumber: '', relationKind: 'child', relationLabel: '',
    cohabiting: true, address: '', nonResident: false, income: { salaryRevenue: 0, otherIncome: 0 },
    disability: 'none', changeNote: '',
  };
}

export function newLifePolicy(): LifePolicy {
  return {
    id: id(), company: '', kind: '', period: '', holderName: '', beneficiaryName: '', beneficiaryRelation: '',
    era: 'new', category: 'general', paid: 0, pensionStartDate: '',
  };
}

export function newEarthquakePolicy(): EarthquakePolicy {
  return { id: id(), company: '', kind: '', period: '', holderName: '', object: '', location: '', type: 'earthquake', paid: 0 };
}

export function newSocialInsurance(): SocialInsurance {
  return { id: id(), kind: '', payee: '', burdenName: '', burdenRelation: '本人', paid: 0 };
}
