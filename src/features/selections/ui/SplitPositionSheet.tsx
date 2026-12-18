import { useEffect, useState } from 'react';
import type { PositionResponse } from '@/shared/api';
import { formatMoney, haptics } from '@/shared/lib';
import { Button, Sheet, Stack } from '@/shared/ui';
import { claimedUnits, isSplit } from '../model/selectionSummary';
import * as css from './SplitPositionSheet.css';

interface SplitPositionSheetProps {
  position: PositionResponse | null;
  maxShares: number;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (shareCount: number) => void;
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
  onOpenChange,
  onConfirm,
}: SplitPositionSheetProps) {
  const resplit = position != null && isSplit(position);
  const currentSplit = resplit ? (position.splitCount ?? 2) : null;
  const claimed = position ? claimedUnits(position) : 0;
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
  const unchanged = currentSplit != null && shares === currentSplit;

  const note = resplit
    ? claimed > 1
      ? `Уже взяли ${claimed} ${sharesWord(claimed)} — меньше не поделить. Менять можно, пока никто из них не подтвердил выбор.`
      : 'Менять можно, пока никто из взявших не подтвердил выбор.'
    : 'Вам сразу достанется одна доля. Число долей можно поменять, пока никто из взявших не подтвердил выбор.';

  return (
    <Sheet
      open={position != null}
      onOpenChange={onOpenChange}
      title={position ? `Делим «${position.name}»` : 'Делим блюдо'}
      description={
        resplit
          ? `Сейчас делим на ${currentSplit}. Сколько человек его ели на самом деле?`
          : 'Сколько человек его ели? Каждый возьмёт себе одну долю.'
      }
    >
      <Stack gap={4}>
        <div className={css.picker}>
          <button
            type="button"
            className={css.stepBtn}
            aria-label="Меньше"
            disabled={shares <= min}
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
            disabled={shares >= max}
            onClick={() => change(1)}
          >
            +
          </button>
        </div>
        <div className={css.perPerson}>
          <span>С каждого</span>
          <span className={css.perPersonValue}>{formatMoney(Math.trunc(total / shares))}</span>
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
      </Stack>
    </Sheet>
  );
}
