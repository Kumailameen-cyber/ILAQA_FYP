// ILAQA "Volt Night" design tokens. Values come from docs/design/app-ui
// (README tokens + the shared <style> block of the board HTML).
// 1 CSS px on the board = 1 dp here. Every restyled screen imports from this file.

export const colors = {
  ink: '#0A0D0C', // app background
  surface: '#151A18', // cards, inputs, panels, tab bar
  raised: '#1F2622', // popups, avatars, tags
  forest: '#0F3B2B', // selected chip
  chalk: '#F4F5F0', // main text
  text2: '#B8C0BA', // secondary text
  text3: '#8F9891', // placeholders, 16 px+ only
  volt: '#D4FF00', // brand accent (text on volt = ink)
  onVolt: '#0A0D0C',
  borderStrong: '#6B7570', // input outline
  borderSubtle: '#2A322E', // dividers, card outlines
  grab: '#3A433E', // bottom-sheet grab handle
  danger: '#FF7262',
  warning: '#FFB020',
  success: '#4ADE80',
  scrim: 'rgba(5,7,6,0.72)', // behind popups and sheets
  panelGlass: 'rgba(21,26,24,0.92)', // GPS pill on top of the map
  glassHighlight: 'rgba(255,255,255,0.12)', // 1 dp top edge of glass bars
} as const;

// Font family names registered in App.tsx with useFonts.
// If loading fails these names are unknown and the system font is used.
export const fonts = {
  display: 'Archivo_900Black_Italic', // headings (.disp), uppercase, START
  wordmark: 'Archivo_900Black', // ILAQA wordmark: upright, not italic
  number: 'Archivo_800ExtraBold', // numbers, button labels
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium', // list rows (.listrow)
  bodySemi: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
} as const;

// Territory colours for other runners: deep, rich tones that read well on the
// dark map. My own land is volt. Not danger/warning/success (those mean state).
export const territoryColors = [
  '#4DA3FF', // electric blue
  '#9B7BFF', // violet
  '#FF4FB8', // magenta
  '#3EE0E0', // cyan
  '#FF8A3D', // tangerine
  '#FF5C8A', // rose
  '#7CC8FF', // sky
  '#C49BFF', // lilac
] as const;

export const radius = {
  button: 12,
  buttonSmall: 10,
  input: 12,
  card: 16,
  popup: 20,
  sheet: 24,
  pill: 999,
  tag: 6,
} as const;

export const sizes = {
  buttonHeight: 56,
  buttonSmallHeight: 40,
  startButtonHeight: 64,
  inputHeight: 52,
  chipHeight: 32,
  pillHeight: 36,
  iconButton: 44,
  tabBarHeight: 78,
  screenPadding: 20,
} as const;

// Text presets that copy the board's .cap / .disp / .num classes.
export const text = {
  caption: {
    fontFamily: fonts.bodySemi,
    fontSize: 11,
    letterSpacing: 0.88, // .08em
    textTransform: 'uppercase',
    color: colors.text2,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.chalk,
  },
  display: {
    fontFamily: fonts.display,
    textTransform: 'uppercase',
    letterSpacing: -0.1,
    color: colors.chalk,
  },
  number: {
    fontFamily: fonts.number,
    color: colors.chalk,
    fontVariant: ['tabular-nums'] as 'tabular-nums'[], // mutable array: RN style type
  },
} as const;
