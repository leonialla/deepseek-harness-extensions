import { balanceDe, balanceEn, balanceEs, balanceFr, balanceJa, balancePt, balanceRu, balanceZh } from './balance-locales.ts'
import { costsDe, costsEn, costsEs, costsFr, costsJa, costsPt, costsRu, costsZh } from './cost-locales.ts'
import { spendingDe, spendingEn, spendingEs, spendingFr, spendingJa, spendingPt, spendingRu, spendingZh } from './spending-locales.ts'

export const en = {
  ...balanceEn,
  ...costsEn,
  ...spendingEn,
  'budget.title': 'Balance and spending',
  'finance.openCosts': 'Open cost report',
  'balance': 'Topped-up balance',
  'bonusBalance': 'Granted balance',
}
export const zh = {
  ...balanceZh,
  ...costsZh,
  ...spendingZh,
  'budget.title': '余额与费用',
  'finance.openCosts': '打开费用报表',
  'balance': '充值余额',
  'bonusBalance': '赠金余额',
}
export type AccountKey = keyof typeof en

export const ja: Record<AccountKey, string> = {
  ...balanceJa,
  ...costsJa,
  ...spendingJa,
  'budget.title': '残高と費用',
  'finance.openCosts': '費用レポートを開く',
  'balance': 'チャージ残高',
  'bonusBalance': '付与残高',
}

export const es: Record<AccountKey, string> = {
  ...balanceEs,
  ...costsEs,
  ...spendingEs,
  'budget.title': 'Saldo y gastos',
  'finance.openCosts': 'Abrir informe de costes',
  'balance': 'Saldo recargado',
  'bonusBalance': 'Saldo concedido',
}

export const fr: Record<AccountKey, string> = {
  ...balanceFr,
  ...costsFr,
  ...spendingFr,
  'budget.title': 'Solde et dépenses',
  'finance.openCosts': 'Ouvrir le rapport des coûts',
  'balance': 'Solde rechargé',
  'bonusBalance': 'Solde offert',
}

export const de: Record<AccountKey, string> = {
  ...balanceDe,
  ...costsDe,
  ...spendingDe,
  'budget.title': 'Guthaben und Ausgaben',
  'finance.openCosts': 'Kostenbericht öffnen',
  'balance': 'Aufgeladenes Guthaben',
  'bonusBalance': 'Gewährtes Guthaben',
}

export const ru: Record<AccountKey, string> = {
  ...balanceRu,
  ...costsRu,
  ...spendingRu,
  'budget.title': 'Баланс и расходы',
  'finance.openCosts': 'Открыть отчёт о расходах',
  'balance': 'Пополненный баланс',
  'bonusBalance': 'Бонусный баланс',
}

export const pt: Record<AccountKey, string> = {
  ...balancePt,
  ...costsPt,
  ...spendingPt,
  'budget.title': 'Saldo e gastos',
  'finance.openCosts': 'Abrir relatório de custos',
  'balance': 'Saldo recarregado',
  'bonusBalance': 'Saldo concedido',
}
