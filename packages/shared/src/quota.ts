export const paidCallKinds = ['model', 'web_search', 'embedding', 'ocr', 'sms'] as const;
export type PaidCallKind = (typeof paidCallKinds)[number];

export const defaultQuotaConfig = {
  freeDaily: 20,
  freeMonthly: 200,
  proDaily: 80,
  proMonthly: 800,
  ipPerMinute: 60,
  userPerMinute: 40,
  devicePerMinute: 40,
  burstWindowMs: 10_000,
  burstLimit: 25,
} as const;

export type QuotaConfig = {
  freeDaily: number;
  freeMonthly: number;
  proDaily: number;
  proMonthly: number;
  ipPerMinute: number;
  userPerMinute: number;
  devicePerMinute: number;
  burstWindowMs: number;
  burstLimit: number;
};

export const PAID_CAP_MESSAGE =
  'Ücretli özellik kotası doldu. Havuz ve notlar gibi ücretsiz özellikler çalışmaya devam eder.';

export const RATE_LIMIT_MESSAGE = 'Çok fazla istek gönderildi. Lütfen biraz bekleyin.';
