import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { PositionResponse } from '@/shared/api';
import { useUpdatePosition } from '../api/queries';
import { isApiError } from '@/shared/api';
import { haptics, rublesToKopecks } from '@/shared/lib';
import { Button, FieldGroup, Input, SelectField, Sheet, Stack, toast } from '@/shared/ui';

const schema = z.object({
  name: z.string().trim().min(1, 'Укажите название').max(255),
  quantity: z
    .string()
    .trim()
    .min(1, 'Укажите количество')
    .refine((v) => /^\d+$/.test(v) && Number(v) >= 1, 'Минимум 1'),
  priceRubles: z
    .string()
    .trim()
    .min(1, 'Укажите цену')
    .refine((v) => Number(v.replace(',', '.')) >= 0.01, 'Минимум 0.01'),
});

type FormValues = z.infer<typeof schema>;

interface PayerOption {
  value: number;
  label: string;
}

interface EditPositionSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: number;
  position: PositionResponse | null;
  composite: boolean;
  payerOptions: PayerOption[];
  defaultPayerId?: number;
}

function toPriceRubles(kopecks: number): string {
  return String(kopecks / 100).replace('.', ',');
}

export function EditPositionSheet({
  open,
  onOpenChange,
  eventId,
  position,
  composite,
  payerOptions,
  defaultPayerId,
}: EditPositionSheetProps) {
  const update = useUpdatePosition(eventId);
  const [payerId, setPayerId] = useState(0);
  const manualComposite = composite && position?.receiptId == null;
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', quantity: '1', priceRubles: '' },
  });

  useEffect(() => {
    if (open && position) {
      reset({
        name: position.name,
        quantity: String(position.quantity),
        priceRubles: toPriceRubles(position.totalPriceKopecks),
      });
      const initialPayerId = position.paidByUserId ?? defaultPayerId ?? 0;
      setPayerId(
        payerOptions.some((option) => option.value === initialPayerId)
          ? initialPayerId
          : (payerOptions[0]?.value ?? 0),
      );
    }
  }, [open, position, reset, payerOptions, defaultPayerId]);

  const onSubmit = handleSubmit(async (values) => {
    if (!position) return;
    if (manualComposite && !payerId) {
      toast.error('Выберите, кто оплатил позицию');
      return;
    }
    try {
      await update.mutateAsync({
        id: position.id,
        body: {
          name: values.name.trim(),
          quantity: Number.parseInt(values.quantity, 10),
          totalPriceKopecks: rublesToKopecks(values.priceRubles),
          payerId: manualComposite ? payerId : undefined,
        },
      });
      haptics.success();
      toast.success('Позиция обновлена');
      onOpenChange(false);
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось обновить позицию');
    }
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Изменить позицию">
      <form onSubmit={(e) => void onSubmit(e)}>
        <Stack gap={4}>
          <FieldGroup label="Название" error={errors.name?.message}>
            <Input {...register('name')} autoComplete="off" />
          </FieldGroup>
          <FieldGroup label="Количество" error={errors.quantity?.message}>
            <Input {...register('quantity')} inputMode="numeric" />
          </FieldGroup>
          <FieldGroup label="Сумма, ₽" error={errors.priceRubles?.message}>
            <Input {...register('priceRubles')} inputMode="decimal" />
          </FieldGroup>
          {manualComposite ? (
            <FieldGroup label="Кто оплатил">
              <SelectField
                ariaLabel="Кто оплатил позицию"
                pickerTitle="Кто оплатил"
                items={payerOptions}
                value={payerId || null}
                placeholder="Выберите участника"
                onChange={setPayerId}
              />
            </FieldGroup>
          ) : null}
          <Button
            type="submit"
            fullWidth
            loading={isSubmitting || update.isPending}
            disabled={manualComposite && !payerId}
          >
            Сохранить
          </Button>
        </Stack>
      </form>
    </Sheet>
  );
}
