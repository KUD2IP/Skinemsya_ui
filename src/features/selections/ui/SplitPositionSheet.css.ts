import { style } from '@vanilla-extract/css';
import { vars } from '@/shared/theme';

export const picker = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.space[3],
  padding: vars.space[2],
  borderRadius: vars.radius.lg,
  background: vars.color.bg.inset,
  border: `1px solid ${vars.color.border.subtle}`,
});

export const stepBtn = style({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: vars.size.controlMd,
  height: vars.size.controlMd,
  padding: 0,
  border: 'none',
  borderRadius: vars.radius.md,
  background: vars.color.bg.elevated,
  color: vars.color.text.primary,
  fontSize: vars.fontSize.h3,
  lineHeight: 1,
  cursor: 'pointer',
  transition: `transform ${vars.motion.durationFast} ${vars.motion.easeStandard}`,
  selectors: {
    '&:active:not(:disabled)': { transform: 'scale(0.97)' },
    '&:disabled': { opacity: 0.4, cursor: 'default' },
    '&:focus-visible': {
      outline: 'none',
      boxShadow: `0 0 0 3px ${vars.color.focusRing}`,
    },
  },
});

export const value = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: vars.space[1],
});

export const count = style({
  fontFamily: vars.font.display,
  fontSize: vars.fontSize.h2,
  fontWeight: 700,
  lineHeight: 1,
  color: vars.color.text.primary,
  fontFeatureSettings: '"tnum"',
});

export const countLabel = style({
  fontSize: vars.fontSize.bodySm,
  color: vars.color.text.secondary,
});

export const perPerson = style({
  display: 'flex',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  gap: vars.space[3],
  fontSize: vars.fontSize.body,
  color: vars.color.text.secondary,
});

export const perPersonValue = style({
  fontFamily: vars.font.mono,
  fontWeight: 600,
  color: vars.color.text.primary,
  fontFeatureSettings: '"tnum"',
});

export const note = style({
  margin: 0,
  fontSize: vars.fontSize.bodySm,
  lineHeight: vars.lineHeight.bodySm,
  color: vars.color.text.muted,
});
