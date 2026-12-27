import type { BillPool, CurrencyMeta, Denomination } from '../types/game';

export const DENOMINATIONS: Denomination[] = [1, 5, 10, 20, 50, 100, 200];

export const DENOMINATIONS_DESC: Denomination[] = [200, 100, 50, 20, 10, 5, 1];

export const CURRENCY_META: Record<Denomination, CurrencyMeta> = {
  1: {
    value: 1,
    label: 'جنيه فضة',
    shortLabel: '١ ج',
    isCoin: true,
    primaryColor: '#cbd5e1',
    secondaryColor: '#d97706',
    accentColor: '#fbbf24',
    textColor: '#1e293b',
    landmark: 'قناع توت عنخ آمون',
  },
  5: {
    value: 5,
    label: '٥ جنيه',
    shortLabel: '٥ ج',
    isCoin: false,
    primaryColor: '#1f7a68',
    secondaryColor: '#134e4a',
    accentColor: '#5eead4',
    textColor: '#f0fdfa',
    landmark: 'مسجد ابن طولون',
  },
  10: {
    value: 10,
    label: '١٠ جنيه (بلاستيك)',
    shortLabel: '١٠ ج',
    isCoin: false,
    isPolymer: true,
    primaryColor: '#c86419',
    secondaryColor: '#8c3d0b',
    accentColor: '#fcd34d',
    textColor: '#fffbeb',
    landmark: 'مسجد الفتاح العليم',
  },
  20: {
    value: 20,
    label: '٢٠ جنيه (بلاستيك)',
    shortLabel: '٢٠ ج',
    isCoin: false,
    isPolymer: true,
    primaryColor: '#0e7c66',
    secondaryColor: '#065f46',
    accentColor: '#6ee7b7',
    textColor: '#ecfdf5',
    landmark: 'مسجد محمد علي',
  },
  50: {
    value: 50,
    label: '٥٠ جنيه',
    shortLabel: '٥٠ ج',
    isCoin: false,
    primaryColor: '#9e2a2b',
    secondaryColor: '#6b1819',
    accentColor: '#fca5a5',
    textColor: '#fef2f2',
    landmark: 'مسجد أبو حريبة',
  },
  100: {
    value: 100,
    label: '١٠٠ جنيه',
    shortLabel: '١٠٠ ج',
    isCoin: false,
    primaryColor: '#6d2855',
    secondaryColor: '#481537',
    accentColor: '#f0abfc',
    textColor: '#fdf4ff',
    landmark: 'مسجد السلطان حسن',
  },
  200: {
    value: 200,
    label: '٢٠٠ جنيه (الزعيم)',
    shortLabel: '٢٠٠ ج',
    isCoin: false,
    primaryColor: '#6b7031',
    secondaryColor: '#42471a',
    accentColor: '#d9f99d',
    textColor: '#f7fee7',
    landmark: 'الكاتب المصري',
  },
};

export function createEmptyPool(): BillPool {
  return { 1: 0, 5: 0, 10: 0, 20: 0, 50: 0, 100: 0, 200: 0 };
}
