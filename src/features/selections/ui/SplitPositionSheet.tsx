import { useEffect, useState } from 'react';
import type { PositionResponse } from '@/shared/api';
import { formatMoney, haptics } from '@/shared/lib';
import { Button, Sheet, Stack } from '@/shared/ui';
import { claimedUnits, isSplit, splitShareKopecks } from '../model/selectionSummary';
import * as css from './SplitPositionSheet.css';

interface SplitPositionSheetProps {
  position: PositionResponse | null;
  maxShares: number;
  pending: boolean;
  /** Черновик сбора: доли ещё никто не брал. */
  draft?: boolean;
  allowUnsplit?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (shareCount: number) => void;
  onUnsplit?: () => void;
}

function peopleWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'человека';
  return 'человек';
}

function sharesWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'долю';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'доли';
  return 'долей';
}

export function SplitPositionSheet({
  position,
  maxShares,
  pending,
  draft = false,
  allowUnsplit = false,
  onOpenChange,
  onConfirm,
  onUnsplit,
}: SplitPositionSheetProps) {
  const resplit = position != null && isSplit(position);
  const currentSplit = resplit ? (position.splitCount ?? 2) : null;
  const claimed = position && !draft ? claimedUnits(position) : 0;
  const min = Math.max(2, resplit ? claimed : 0);
  const max = Math.max(maxShares, 2, currentSplit ?? 0);
  const [shares, setShares] = useState(2);

  useEffect(() => {
    if (!position) return;
    setShares(isSplit(position) ? (position.splitCount ?? 2) : 2);
  }, [position]);

  const change = (delta: number) => {
    haptics.tap();
    setShares((current) => Math.min(max, Math.max(min, current + delta)));
  };

  const total = position?.totalPriceKopecks ?? 0;
  const quantity = Math.floor(position?.quantity ?? 1);
  const unchanged = currentSplit != null && shares === currentSplit;

  const note = draft
    ? quantity > 1
      ? `В чеке ${quantity} шт. Количество не меняется, делится вся позиция.`
      : 'Долю потом можно взять не одну. Число долей можно поменять до запуска и во время выбора.'
    : resplit && claimed > 0
      ? `Уже взяли ${claimed} ${sharesWord(claimed)} — меньше не поделить. Менять можно, пока никто из них не подтвердил выбор.`
      : 'Можно взять несколько долей. Менять число долей можно, пока никто из взявших не подтвердил выбор.';

  return (
    <Sheet
      open={position != null}
      onOpenChange={onOpenChange}
      title={position ? `Делим «${position.name}»` : 'Делим блюдо'}
      description={
        resplit
          ? `Сейчас делим на ${currentSplit}. На сколько долей делить?`
          : 'На сколько долей делить эту позицию?'
      }
    >
      <Stack gap={4}>
        <div className={css.picker}>
          <button
            type="button"
            className={css.stepBtn}
            aria-label="Меньше"
            disabled={shares <= min || pending}
            onClick={() => change(-1)}
          >
            −
          </button>
          <div className={css.value} aria-live="polite">
            <span className={css.count}>{shares}</span>
            <span className={css.countLabel}>{peopleWord(shares)}</span>
          </div>
          <button
            type="button"
            className={css.stepBtn}
            aria-label="Больше"
            disabled={shares >= max || pending}
            onClick={() => change(1)}
          >
            +
          </button>
        </div>
        <div className={css.perPerson}>
          <span>Одна доля</span>
          <span className={css.perPersonValue}>{formatMoney(splitShareKopecks(total, shares))}</span>
        </div>
        <p className={css.note}>{note}</p>
        <Button
          type="button"
          fullWidth
          disabled={unchanged}
          loading={pending}
          onClick={() => onConfirm(shares)}
        >
          {resplit ? `Делить на ${shares}` : `Разделить на ${shares}`}
        </Button>
        {allowUnsplit && onUnsplit ? (
          <Button type="button" variant="secondary" fullWidth disabled={pending} onClick={onUnsplit}>
            Поштучно
          </Button>
        ) : null}
      </Stack>
    </Sheet>
  );
}
