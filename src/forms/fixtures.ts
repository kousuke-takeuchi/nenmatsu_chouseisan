import { emptyAnswers, newEarthquakePolicy, newLifePolicy, newRelative, newSocialInsurance } from '../model/answers';
import type { Answers } from '../domain/types';

function common(): Answers {
  const a = emptyAnswers();
  a.company = { name: '株式会社サンプル', corporateNumber: '1234567890123', address: '東京都千代田区丸の内1-1-1', taxOffice: '麹町' };
  a.self = {
    ...a.self, name: '山田 花子', kana: 'ヤマダ ハナコ', birthDate: '1985-05-05', myNumber: '123456789018',
    postalCode: '100-0001', address: '東京都千代田区千代田1-1', householderName: '山田 花子', householderRelation: '本人',
  };
  a.options.includeMyNumber = true;
  a.options.submitFuyoR8 = false;
  a.income.salaryRevenue = 5_000_000;
  return a;
}

export function single(): Answers {
  return common();
}

export function family(): Answers {
  const a = common();
  a.spouse = { ...a.spouse, exists: true, name: '山田 太郎', kana: 'ヤマダ タロウ', birthDate: '1984-01-10', income: { salaryRevenue: 1_000_000, otherIncome: 0 } };
  a.relatives = [
    { ...newRelative(), id: 'c1', name: '山田 一郎', kana: 'ヤマダ イチロウ', relationLabel: '長男', birthDate: '2009-04-01' },
    { ...newRelative(), id: 'c2', name: '山田 二郎', kana: 'ヤマダ ジロウ', relationLabel: '二男', birthDate: '2016-04-01' },
  ];
  return a;
}

export function highIncome(): Answers {
  const a = common();
  a.income.salaryRevenue = 9_500_000;
  a.spouse = { ...a.spouse, exists: true, name: '山田 太郎', kana: 'ヤマダ タロウ', birthDate: '1984-01-10', income: { salaryRevenue: 6_000_000, otherIncome: 0 } };
  a.relatives = [{ ...newRelative(), id: 'c1', name: '山田 一郎', kana: 'ヤマダ イチロウ', relationLabel: '長男', birthDate: '2016-04-01' }];
  return a;
}

export function student(): Answers {
  const a = common();
  a.relatives = [
    {
      ...newRelative(), id: 's1', name: '山田 三郎', kana: 'ヤマダ サブロウ', relationLabel: '三男', birthDate: '2005-04-01',
      cohabiting: false, address: '京都府京都市左京区1-1', income: { salaryRevenue: 1_500_000, otherIncome: 0 },
    },
  ];
  return a;
}

export function oldPolicies(): Answers {
  const a = common();
  a.lifePolicies = [
    { ...newLifePolicy(), id: 'l1', company: 'A生命', kind: '終身', period: '終身', holderName: '山田 花子', beneficiaryName: '山田 太郎', beneficiaryRelation: '夫', era: 'old', paid: 120_000 },
    { ...newLifePolicy(), id: 'l2', company: 'B生命', kind: '医療', period: '終身', holderName: '山田 花子', beneficiaryName: '山田 花子', beneficiaryRelation: '本人', category: 'care', paid: 50_000 },
    { ...newLifePolicy(), id: 'l3', company: 'C生命', kind: '個人年金', period: '10年', holderName: '山田 花子', beneficiaryName: '山田 花子', beneficiaryRelation: '本人', category: 'pension', era: 'new', paid: 60_000, pensionStartDate: '2045-05-05' },
  ];
  a.earthquakePolicies = [
    { ...newEarthquakePolicy(), id: 'e1', company: 'D損保', kind: '地震', period: '1年', holderName: '山田 花子', object: '家屋', location: '東京都千代田区千代田1-1', paid: 30_000 },
    { ...newEarthquakePolicy(), id: 'e2', company: 'E損保', kind: '積立火災', period: '10年', holderName: '山田 花子', object: '家財', type: 'oldLongTerm', paid: 15_000 },
  ];
  a.socialInsurances = [{ ...newSocialInsurance(), id: 'n1', kind: '国民年金保険料', payee: '日本年金機構', burdenName: '山田 一郎', burdenRelation: '子', paid: 210_120 }];
  a.smallBusiness.ideco = 276_000;
  return a;
}
