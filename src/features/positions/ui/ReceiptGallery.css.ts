import { style } from '@vanilla-extract/css';
import { vars } from '@/shared/theme';

/** Как вторичная кнопка на макете: радиус карточки, не капсула. */
export const openButton = style({
  selectors: {
    '&&': {
      height: vars.size.controlMd,
      borderRadius: vars.radius.lg,
      fontSize: vars.fontSize.button,
      lineHeight: vars.lineHeight.button,
    },
  },
});

export const switcher = style({
  display: 'flex',
  gap: vars.space[2],
  overflowX: 'auto',
  paddingBottom: vars.space[1],
});

export const chip = style({
  flex: '0 0 auto',
  selectors: {
    '&&': { boxShadow: 'none' },
    '&&:hover': { boxShadow: 'none' },
    '&&:focus-visible': { boxShadow: `0 0 0 3px ${vars.color.focusRing}` },
  },
});
