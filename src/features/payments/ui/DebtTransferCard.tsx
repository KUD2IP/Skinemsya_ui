import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy } from '@phosphor-icons/react';
import { useUploadFile } from '@/features/files/api/queries';
import { FilePreview } from '@/features/files/ui/FilePreview';
import { preferredBankLabel } from '@/features/profile/model/banks';
import { isApiError, type PaymentStatus } from '@/shared/api';
import { formatMoney, formatPhone, haptics } from '@/shared/lib';
import { Button, Icon, IconButton, Stack, toast } from '@/shared/ui';
import { useConfirmDebtor, usePaymentDetailsQuery } from '../api/queries';
import { useEventDebtsQuery } from '@/features/debts/api/queries';
import * as css from './PaymentScreen.css';

interface DebtTransferCardProps {
  debtId: number;
  eventId: number;
  groupId: number;
}

function paymentStatusMessage(status: PaymentStatus): string | null {
  switch (status) {
    case 'DEBTOR_CONFIRMED':
      return 'Перевод отправлен. Ожидаем подтверждение от плательщика.';
    case 'PAYER_CONFIRMED':
      return 'Плательщик подтвердил перевод.';
    case 'DISPUTED':
      return 'Плательщик не увидел перевод. Отправь перевод снова.';
    default:
      return null;
  }
}

export function DebtTransferCard({ debtId, eventId, groupId }: DebtTransferCardProps) {
  const { data: details, isError, refetch } = usePaymentDetailsQuery(debtId);
  const { data: debts } = useEventDebtsQuery(eventId);
  const uploadFile = useUploadFile();
  const confirmDebtor = useConfirmDebtor(debtId, eventId, groupId);
  const inputRef = useRef<HTMLInputElement>(null);
  const [screenshotFileId, setScreenshotFileId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);

  const paymentStatus = details?.status;
  const isWaitingForPayer = paymentStatus === 'DEBTOR_CONFIRMED';
  const isConfirmed = paymentStatus === 'PAYER_CONFIRMED';
  const canSubmit = !isWaitingForPayer && !isConfirmed;
  const statusMessage = paymentStatus ? paymentStatusMessage(paymentStatus) : null;
  const receiptFileId = useMemo(() => {
    const fromDebt = debts?.find((debt) => debt.id === debtId)?.screenshotFileId;
    return screenshotFileId ?? fromDebt ?? null;
  }, [debts, debtId, screenshotFileId]);

  useEffect(() => {
    if (paymentStatus === 'DISPUTED' || paymentStatus === 'CREATED') {
      setScreenshotFileId(null);
    }
  }, [paymentStatus]);

  useEffect(() => {
    if (!isWaitingForPayer) return;
    const intervalId = window.setInterval(() => void refetch(), 3_000);
    return () => window.clearInterval(intervalId);
  }, [isWaitingForPayer, refetch]);

  if (isError || !details) return null;

  const copyPhone = async () => {
    if (!details.phone) return;
    try {
      await navigator.clipboard.writeText(details.phone);
      haptics.success();
      toast.success('Телефон скопирован');
    } catch {
      toast.error('Не удалось скопировать');
    }
  };

  const handleScreenshot = async (file: File) => {
    setUploading(true);
    try {
      const uploaded = await uploadFile.mutateAsync({ file, purpose: 'payment-proof' });
      setScreenshotFileId(uploaded.id);
      haptics.success();
      toast.success('Чек перевода загружен');
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось загрузить чек перевода');
    } finally {
      setUploading(false);
    }
  };

  const handleConfirm = async () => {
    try {
      await confirmDebtor.mutateAsync(screenshotFileId != null ? { screenshotFileId } : {});
      haptics.success();
      toast.success('Отправлено на проверку');
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось отправить');
    }
  };

  return (
    <Stack gap={4}>
      <div className={css.amountBlock}>
        <span className={css.amountLabel}>К переводу</span>
        <span className={css.amountValue}>{formatMoney(details.amountKopecks)}</span>
      </div>
      <div className={css.detailsCard}>
        <Stack gap={3}>
          <span className={css.creditorName}>{details.creditorName}</span>
          {details.preferredBank ? (
            <Stack gap={1}>
              <span className={css.detailLabel}>Банк</span>
              <p className={css.detailsText}>{preferredBankLabel(details.preferredBank)}</p>
            </Stack>
          ) : null}
          {details.phone ? (
            <div className={css.detailRow}>
              <Stack gap={1} flex={1}>
                <span className={css.detailLabel}>Телефон для СБП</span>
                <p className={css.detailsText}>{formatPhone(details.phone)}</p>
              </Stack>
              <IconButton variant="bare" aria-label="Скопировать телефон" onClick={() => void copyPhone()}>
                <Icon icon={Copy} size="sm" />
              </IconButton>
            </div>
          ) : null}
        </Stack>
      </div>
      {canSubmit ? (
        <>
          <p className={css.hint}>
            {paymentStatus === 'DISPUTED'
              ? 'Отправь перевод повторно. Чек можно прикрепить, но это необязательно'
              : 'Переведи в банке и нажми «Отправил». Чек можно прикрепить, но это необязательно'}
          </p>
          <input
            ref={inputRef}
            type="file"
            accept="image/*,application/pdf,.pdf"
            className={css.hiddenInput}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleScreenshot(file);
              event.target.value = '';
            }}
          />
          <Button type="button" variant="secondary" loading={uploading} onClick={() => inputRef.current?.click()}>
            {receiptFileId ? 'Заменить чек перевода' : 'Прикрепить чек перевода'}
          </Button>
          {receiptFileId != null ? (
            <FilePreview fileId={receiptFileId} variant="link" linkLabel="Чек перевода" sheetTitle="Чек перевода" />
          ) : null}
          <Button type="button" fullWidth loading={confirmDebtor.isPending} onClick={() => void handleConfirm()}>
            Отправил
          </Button>
        </>
      ) : statusMessage ? (
        <div className={isConfirmed ? css.statusCardSuccess : css.statusCardWaiting}>
          <p className={css.statusMessage}>{statusMessage}</p>
        </div>
      ) : null}
    </Stack>
  );
}
