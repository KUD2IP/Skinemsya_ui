import { useEffect, useRef } from 'react';
import { Camera, PencilSimple, Plus, Trash } from '@phosphor-icons/react';
import type { PositionResponse } from '@/shared/api';
import { cx, formatMoney, haptics, positionUnitPriceKopecks } from '@/shared/lib';
import { Button, Icon, IconButton } from '@/shared/ui';
import { isSplit, splitShareKopecks } from '@/features/selections/model/selectionSummary';
import * as css from './EventPositionsScreen.css';

type SplitMode = 'units' | 'split' | 'shared';

interface PositionCardProps {
  position: PositionResponse;
  onMarkShared: (id: number) => void;
  markingShared?: boolean;
  onUnmarkShared?: (id: number) => void;
  unmarkingShared?: boolean;
  /** Открыть выбор числа долей. */
  onSplit?: (position: PositionResponse) => void;
  onUnsplit?: (id: number) => void;
  unsplitting?: boolean;
  onEdit?: (position: PositionResponse) => void;
  onDelete?: (id: number) => void;
  deleting?: boolean;
  /** Фактический плательщик этой позиции. */
  payerLabel?: string;
}

export function PositionCard({
  position,
  onMarkShared,
  markingShared,
  onUnmarkShared,
  unmarkingShared,
  onSplit,
  onUnsplit,
  unsplitting,
  onEdit,
  onDelete,
  deleting,
  payerLabel,
}: PositionCardProps) {
  const split = isSplit(position);
  const splitCount = position.splitCount ?? 0;
  const mode: SplitMode = position.shared ? 'shared' : split ? 'split' : 'units';
  const unitPrice =
    !split && position.quantity > 1 ? positionUnitPriceKopecks(position) : null;
  const busy = Boolean(markingShared || unmarkingShared || unsplitting);

  const choose = (next: SplitMode) => {
    if (busy) return;
    haptics.tap();
    if (next === 'split') {
      onSplit?.(position);
      return;
    }
    if (next === mode) return;
    if (next === 'shared') {
      onMarkShared(position.id);
      return;
    }
    if (position.shared) onUnmarkShared?.(position.id);
    else if (split) onUnsplit?.(position.id);
  };

  return (
    <article className={cx(css.card, position.shared && css.cardShared)}>
      <div className={css.header}>
        <div className={css.nameBlock}>
          <div className={css.name}>{position.name}</div>
          {position.shared ? <div className={css.sharedLabel}>На всех</div> : null}
          {payerLabel ? <div className={css.meta}>Платил {payerLabel}</div> : null}

          <div className={css.meta}>
            {position.quantity} шт.
            {split ? ` · делим на ${splitCount}` : null}
            {split
              ? ` · ${formatMoney(splitShareKopecks(position.totalPriceKopecks, splitCount))} доля`
              : null}
            {unitPrice != null ? ` · ${formatMoney(unitPrice)}/шт` : null}
          </div>
        </div>
        <span className={css.price}>{formatMoney(position.totalPriceKopecks)}</span>
      </div>

      {position.linesMerged ? <p className={css.mergedNote}>Одинаковые позиции объединены в одну</p> : null}

      {position.lowConfidence ? (
        <div className={css.lowConfidenceRow}>
          <p className={css.lowConfidence}>Проверьте название, количество и цену</p>
        </div>
      ) : null}

      <div className={css.actions}>
        <div className={css.splitModeRow} role="group" aria-label={`Как делить ${position.name}`}>
          <button
            type="button"
            className={cx(css.splitModeButton, mode === 'units' && css.splitModeButtonActive)}
            aria-pressed={mode === 'units'}
            disabled={busy}
            onClick={() => choose('units')}
          >
            Поштучно
          </button>
          <button
            type="button"
            className={cx(css.splitModeButton, mode === 'split' && css.splitModeButtonActive)}
            aria-pressed={mode === 'split'}
            disabled={busy || !onSplit}
            onClick={() => choose('split')}
          >
            {split ? `На ${splitCount}` : 'Делим'}
          </button>
          <button
            type="button"
            className={cx(css.splitModeButton, mode === 'shared' && css.splitModeButtonActive)}
            aria-pressed={mode === 'shared'}
            disabled={busy}
            onClick={() => choose('shared')}
          >
            На всех
          </button>
        </div>
        {onEdit || onDelete ? (
          <div className={css.cardTools}>
            {onEdit ? (
              <IconButton aria-label={`Изменить ${position.name}`} onClick={() => onEdit(position)}>
                <Icon icon={PencilSimple} size="sm" />
              </IconButton>
            ) : null}
            {onDelete ? (
              <IconButton
                aria-label={`Удалить ${position.name}`}
                className={css.deleteAction}
                disabled={deleting}
                onClick={() => onDelete(position.id)}
              >
                <Icon icon={Trash} size="sm" />
              </IconButton>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

interface ReceiptUploadButtonProps {
  onFilesSelected: (files: File[]) => void;
  loading?: boolean;
  className?: string;
  /** Вернуть false, чтобы не открывать выбор файла. */
  beforeOpen?: () => boolean;
  bindOpen?: (open: () => void) => void;
}

export function ReceiptUploadButton({
  onFilesSelected,
  loading,
  className,
  beforeOpen,
  bindOpen,
}: ReceiptUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bindOpen?.(() => inputRef.current?.click());
  }, [bindOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) {
      haptics.tap();
      onFilesSelected(files);
    }
    e.target.value = '';
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className={css.hiddenInput}
        onChange={handleFileChange}
      />
      <Button
        type="button"
        variant="secondary"
        loading={loading}
        className={className}
        leftIcon={<Icon icon={Camera} size="sm" />}
        onClick={() => {
          if (beforeOpen && !beforeOpen()) return;
          inputRef.current?.click();
        }}
      >
        Загрузить чек
      </Button>
    </>
  );
}

interface AddManualButtonProps {
  onClick: () => void;
  className?: string;
}

export function AddManualButton({ onClick, className }: AddManualButtonProps) {
  return (
    <Button
      type="button"
      variant="secondary"
      className={className}
      aria-label="Добавить позицию вручную"
      leftIcon={<Icon icon={Plus} size="sm" />}
      onClick={() => {
        haptics.tap();
        onClick();
      }}
    >
      Вручную
    </Button>
  );
}
