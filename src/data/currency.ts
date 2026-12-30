import type { DenomHalves, DenomMeta, Wallet } from '../types/game';

/** Denominations ordered smallest to largest (integer half-pounds: 1 = 0.50 EGP) */
export const DENOMINATIONS: DenomHalves[] = [1, 2, 10, 20, 40, 100, 200, 400];

export const DENOMINATIONS_DESC: DenomHalves[] = [400, 200, 100, 40, 20, 10, 2, 1];

export const DENOM_META: Record<DenomHalves, DenomMeta> = {
  1: {
    halves: 1,
    label: '0.5',
    arabicName: 'نص جنيه',
    landmark: 'كليوباترا',
    isCoin: true,
    primaryColor: '#eab308',
    secondaryColor: '#a16207',
    accentColor: '#fef08a',
    textColor: '#1c1917',
  },
  2: {
    halves: 2,
    label: '1',
    arabicName: 'جنيه فضة',
    landmark: 'توت عنخ آمون',
    isCoin: true,
    primaryColor: '#cbd5e1',
    secondaryColor: '#b45309',
    accentColor: '#fbbf24',
    textColor: '#0f172a',
  },
  10: {
    halves: 10,
    label: '5',
    arabicName: '٥ جنيه',
    landmark: 'ابن طولون',
    isCoin: false,
    primaryColor: '#1f7a68',
    secondaryColor: '#134e4a',
    accentColor: '#5eead4',
    textColor: '#f0fdfa',
  },
  20: {
    halves: 20,
    label: '10',
    arabicName: '١٠ بلاستيك',
    landmark: 'الفتاح العليم',
    isCoin: false,
    isPolymer: true,
    primaryColor: '#c86419',
    secondaryColor: '#8c3d0b',
    accentColor: '#fcd34d',
    textColor: '#fffbeb',
  },
  40: {
    halves: 40,
    label: '20',
    arabicName: '٢٠ بلاستيك',
    landmark: 'محمد علي',
    isCoin: false,
    isPolymer: true,
    primaryColor: '#0e7c66',
    secondaryColor: '#065f46',
    accentColor: '#6ee7b7',
    textColor: '#ecfdf5',
  },
  100: {
    halves: 100,
    label: '50',
    arabicName: '٥٠ جنيه',
    landmark: 'أبو حريبة',
    isCoin: false,
    primaryColor: '#9e2a2b',
    secondaryColor: '#6b1819',
    accentColor: '#fca5a5',
    textColor: '#fef2f2',
  },
  200: {
    halves: 200,
    label: '100',
    arabicName: '١٠٠ جنيه',
    landmark: 'السلطان حسن',
    isCoin: false,
    primaryColor: '#6d2855',
    secondaryColor: '#481537',
    accentColor: '#f0abfc',
    textColor: '#fdf4ff',
  },
  400: {
    halves: 400,
    label: '200',
    arabicName: '٢٠٠ الزعيم',
    landmark: 'الكاتب المصري',
    isCoin: false,
    primaryColor: '#6b7031',
    secondaryColor: '#42471a',
    accentColor: '#d9f99d',
    textColor: '#f7fee7',
  },
};

export function createEmptyWallet(): Wallet {
  return { 1: 0, 2: 0, 10: 0, 20: 0, 40: 0, 100: 0, 200: 0, 400: 0 };
}
