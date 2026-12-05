import { style } from '@vanilla-extract/css';
import { vars } from '@/shared/theme';

export const createRow = style({
  marginBottom: vars.space[1],
});

export const searchWrap = style({
  marginBottom: vars.space[1],
  paddingTop: vars.space[2],
});

export const countLabel = style({
  fontSize: vars.fontSize.caption,
  color: vars.color.text.muted,
  padding: `0 ${vars.space[1]} ${vars.space[2]}`,
});

export const emptyActions = style({
  width: '100%',
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[3],
});

export const listSkeleton = style({
  paddingTop: vars.space[2],
});

export const emptyArt = style({
  position: 'relative',
  width: '100%',
  maxWidth: `calc(${vars.layout.landingPhoneWidth} - ${vars.space[7]})`,
  minHeight: `calc(${vars.size.avatarLg} * 2 + ${vars.space[7]})`,
  marginInline: 'auto',
});

export const emptyReceipt = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: vars.space[3],
  width: '72%',
  marginInline: 'auto',
  padding: vars.space[5],
  borderRadius: `${vars.radius.sm} ${vars.radius.sm} ${vars.radius.lg} ${vars.radius.lg}`,
  background: vars.color.paper.base,
  color: vars.color.paper.ink,
  textAlign: 'left',
  transform: 'rotate(-3deg)',
  boxShadow: vars.shadow.md,
});

export const emptyReceiptTitle = style({
  fontFamily: vars.font.mono,
  fontSize: vars.fontSize.caption,
  fontWeight: 700,
  letterSpacing: '0.04em',
});

export const emptyReceiptLine = style({
  width: '100%',
  height: vars.space[1],
  borderRadius: vars.radius.full,
  background: vars.color.paper.line,
  selectors: {
    '&:nth-child(3)': { width: '76%' },
    '&:nth-child(4)': { width: '88%' },
  },
});

export const emptyLink = style({
  position: 'absolute',
  right: 0,
  bottom: vars.space[4],
  display: 'inline-flex',
  alignItems: 'center',
  gap: vars.space[2],
  padding: `${vars.space[3]} ${vars.space[4]}`,
  borderRadius: vars.radius.md,
  background: vars.color.bg.elevated,
  border: `1px solid ${vars.color.border.default}`,
  color: vars.color.green[300],
  boxShadow: vars.shadow.md,
  fontSize: vars.fontSize.caption,
  fontWeight: 600,
});
