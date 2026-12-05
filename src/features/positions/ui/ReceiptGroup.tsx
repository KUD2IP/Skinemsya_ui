import { useEffect, useState, type ReactNode } from 'react';
import { FileBody, FileThumb, loadFilePreview } from '@/features/files/ui/FilePreview';
import { Button, Sheet, Stack } from '@/shared/ui';
import * as galleryCss from './ReceiptGallery.css';
import * as css from './EventPositionsScreen.css';

interface ReceiptGroupProps {
  title: string;
  fileIds?: number[];
  /** Номер на превью, когда фото чека нет, например в демо. */
  mark?: number;
  payer?: ReactNode;
  onDiscard?: () => void;
  discarding?: boolean;
  children: ReactNode;
}

export function ReceiptGroup({
  title,
  fileIds,
  mark,
  payer,
  onDiscard,
  discarding,
  children,
}: ReceiptGroupProps) {
  const photos = fileIds ?? [];
  const photoKey = photos.join(',');
  const [open, setOpen] = useState(false);
  const [photoId, setPhotoId] = useState<number | null>(null);
  const activePhoto = photos.find((id) => id === photoId) ?? photos[0];

  useEffect(() => {
    for (const fileId of photoKey.split(',')) {
      if (fileId) void loadFilePreview(Number(fileId));
    }
  }, [photoKey]);

  return (
    <section className={css.receiptGroup}>
      <div className={css.receiptHead}>
        {activePhoto != null ? (
          <button
            type="button"
            className={css.receiptThumbButton}
            aria-label={`Посмотреть: ${title}`}
            onClick={() => setOpen(true)}
          >
            <FileThumb fileId={photos[0]} className={css.receiptThumbImg} />
          </button>
        ) : mark != null ? (
          <span className={css.exampleMark}>{mark}</span>
        ) : null}
        <div className={css.receiptMeta}>
          <span className={css.groupTitle}>{title}</span>
          {payer}
        </div>
      </div>
      <div className={css.receiptLines}>{children}</div>
      {activePhoto != null ? (
        <Sheet open={open} onOpenChange={setOpen} title={title}>
          <Stack gap={4}>
            {photos.length > 1 ? (
              <div className={galleryCss.switcher} role="tablist" aria-label="Фото чека">
                {photos.map((fileId, index) => {
                  const selected = fileId === activePhoto;
                  return (
                    <Button
                      key={fileId}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      size="sm"
                      variant={selected ? 'primary' : 'secondary'}
                      className={galleryCss.chip}
                      onClick={() => setPhotoId(fileId)}
                    >
                      Фото {index + 1}
                    </Button>
                  );
                })}
              </div>
            ) : null}
            <FileBody key={activePhoto} fileId={activePhoto} />
            {onDiscard ? (
              <Button type="button" variant="danger" loading={discarding} onClick={onDiscard}>
                Удалить чек
              </Button>
            ) : null}
          </Stack>
        </Sheet>
      ) : null}
    </section>
  );
}
