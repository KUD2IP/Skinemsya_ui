import { useEffect, useState } from 'react';
import { Receipt } from '@phosphor-icons/react';
import { FileBody, loadFilePreview } from '@/features/files/ui/FilePreview';
import { Button, Icon, Sheet, Stack } from '@/shared/ui';
import * as css from './ReceiptGallery.css';

export interface ReceiptGalleryItem {
  id: number;
  fileId: number;
  fileIds?: number[];
}

interface ReceiptGalleryProps {
  receipts: ReceiptGalleryItem[];
  onDiscard?: (receiptId: number) => void;
  discardPendingId?: number | null;
}

function photosOf(receipt: ReceiptGalleryItem): number[] {
  if (receipt.fileIds && receipt.fileIds.length > 0) return receipt.fileIds;
  return [receipt.fileId];
}

export function ReceiptGallery({ receipts, onDiscard, discardPendingId }: ReceiptGalleryProps) {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [photoId, setPhotoId] = useState<number | null>(null);
  const active = receipts.find((receipt) => receipt.id === selectedId) ?? receipts[0];
  const photos = active ? photosOf(active) : [];
  const activePhoto = photos.find((id) => id === photoId) ?? photos[0];

  useEffect(() => {
    for (const receipt of receipts) {
      for (const fileId of photosOf(receipt)) void loadFilePreview(fileId);
    }
  }, [receipts]);

  if (!active || activePhoto == null) return null;

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        fullWidth
        className={css.openButton}
        leftIcon={<Icon icon={Receipt} size="sm" />}
        onClick={() => setOpen(true)}
      >
        {receipts.length > 1 ? `Чеки сбора · ${receipts.length}` : 'Посмотреть чек'}
      </Button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={receipts.length > 1 ? `Чек ${receipts.findIndex((receipt) => receipt.id === active.id) + 1}` : 'Чек'}
      >
        <Stack gap={4}>
          {receipts.length > 1 ? (
            <div className={css.switcher} role="tablist" aria-label="Чеки сбора">
              {receipts.map((receipt, index) => {
                const selected = receipt.id === active.id;
                return (
                  <Button
                    key={receipt.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    size="md"
                    variant={selected ? 'primary' : 'secondary'}
                    className={css.chip}
                    onClick={() => {
                      setSelectedId(receipt.id);
                      setPhotoId(null);
                    }}
                  >
                    Чек {index + 1}
                  </Button>
                );
              })}
            </div>
          ) : null}
          {photos.length > 1 ? (
            <div className={css.switcher} role="tablist" aria-label="Фото чека">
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
                    className={css.chip}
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
            <Button
              type="button"
              variant="danger"
              loading={discardPendingId === active.id}
              onClick={() => onDiscard(active.id)}
            >
              Удалить чек
            </Button>
          ) : null}
        </Stack>
      </Sheet>
    </>
  );
}
