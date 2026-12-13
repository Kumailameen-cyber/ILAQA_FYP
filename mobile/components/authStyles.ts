// Styles shared by the six auth screens (Login, Register, Verify Email,
// Forgot Password, Verify Reset Code, New Password): board 05-07 and the
// design-system board 99. Values come from theme/tokens.ts.

import { StyleSheet } from 'react-native';
import { colors, fonts, sizes, text } from '../theme/tokens';

export const authStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ink,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: sizes.screenPadding,
    paddingTop: 16,
    paddingBottom: 32,
  },

  // Top row: back chevron (44 dp touch target, drawn 10 dp into the margin).
  backButton: {
    width: sizes.iconButton,
    height: sizes.iconButton,
    marginLeft: -10,
    justifyContent: 'center',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topRowSpacer: { width: sizes.iconButton },

  // Headings (.disp): Archivo 900 italic, uppercase, line-height .95.
  title: {
    ...text.display,
    fontSize: 40,
    lineHeight: 38,
  },
  accent: { color: colors.volt },
  subtitle: {
    color: colors.text2,
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 23,
  },
  bold: {
    color: colors.chalk,
    fontFamily: fonts.bodySemi,
  },

  // Links and footers.
  link: {
    color: colors.volt,
    fontFamily: fonts.bodySemi,
    fontSize: 14,
  },
  footer: {
    color: colors.chalk,
    fontFamily: fonts.body,
    fontSize: 15,
    textAlign: 'center',
  },
  footerLink: {
    color: colors.volt,
    fontFamily: fonts.bodySemi,
    fontSize: 15,
  },
  ghostLabel: {
    color: colors.chalk,
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    textAlign: 'center',
  },
  hint: {
    color: colors.text2,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 18,
  },

  // Round icon badge above the title (board 07).
  badge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
