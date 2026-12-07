export const COLORS = {
  primary: '#4F46E5',
  primaryDark: '#4338CA',
  primaryDeep: '#3730A3',
  primaryLight: '#E0E7FF',
  primaryTint: '#EEF2FF',
  primaryBorder: '#C7D2FE',

  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  border: '#E2E8F0',
  borderSubtle: '#F1F5F9',

  textPrimary: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#64748B',
  textLight: '#94A3B8',

  darkBg: '#0F172A',
  darkHeader: '#020617',
  darkBorder: '#1E293B',

  emerald: '#10B981',
  emeraldDark: '#047857',
  emeraldBg: '#ECFDF5',
  emeraldBorder: '#A7F3D0',

  amber: '#F59E0B',
  amberDark: '#B45309',
  amberBg: '#FFFBEB',
  amberBorder: '#FDE68A',

  rose: '#E11D48',
  roseDark: '#BE123C',
  roseBg: '#FFF1F2',
  roseBorder: '#FECDD3',
} as const;

const BRAND_SWATCHES = [
  '#4F46E5',
  '#0284C7',
  '#059669',
  '#E11D48',
  '#D97706',
  '#7C3AED',
  '#DC2626',
  '#0891B2',
];

export const getColorForBrand = (brand: string): string => {
  let hash = 0;
  const str = brand || 'Shop';
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return BRAND_SWATCHES[Math.abs(hash) % BRAND_SWATCHES.length];
};
