import { useEffect, useRef } from 'react';
import { Camera, PencilSimple, Plus, Trash, Users } from '@phosphor-icons/react';
import type { PositionResponse } from '@/shared/api';
import { cx, formatMoney, haptics, positionUnitPriceKopecks } from '@/shared/lib';
import { Button, Icon, IconButton } from '@/shared/ui';
import * as css from './EventPositionsScreen.css';

interface PositionCardProps {
  position: PositionResponse;
  onMarkShared: (id: number) => void;
  markingShared?: boolean;
  onUnmarkShared?: (id: number) => void;
  unmarkingShared?: boolean;
  onEdit?: (position: PositionResponse) => void;
  onDelete?: (id: number) => void;
  deleting?: boolean;
}

export function PositionCard({
  position,
  onMarkShared,
  markingShared,
  onUnmarkShared,
  unmarkingShared,
  onEdit,
  onDelete,
  deleting,
}: PositionCardProps) {
  const unitPrice =
    position.quantity > 1 ? positionUnitPriceKopecks(position) : null;

  return (
    <article className={cx(css.card, position.shared && css.cardShared)}>
      <div className={css.header}>
        <div className={css.nameBlock}>
          <div className={css.name}>{position.name}</div>
          {position.shared ? <div className={css.sharedLabel}>На всех</div> : null}

          <div className={css.meta}>
            {position.quantity} шт.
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
        {position.shared && onUnmarkShared ? (
          <Button
            type="button"
            variant="tonal"
            size="sm"
            fullWidth
            className={css.actionButton}
            loading={unmarkingShared}
            leftIcon={<Icon icon={Users} size="sm" />}
            onClick={() => onUnmarkShared(position.id)}
          >
            Делится на всех
          </Button>
        ) : (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            fullWidth
            className={css.actionButton}
            leftIcon={<Icon icon={Users} size="sm" />}
            loading={markingShared}
            onClick={() => onMarkShared(position.id)}
          >
            На всех
          </Button>
        )}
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
