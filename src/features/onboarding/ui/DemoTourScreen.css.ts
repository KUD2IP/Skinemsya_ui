import { style } from '@vanilla-extract/css';
import { recipe } from '@vanilla-extract/recipes';
import { vars } from '@/shared/theme';

export const tour = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[5],
  paddingBottom: vars.space[6],
});

export const progress = style({
  display: 'flex',
  gap: vars.space[2],
});

export const progressButton = style({
  flex: 1,
  minWidth: 0,
  height: vars.size.controlMd,
  display: 'flex',
  alignItems: 'center',
  padding: 0,
  border: 0,
  background: 'transparent',
  cursor: 'pointer',
  selectors: {
    '&:focus-visible': {
      outline: `2px solid ${vars.color.focusRing}`,
      outlineOffset: vars.space[1],
      borderRadius: vars.radius.sm,
    },
  },
});

export const progressSegment = recipe({
  base: {
    width: '100%',
    height: vars.space[1],
    borderRadius: vars.radius.full,
    transition: `background ${vars.motion.durationBase} ${vars.motion.easeStandard}`,
  },
  variants: {
    active: {
      true: { background: vars.color.accent },
      false: { background: vars.color.border.default },
    },
  },
});

export const stepIntro = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[2],
});

export const eyebrow = style({
  color: vars.color.text.muted,
  fontSize: vars.fontSize.caption,
  lineHeight: vars.lineHeight.caption,
  fontWeight: 500,
});

export const stepTitle = style({
  color: vars.color.text.primary,
  fontSize: vars.fontSize.h2,
  lineHeight: vars.lineHeight.h2,
  letterSpacing: '-0.01em',
});

export const stepDescription = style({
  color: vars.color.text.secondary,
  fontSize: vars.fontSize.bodySm,
  lineHeight: vars.lineHeight.bodySm,
});

export const stage = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[5],
});

export const scenarioFrame = style({
  padding: vars.space[5],
  border: `1px solid ${vars.color.border.subtle}`,
  borderRadius: vars.radius.xl,
  background: vars.color.bg.surface,
  '@media': {
    '(max-width: 359px)': {
      padding: vars.space[4],
    },
  },
});

