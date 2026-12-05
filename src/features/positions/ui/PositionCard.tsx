import { useEffect, useRef, type ReactNode } from 'react';
import { PencilSimple, Trash, Users } from '@phosphor-icons/react';
import type { PositionResponse } from '@/shared/api';
import { cx, formatMoney, haptics, positionUnitPriceKopecks } from '@/shared/lib';
import { Button, Icon } from '@/shared/ui';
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

function ActionButton({
  children,
  loading,
  onClick,
  leftIcon,
}: {
  children: ReactNode;
  loading?: boolean;
  onClick: () => void;
  leftIcon?: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      fullWidth
      className={css.actionButton}
      loading={loading}
      leftIcon={leftIcon}
      onClick={onClick}
    >
      {children}
    </Button>
  );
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

      {position.lowConfidence ? (
        <div className={css.lowConfidenceRow}>
          <p className={css.lowConfidence}>Проверьте</p>
          {onEdit ? (
            <Button type="button" variant="secondary" size="sm" onClick={() => onEdit(position)}>
              Исправить
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className={css.actions}>
        {onEdit ? (
          <ActionButton
            leftIcon={<Icon icon={PencilSimple} size="sm" />}
            onClick={() => onEdit(position)}
          >
            Изменить
          </ActionButton>
        ) : (
          <span />
        )}
        {position.shared && onUnmarkShared ? (
          <ActionButton loading={unmarkingShared} onClick={() => onUnmarkShared(position.id)}>
            Не на всех
          </ActionButton>
        ) : (
          <ActionButton
            leftIcon={<Icon icon={Users} size="sm" />}
            loading={markingShared}
            onClick={() => onMarkShared(position.id)}
          >
            На всех
          </ActionButton>
        )}
        {onDelete ? (
          <ActionButton
            leftIcon={<Icon icon={Trash} size="sm" />}
            loading={deleting}
            onClick={() => onDelete(position.id)}
          >
            Удалить
          </ActionButton>
        ) : (
          <span />
        )}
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
      onClick={() => {
        haptics.tap();
        onClick();
      }}
    >
      Добавить вручную
    </Button>
  );
}
