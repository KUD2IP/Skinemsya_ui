import { style } from '@vanilla-extract/css';
import { vars } from '@/shared/theme';

export const card = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[3],
  padding: vars.space[4],
  borderRadius: vars.radius.lg,
  background: vars.color.bg.elevated,
  border: `1px solid ${vars.color.border.subtle}`,
});

export const cardShared = style({
  background: vars.color.successBg,
  borderColor: vars.color.green[600],
});

export const header = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.space[3],
});

export const nameBlock = style({
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
});

export const name = style({
  fontSize: vars.fontSize.body,
  fontWeight: 600,
  color: vars.color.text.primary,
});

export const sharedLabel = style({
  marginTop: vars.space[1],
  fontSize: vars.fontSize.bodySm,
  lineHeight: vars.lineHeight.bodySm,
  fontWeight: 600,
  color: vars.color.green[300],
});

export const splitModeRow = style({
  flex: 1,
  minWidth: 0,
  display: 'grid',
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  gap: vars.space[1],
  padding: vars.space[1],
  borderRadius: vars.radius.md,
  background: vars.color.bg.inset,
});

export const splitModeButton = style({
  minWidth: 0,
  minHeight: vars.size.controlMd,
  paddingInline: vars.space[1],
  border: 'none',
  borderRadius: vars.radius.sm,
  background: 'transparent',
  color: vars.color.text.secondary,
  font: 'inherit',
  fontSize: vars.fontSize.caption,
  lineHeight: vars.lineHeight.caption,
  fontWeight: 600,
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  transition: `background-color ${vars.motion.durationFast} ${vars.motion.easeStandard}, color ${vars.motion.durationFast} ${vars.motion.easeStandard}`,
  selectors: {
    '&:disabled': { opacity: 0.45, cursor: 'default' },
    '&:focus-visible': {
      outline: 'none',
      boxShadow: `0 0 0 3px ${vars.color.focusRing}`,
    },
  },
  '@media': {
    '(prefers-reduced-motion: reduce)': {
      transition: 'none',
    },
  },
});

export const splitModeButtonActive = style({
  background: vars.color.bg.elevated,
  color: vars.color.text.primary,
});

export const cardTools = style({
  display: 'flex',
  flex: '0 0 auto',
  alignItems: 'center',
  gap: vars.space[1],
});

export const meta = style({
  fontSize: vars.fontSize.bodySm,
  lineHeight: vars.lineHeight.bodySm,
  color: vars.color.text.secondary,
  whiteSpace: 'normal',
});

export const price = style({
  fontSize: vars.fontSize.body,
  fontWeight: 600,
  color: vars.color.text.primary,
  whiteSpace: 'nowrap',
});

export const actions = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.space[2],
  paddingTop: vars.space[2],
  borderTop: `1px solid ${vars.color.border.subtle}`,
});

export const actionButton = style({
  minWidth: 0,
});

export const deleteAction = style({
  color: vars.color.text.muted,
  selectors: {
    '&:hover:not(:disabled)': { color: vars.color.danger },
  },
});

export const lowConfidence = style({
  fontSize: vars.fontSize.caption,
  color: vars.color.warning,
});

export const mergedNote = style({
  margin: 0,
  fontSize: vars.fontSize.caption,
  color: vars.color.warning,
});

export const lowConfidenceRow = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: vars.space[2],
});

export const page = style({
  display: 'flex',
  flexDirection: 'column',
});

export const pageFill = style({
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
});

const stickyActionBarInset = `calc(${vars.size.controlMd} + ${vars.space[8]} + ${vars.space[7]} + ${vars.space[4]} + ${vars.space[4]} + ${vars.layout.safeBottom})`;

export const screenBody = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[4],
  paddingBottom: stickyActionBarInset,
});

export const screenBodyHidden = style({
  display: 'none',
});

export const banner = style({
  padding: vars.space[4],
  borderRadius: vars.radius.lg,
  fontSize: vars.fontSize.bodySm,
  lineHeight: vars.lineHeight.body,
});

export const bannerInfo = style([
  banner,
  {
    background: vars.color.bg.elevated,
    color: vars.color.text.secondary,
    border: `1px solid ${vars.color.border.subtle}`,
  },
]);

export const bannerWarning = style([
  banner,
  {
    background: vars.color.warningBg,
    color: vars.color.warning,
  },
]);

export const bannerError = style([
  banner,
  {
    background: vars.color.dangerBg,
    color: vars.color.danger,
  },
]);

export const uploadRow = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: vars.space[3],
});

export const uploadAction = style({
  width: '100%',
  minWidth: 0,
  selectors: {
    '&&': { paddingInline: vars.space[3] },
  },
});

export const modeRow = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.space[3],
  minHeight: vars.size.controlMd,
});

export const photoHint = style({
  fontSize: vars.fontSize.caption,
  lineHeight: vars.lineHeight.caption,
  color: vars.color.text.secondary,
  textAlign: 'center',
});

export const hiddenInput = style({
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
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

export const footerPreview = style({
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: vars.space[3],
  fontSize: vars.fontSize.bodySm,
  color: vars.color.text.secondary,
});

export const footerTotal = style({
  fontSize: vars.fontSize.body,
  fontWeight: 600,
  color: vars.color.text.primary,
});

export const gateCard = style({
  padding: vars.space[4],
  borderRadius: vars.radius.lg,
  background: vars.color.warningBg,
  color: vars.color.warning,
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[3],
});

export const receiptGroup = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[3],
  padding: vars.space[3],
  borderRadius: vars.radius.lg,
  background: vars.color.bg.surface,
  border: `1px solid ${vars.color.border.default}`,
});

export const receiptHead = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.space[3],
});

export const receiptThumbButton = style({
  flex: '0 0 auto',
  width: vars.size.controlMd,
  height: vars.size.controlMd,
  padding: 0,
  overflow: 'hidden',
  borderRadius: vars.radius.md,
  border: `1px solid ${vars.color.border.default}`,
  background: vars.color.bg.inset,
  cursor: 'pointer',
  selectors: {
    '&:focus-visible': {
      outline: 'none',
      boxShadow: `0 0 0 3px ${vars.color.focusRing}`,
    },
  },
});

export const receiptThumbImg = style({
  display: 'block',
  width: '100%',
  height: '100%',
  objectFit: 'cover',
});

export const receiptMeta = style({
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[2],
});

export const receiptLines = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[3],
  paddingTop: vars.space[3],
  borderTop: `1px solid ${vars.color.border.subtle}`,
});

export const exampleMark = style({
  flex: '0 0 auto',
  width: vars.size.controlMd,
  height: vars.size.controlMd,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: vars.radius.md,
  background: vars.color.bg.inset,
  border: `1px solid ${vars.color.border.default}`,
  color: vars.color.text.secondary,
  fontSize: vars.fontSize.body,
  fontWeight: 600,
});

export const groupTitle = style({
  fontSize: vars.fontSize.body,
  fontWeight: 600,
  color: vars.color.text.primary,
});

export const photoOrderRow = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.space[3],
});

export const photoThumb = style({
  width: '56px',
  height: '72px',
  objectFit: 'cover',
  borderRadius: vars.radius.md,
  background: vars.color.bg.base,
});
