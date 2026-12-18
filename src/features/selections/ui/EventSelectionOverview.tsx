import type { PositionResponse } from '@/shared/api';
import { claimUnits, isSplit, leftoverQuantity } from '../model/selectionSummary';
import * as css from './EventSelectionOverview.css';

interface EventSelectionOverviewProps {
  positions: PositionResponse[] | undefined;
  personLabel: (userId: number) => string;
}

function takersLine(position: PositionResponse, personLabel: (userId: number) => string): string {
  const takers = (position.selectedBy ?? []).filter((selector) => selector.quantity > 0);
  if (takers.length === 0) return 'Пока никто не взял';
  const split = isSplit(position);
  return takers
    .map((selector) =>
      split && selector.quantity === 1
        ? personLabel(selector.userId)
        : `${personLabel(selector.userId)} × ${selector.quantity}`,
    )
    .join(' · ');
}

/** Что уже разобрали и что осталось — для создателя и плательщика. */
export function EventSelectionOverview({ positions, personLabel }: EventSelectionOverviewProps) {
  if (!positions?.length) return null;

  const regular = positions.filter((position) => !position.shared);
  const shared = positions.filter((position) => position.shared);
  const ordered = [...regular].sort(
    (left, right) => Number(leftoverQuantity(right) > 0) - Number(leftoverQuantity(left) > 0),
  );
  const leftCount = regular.filter((position) => leftoverQuantity(position) > 0).length;

  return (
    <section className={css.card} aria-label="Позиции сбора">
      <div className={css.header}>
        <span className={css.title}>Позиции</span>
        <span className={css.headerMeta}>
          {leftCount > 0 ? `не разобрано: ${leftCount}` : 'всё разобрали'}
        </span>
      </div>
      <ul className={css.list}>
        {ordered.map((position) => {
          const left = leftoverQuantity(position);
          const total = claimUnits(position);
          const split = isSplit(position);
          return (
            <li key={position.id} className={css.row}>
              <div className={css.rowTop}>
                <span className={css.name}>
                  {position.name}
                  {split ? <span className={css.splitTag}> · делим на {total}</span> : null}
                </span>
                {left > 0 ? (
                  <span className={css.remaining}>
                    {split ? `свободно ${left} из ${total}` : `осталось ${left} из ${total}`}
                  </span>
                ) : (
                  <span className={css.done}>разобрали</span>
                )}
              </div>
              <p className={css.takers}>{takersLine(position, personLabel)}</p>
            </li>
          );
        })}
        {shared.map((position) => (
          <li key={position.id} className={css.row}>
            <div className={css.rowTop}>
              <span className={css.name}>{position.name}</span>
              <span className={css.shared}>На всех</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
