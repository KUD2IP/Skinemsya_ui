import { style } from '@vanilla-extract/css';
import { vars } from '@/shared/theme';

export const scenario = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[4],
});

export const iconSlot = style({
  display: 'inline-flex',
  flexShrink: 0,
  alignItems: 'center',
  justifyContent: 'center',
  width: vars.size.iconSm,
  height: vars.size.iconSm,
  lineHeight: 0,
});

export const createAction = style({
  height: 'auto',
  minHeight: vars.size.controlLg,
  paddingBlock: vars.space[4],
  whiteSpace: 'normal',
});

export const invitePreview = style({
  display: 'flex',
  alignItems: 'flex-start',
  gap: vars.space[3],
  padding: vars.space[4],
  borderRadius: vars.radius.lg,
  background: vars.color.bg.inset,
  border: `1px solid ${vars.color.border.subtle}`,
});

export const inviteIcon = style({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  width: vars.size.controlSm,
  height: vars.size.controlSm,
  borderRadius: vars.radius.md,
  color: vars.color.green[300],
  background: vars.color.successBg,
});

export const inviteTitle = style({
  color: vars.color.text.primary,
  fontSize: vars.fontSize.bodySm,
  fontWeight: 600,
});

export const inviteText = style({
  color: vars.color.text.secondary,
  fontSize: vars.fontSize.caption,
  lineHeight: vars.lineHeight.caption,
});

export const dockedFooter = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[3],
  marginTop: vars.space[2],
  paddingTop: vars.space[4],
  borderTop: `1px solid ${vars.color.border.subtle}`,
});
