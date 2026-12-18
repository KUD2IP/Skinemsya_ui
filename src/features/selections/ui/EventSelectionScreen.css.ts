import { style } from '@vanilla-extract/css';
import { vars } from '@/shared/theme';

const stickyActionBarInset = `calc(${vars.size.controlMd} + ${vars.space[8]} + ${vars.space[7]} + ${vars.space[4]} + ${vars.space[4]} + ${vars.layout.safeBottom})`;

export const body = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[4],
  paddingBottom: stickyActionBarInset,
});

export const row = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[2],
  padding: vars.space[4],
  borderRadius: vars.radius.lg,
  background: vars.color.bg.elevated,
  border: `1px solid ${vars.color.border.subtle}`,
});

export const rowTop = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.space[3],
});

export const rowBottom = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.space[3],
});

export const price = style({
  fontSize: vars.fontSize.body,
  fontWeight: 600,
  color: vars.color.text.primary,
  whiteSpace: 'nowrap',
});

export const name = style({
  fontSize: vars.fontSize.body,
  fontWeight: 600,
});

export const meta = style({
  flex: '1 1 auto',
  minWidth: 0,
  fontSize: vars.fontSize.bodySm,
  lineHeight: vars.lineHeight.bodySm,
  color: vars.color.text.secondary,
  whiteSpace: 'normal',
});

export const leftoverNote = style({
  margin: 0,
  fontSize: vars.fontSize.bodySm,
  lineHeight: vars.lineHeight.bodySm,
  color: vars.color.text.secondary,
});

export const mergedNote = style({
  margin: 0,
  fontSize: vars.fontSize.caption,
  color: vars.color.warning,
});

export const qtyControls = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.space[2],
});

export const qtyValue = style({
  minWidth: vars.space[6],
  textAlign: 'center',
  fontWeight: 600,
});

export const qtyStepper = style({
  display: 'flex',
  alignItems: 'center',
  gap: 0,
  padding: 0,
  borderRadius: vars.radius.md,
  background: vars.color.bg.inset,
  border: `1px solid ${vars.color.border.subtle}`,
  flexShrink: 0,
});

export const qtyBtn = style({
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: vars.size.controlSm,
  height: vars.size.controlSm,
  padding: 0,
  border: 'none',
  borderRadius: vars.radius.md,
  background: 'transparent',
  color: vars.color.text.primary,
  fontSize: vars.fontSize.h3,
  lineHeight: 1,
  cursor: 'pointer',
  selectors: {
    '&::before': {
      content: '',
      position: 'absolute',
      inset: `calc(${vars.space[2]} * -1)`,
    },
    '&:disabled': { opacity: 0.35, cursor: 'not-allowed' },
    '&:focus-visible': { outline: 'none', boxShadow: `0 0 0 2px ${vars.color.focusRing}` },
  },
});

export const rowShared = style({
  background: vars.color.successBg,
  borderColor: vars.color.green[600],
});

export const sharedMark = style({
  flexShrink: 0,
  fontSize: vars.fontSize.bodySm,
  lineHeight: vars.lineHeight.bodySm,
  fontWeight: 600,
  color: vars.color.green[300],
});

export const shareDue = style({
  marginLeft: 'auto',
  fontSize: vars.fontSize.bodySm,
  lineHeight: vars.lineHeight.bodySm,
  color: vars.color.text.secondary,
  whiteSpace: 'nowrap',
});

export const rowSoldOut = style({
  opacity: 0.55,
});

export const nameSoldOut = style({
  textDecoration: 'line-through',
  color: vars.color.text.secondary,
});

export const stickyFooter = style({
  position: 'fixed',
  left: 0,
  right: 0,
  bottom: 0,
  padding: vars.space[4],
  paddingBottom: `calc(${vars.space[4]} + ${vars.layout.safeBottom})`,
  background: vars.color.bg.base,
  borderTop: `1px solid ${vars.color.border.subtle}`,
  zIndex: vars.z.sticky,
});

export const footerSum = style({
  display: 'flex',
  justifyContent: 'space-between',
  marginBottom: vars.space[3],
  fontSize: vars.fontSize.bodySm,
  color: vars.color.text.secondary,
});

export const footerAmount = style({
  fontWeight: 600,
  color: vars.color.text.primary,
});

export const splitMark = style({
  alignSelf: 'flex-start',
  fontSize: vars.fontSize.caption,
  fontWeight: 600,
  color: vars.color.accent,
});

export const splitAction = style({
  alignSelf: 'flex-start',
  minHeight: vars.size.controlMd,
  marginBlock: `calc(-1 * ${vars.space[2]})`,
  padding: 0,
  border: 'none',
  background: 'none',
  font: 'inherit',
  fontSize: vars.fontSize.bodySm,
  lineHeight: vars.lineHeight.bodySm,
  color: vars.color.text.link,
  cursor: 'pointer',
  selectors: {
    '&:focus-visible': {
      outline: 'none',
      boxShadow: `0 0 0 3px ${vars.color.focusRing}`,
      borderRadius: vars.radius.sm,
    },
  },
});

export const editNote = style({
  margin: 0,
  fontSize: vars.fontSize.bodySm,
  color: vars.color.text.secondary,
});

export const waitCard = style({
  padding: vars.space[6],
  borderRadius: vars.radius.lg,
  background: vars.color.bg.elevated,
  textAlign: 'center',
  color: vars.color.text.secondary,
});
