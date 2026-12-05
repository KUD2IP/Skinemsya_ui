import { useEffect, useMemo, useState } from 'react';
import { Button, Sheet, Stack } from '@/shared/ui';
import * as css from './EventPositionsScreen.css';

interface PhotoOrderSheetProps {
  files: File[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (files: File[]) => void;
}

export function PhotoOrderSheet({ files, open, onOpenChange, onConfirm }: PhotoOrderSheetProps) {
  const [order, setOrder] = useState<File[]>(files);

  useEffect(() => {
    if (open) setOrder(files);
  }, [open, files]);

  const previews = useMemo(() => order.map((file) => URL.createObjectURL(file)), [order]);

  useEffect(() => {
    return () => {
      for (const url of previews) URL.revokeObjectURL(url);
    };
  }, [previews]);

  const move = (index: number, direction: -1 | 1) => {
    const next = index + direction;
    if (next < 0 || next >= order.length) return;
    const copy = order.slice();
    const [item] = copy.splice(index, 1);
    copy.splice(next, 0, item);
    setOrder(copy);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Порядок фото"
      description="Сверху вниз, как на чеке. Общие строки соседних фото не задвоятся."
    >
      <Stack gap={3}>
        {order.map((file, index) => (
          <div key={`${file.name}-${file.size}-${index}`} className={css.photoOrderRow}>
            <img src={previews[index]} alt="" className={css.photoThumb} />
            <Stack gap={2} flex={1}>
              <span>
                {index + 1}. {index === 0 ? 'Верх чека' : index === order.length - 1 ? 'Низ чека' : 'Дальше'}
              </span>
              <Stack gap={2}>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  Выше
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={index === order.length - 1}
                  onClick={() => move(index, 1)}
                >
                  Ниже
                </Button>
              </Stack>
            </Stack>
          </div>
        ))}
        <Button type="button" fullWidth onClick={() => onConfirm(order)}>
          Разобрать чек
        </Button>
      </Stack>
    </Sheet>
  );
}
