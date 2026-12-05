import { style } from '@vanilla-extract/css';
import { vars } from '@/shared/theme';

export const result = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[2],
  padding: vars.space[4],
  borderRadius: vars.radius.lg,
  background: vars.color.bg.elevated,
  border: `1px solid ${vars.color.border.default}`,
});

export const resultClear = style({
  background: vars.color.successBg,
  borderColor: vars.color.green[800],
});

export const resultTitle = style({
  fontSize: vars.fontSize.body,
  lineHeight: vars.lineHeight.body,
  fontWeight: 600,
  color: vars.color.text.primary,
});

export const resultLine = style({
  display: 'flex',
  justifyContent: 'space-between',
  gap: vars.space[3],
  fontSize: vars.fontSize.bodySm,
  lineHeight: vars.lineHeight.bodySm,
  color: vars.color.text.secondary,
});

export const item = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[2],
});

export const itemHead = style({
  display: 'flex',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  gap: vars.space[3],
});

export const choices = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  gap: vars.space[2],
});

export const choice = style({
  selectors: {
    '&&': {
      paddingInline: vars.space[2],
    },
  },
});
