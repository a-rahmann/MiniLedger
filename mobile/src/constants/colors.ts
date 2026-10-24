/**
 * MiniLedger Theme & Color Palette
 * Midnight Sapphire Visual Identity
 *
 * Dark Theme:
 * - Main background: #08131F — midnight navy
 * - Primary surface: #101F30 — deep blue-charcoal
 * - Elevated surface: #172A3D
 * - Primary accent: #3E92CC — sapphire blue
 * - Secondary accent: #77BDE5 — soft sky blue
 * - Primary text: #F6F1E9 — soft silver-white
 * - Secondary text: #A9B8C7
 * - Borders and dividers: #26394B
 *
 * Light Theme:
 * - Main background: #F6F8FB — cool silver-white
 * - Primary surface: #FFFFFF
 * - Elevated surface: #EDF2F7
 * - Primary accent: #1769AA — deep sapphire blue
 * - Secondary accent: #3E92CC
 * - Primary text: #10233A — midnight ink
 * - Secondary text: #667789
 * - Borders and dividers: #DCE4EC
 */

export const lightColors = {
  // Backgrounds & Surfaces
  background: '#F6F8FB',
  card: '#FFFFFF',
  cardSecondary: '#EDF2F7',
  surfaceElevated: '#EDF2F7',
  inputBackground: '#FFFFFF',

  // Primary Brand Accent (Deep Sapphire Blue)
  primary: '#1769AA',
  primaryDark: '#0E4B7B',
  primaryLight: 'rgba(23, 105, 170, 0.10)',
  primaryText: '#1769AA',
  secondaryAccent: '#3E92CC',

  // Neutral Typography
  text: '#10233A',
  textSecondary: '#667789',
  textMuted: '#94A3B8',
  textLight: '#FFFFFF',

  // Capsule Navigation Active Colors
  activeTabBg: '#1769AA',
  activeTabText: '#FFFFFF',

  // Semantic Status Colors
  // Success / Repaid (Accessible Green)
  repaid: '#059669',
  repaidLight: '#E6F7F0',
  repaidDark: '#047857',

  // Overdue / Failed (Accessible Red)
  overdue: '#DC2626',
  overdueLight: '#FEEAEA',
  overdueDark: '#B91C1C',

  // Upcoming / Pending (Restrained Amber)
  pending: '#D97706',
  pendingLight: '#FEF3C7',
  pendingDark: '#B45309',

  // Neutral Information
  neutral: '#667789',
  neutralLight: '#EDF2F7',

  // Structural & Borders
  border: '#DCE4EC',
  borderFocus: '#1769AA',
  divider: '#DCE4EC',

  // Floating Navigation Bar
  navBarBackground: '#FFFFFF',
  navBarBorder: '#DCE4EC',

  // Shadows & Overlays
  shadowColor: '#10233A',
  overlay: 'rgba(16, 35, 58, 0.55)'
};

export const darkColors = {
  // Backgrounds & Surfaces
  background: '#08131F',
  card: '#101F30',
  cardSecondary: '#172A3D',
  surfaceElevated: '#172A3D',
  inputBackground: '#101F30',

  // Primary Brand Accent (Sapphire Blue)
  primary: '#3E92CC',
  primaryDark: '#2A74A8',
  primaryLight: 'rgba(62, 146, 204, 0.16)',
  primaryText: '#3E92CC',
  secondaryAccent: '#77BDE5',

  // Neutral Typography
  text: '#F6F1E9',
  textSecondary: '#A9B8C7',
  textMuted: '#607386',
  textLight: '#FFFFFF',

  // Capsule Navigation Active Colors
  activeTabBg: '#3E92CC',
  activeTabText: '#08131F',

  // Semantic Status Colors
  // Success / Repaid (Accessible Green)
  repaid: '#10B981',
  repaidLight: 'rgba(16, 185, 129, 0.16)',
  repaidDark: '#34D399',

  // Overdue / Failed (Accessible Red)
  overdue: '#EF4444',
  overdueLight: 'rgba(239, 68, 68, 0.16)',
  overdueDark: '#F87171',

  // Upcoming / Pending (Restrained Amber)
  pending: '#F59E0B',
  pendingLight: 'rgba(245, 158, 11, 0.16)',
  pendingDark: '#FBBF24',

  // Neutral Information
  neutral: '#A9B8C7',
  neutralLight: '#172A3D',

  // Structural & Borders
  border: '#26394B',
  borderFocus: '#3E92CC',
  divider: '#26394B',

  // Floating Navigation Bar
  navBarBackground: '#101F30',
  navBarBorder: '#26394B',

  // Shadows & Overlays
  shadowColor: '#000000',
  overlay: 'rgba(8, 19, 31, 0.75)'
};

export type ThemeColors = typeof lightColors;

// Default export
export const colors = lightColors;
