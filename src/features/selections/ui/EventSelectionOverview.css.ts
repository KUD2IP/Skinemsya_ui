import { style } from '@vanilla-extract/css';
import { vars } from '@/shared/theme';

export const card = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[4],
  padding: vars.space[4],
  borderRadius: vars.radius.lg,
  background: vars.color.bg.elevated,
  border: `1px solid ${vars.color.border.subtle}`,
});

export const header = style({
  display: 'flex',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  gap: vars.space[3],
});

export const title = style({
  fontSize: vars.fontSize.body,
  fontWeight: 600,
});

export const headerMeta = style({
  fontSize: vars.fontSize.bodySm,
  color: vars.color.text.secondary,
  whiteSpace: 'nowrap',
});

export const list = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[3],
  margin: 0,
  padding: 0,
  listStyle: 'none',
});

export const row = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[1],
  paddingTop: vars.space[3],
  borderTop: `1px solid ${vars.color.border.subtle}`,
  selectors: {
    '&:first-child': {
      paddingTop: 0,
      borderTop: 'none',
    },
  },
});

export const rowTop = style({
  display: 'flex',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  gap: vars.space[3],
});

export const name = style({
  fontSize: vars.fontSize.body,
  color: vars.color.text.primary,
  minWidth: 0,
  overflowWrap: 'anywhere',
});

export const splitTag = style({
  fontSize: vars.fontSize.bodySm,
  color: vars.color.accent,
});

export const remaining = style({
  fontSize: vars.fontSize.bodySm,
  fontWeight: 600,
  color: vars.color.warning,
  whiteSpace: 'nowrap',
});

export const done = style({
  fontSize: vars.fontSize.bodySm,
  color: vars.color.text.muted,
  whiteSpace: 'nowrap',
});

export const shared = style({
  fontSize: vars.fontSize.bodySm,
  color: vars.color.accent,
  whiteSpace: 'nowrap',
});

export const takers = style({
  margin: 0,
  fontSize: vars.fontSize.bodySm,
  color: vars.color.text.secondary,
});
