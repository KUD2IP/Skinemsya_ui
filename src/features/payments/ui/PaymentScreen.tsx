import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy } from '@phosphor-icons/react';
import type { EventResponse, PaymentStatus } from '@/shared/api';
import { useUploadFile } from '@/features/files/api/queries';
import { FilePreview } from '@/features/files/ui/FilePreview';
import { isApiError } from '@/shared/api';
import { formatMoney, formatPhone, haptics, memberDisplayLabel, useScreenRefresh } from '@/shared/lib';
import {
  Button,
  EmptyState,
  Icon,
  IconButton,
  RefreshIconButton,
  Screen,
  Skeleton,
  SkeletonCard,
  Stack,
  toast,
} from '@/shared/ui';
import { paymentKeys, useConfirmDebtor, useConfirmPayer, useDispute, usePaymentDetailsQuery } from '../api/queries';
import { debtKeys, useEventDebtsQuery } from '@/features/debts/api/queries';
import { useGroupMembersQuery } from '@/features/groups/api/queries';
import { DebtTransferCard } from './DebtTransferCard';
import { eventKeys } from '@/features/events/api/queries';
import { positionKeys, usePositionsQuery } from '@/features/positions/api/queries';
import { SelectionSummary } from '@/features/selections/ui/SelectionSummary';
import { selectionItemsForUser } from '@/features/selections/model/selectionSummary';
import { useSelectionReopen } from '@/features/selections/model/useSelectionReopen';
import { EventSelectionOverview } from '@/features/selections/ui/EventSelectionOverview';
import { EventCapacityBar } from '@/features/events/ui/EventCapacityBar';
import { DeleteEventControl } from '@/features/events/ui/DeleteEventControl';
import { EventListBack } from '@/features/events/ui/EventListBack';
import { RevertToDraftControl } from '@/features/events/ui/RevertToDraftControl';
import { preferredBankLabel } from '@/features/profile/model/banks';
import * as css from './PaymentScreen.css';

interface PaymentScreenProps {
  groupId: number;
  eventId: number;
  event: EventResponse;
  debtId: number;
  currentUserId?: number;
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

export function PaymentScreen({
  groupId,
  eventId,
  event,
  debtId,
  currentUserId,
}: PaymentScreenProps) {
  const { data: details, isLoading, isError, refetch } = usePaymentDetailsQuery(debtId);
  const { data: positions } = usePositionsQuery(eventId);
  const { data: debts } = useEventDebtsQuery(eventId);
  const { refresh, refreshing } = useScreenRefresh([
    paymentKeys.details(debtId),
    positionKeys.byEvent(eventId),
    debtKeys.byEvent(eventId),
    eventKeys.detail(eventId),
  ]);
  const { canReopen, handleReopen } = useSelectionReopen(eventId, groupId, event.status, debts);
  const controlsEvent =
    currentUserId != null && (currentUserId === event.payerId || currentUserId === event.createdBy);
  const { data: members } = useGroupMembersQuery(groupId);
  const personLabel = (userId: number) => {
    if (userId === currentUserId) return 'Вы';
    const member = members?.find((item) => item.userId === userId);
    return member
      ? memberDisplayLabel(member.displayName, member.telegramUsername)
      : `Участник #${userId}`;
  };
  const uploadFile = useUploadFile();
  const confirmDebtor = useConfirmDebtor(debtId, eventId, groupId);
  const inputRef = useRef<HTMLInputElement>(null);
  const [screenshotFileId, setScreenshotFileId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const coveredShares = currentUserId === event.payerId
    ? 1 + Math.max(0, event.expectedParticipantCount - event.joinedCount)
    : 1;
  const myItems = selectionItemsForUser(
    positions,
    currentUserId,
    event.expectedParticipantCount,
    currentUserId,
    event.payerId,
    coveredShares,
  );

  const otherDebts = (debts ?? []).filter(
    (debt) => debt.debtorId === currentUserId && debt.id !== debtId,
  );
  const incomingDebts = event.composite
    ? (debts ?? []).filter((debt) => debt.creditorId === currentUserId)
    : [];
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

    const poll = () => void refetch();
    const onVisible = () => {
      if (document.visibilityState === 'visible') poll();
    };

    document.addEventListener('visibilitychange', onVisible);
    const intervalId = window.setInterval(poll, 3_000);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(intervalId);
    };
  }, [isWaitingForPayer, refetch]);

  const copyText = async (text: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(text);
      haptics.success();
      toast.success(successMessage);
    } catch {
      toast.error('Не удалось скопировать');
    }
  };

  const copyPhone = async () => {
    if (!details?.phone) return;
    await copyText(details.phone, 'Телефон скопирован');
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
      await confirmDebtor.mutateAsync(
        screenshotFileId != null ? { screenshotFileId } : {},
      );
      haptics.success();
      toast.success('Отправлено на проверку');
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось отправить');
    }
  };

  return (
    <Screen
      title={event.name}
      subtitle="Скинуть"
      headerLeading={<EventListBack groupId={groupId} oneOff={event.oneOff} />}
      refreshing={refreshing && !isLoading}
      headerAction={<RefreshIconButton refreshing={refreshing} onRefresh={() => void refresh()} />}
    >
      {isLoading ? (
        <Stack gap={6}>
          <Skeleton height={10} radius="full" />
          <SkeletonCard lines={2} action />
        </Stack>
      ) : isError || !details ? (
        <EmptyState
          title="Не удалось загрузить реквизиты"
          actions={
            <Button variant="secondary" loading={refreshing} onClick={() => void refresh()}>
              Повторить
            </Button>
          }
        />
      ) : (
        <Stack gap={6}>
          <EventCapacityBar event={event} currentUserId={currentUserId} />
          <div className={css.amountBlock}>
            <span className={css.amountLabel}>К переводу</span>
            <span className={css.amountValue}>{formatMoney(details.amountKopecks)}</span>
          </div>

          <div className={css.detailsCard}>
            <Stack gap={3}>
              <span className={css.creditorName}>{details.creditorName}</span>
              {details.preferredBank ? (
                <div className={css.detailRow}>
                  <Stack gap={1} flex={1}>
                    <span className={css.detailLabel}>Банк</span>
                    <p className={css.detailsText}>
                      {preferredBankLabel(details.preferredBank)}
                    </p>
                  </Stack>
                </div>
              ) : null}
              {details.phone ? (
                <div className={css.detailRow}>
                  <Stack gap={1} flex={1}>
                    <span className={css.detailLabel}>Телефон для СБП</span>
                    <p className={css.detailsText}>{formatPhone(details.phone)}</p>
                  </Stack>
                  <IconButton
                    variant="bare"
                    aria-label="Скопировать телефон"
                    onClick={() => void copyPhone()}
                  >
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
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleScreenshot(file);
                  e.target.value = '';
                }}
              />

              <Button
                type="button"
                variant="secondary"
                fullWidth
                loading={uploading}
                onClick={() => inputRef.current?.click()}
              >
                {receiptFileId ? 'Заменить чек перевода' : 'Прикрепить чек перевода'}
              </Button>
              {receiptFileId != null ? (
                <FilePreview
                  fileId={receiptFileId}
                  variant="link"
                  linkLabel="Чек перевода"
                  sheetTitle="Чек перевода"
                />
              ) : null}

              <Button
                type="button"
                fullWidth
                loading={confirmDebtor.isPending}
                onClick={() => void handleConfirm()}
              >
                Отправил
              </Button>
            </>
          ) : statusMessage ? (
            <Stack gap={3}>
              <div
                className={
                  isConfirmed ? css.statusCardSuccess : css.statusCardWaiting
                }
              >
                <p className={css.statusMessage}>{statusMessage}</p>
              </div>
              {receiptFileId != null ? (
                <FilePreview
                  fileId={receiptFileId}
                  variant="link"
                  linkLabel="Чек перевода"
                  sheetTitle="Чек перевода"
                />
              ) : null}
            </Stack>
          ) : null}
          {otherDebts.map((debt) => (
            <DebtTransferCard key={debt.id} debtId={debt.id} eventId={eventId} groupId={groupId} />
          ))}
          {incomingDebts.length > 0 ? (
            <IncomingTransfers eventId={eventId} groupId={groupId} currentUserId={currentUserId} />
          ) : null}
          <SelectionSummary
            title="Твои позиции"
            items={myItems}
            onEdit={canReopen ? () => void handleReopen() : undefined}
          />
          {controlsEvent ? (
            <EventSelectionOverview positions={positions} personLabel={personLabel} />
          ) : null}
          <RevertToDraftControl groupId={groupId} event={event} currentUserId={currentUserId} />
          <DeleteEventControl groupId={groupId} event={event} currentUserId={currentUserId} />
        </Stack>
      )}
    </Screen>
  );
}

function IncomingTransfers({
  eventId,
  groupId,
  currentUserId,
}: {
  eventId: number;
  groupId: number;
  currentUserId?: number;
}) {
  const { data: debts } = useEventDebtsQuery(eventId);
  const { data: members } = useGroupMembersQuery(groupId);
  const confirmPayer = useConfirmPayer(eventId, groupId);
  const dispute = useDispute(eventId, groupId);
  const incoming = (debts ?? []).filter((debt) => debt.creditorId === currentUserId);
  if (incoming.length === 0) return null;

  return (
    <Stack gap={3}>
      <span className={css.amountLabel}>Вам должны</span>
      {incoming.map((debt) => {
        const member = members?.find((item) => item.userId === debt.debtorId);
        const name = member
          ? memberDisplayLabel(member.displayName, member.telegramUsername)
          : `Участник #${debt.debtorId}`;
        const canConfirm =
          debt.status === 'PENDING_CONFIRMATION' &&
          (!debt.paymentStatus || debt.paymentStatus === 'DEBTOR_CONFIRMED' || debt.paymentStatus === 'DISPUTED');
        return (
          <div key={debt.id} className={css.detailsCard}>
            <Stack gap={2}>
              <span className={css.creditorName}>{name}</span>
              <span className={css.amountValue}>{formatMoney(debt.amountKopecks)}</span>
              {canConfirm ? (
                <Stack gap={2}>
                  <Button
                    type="button"
                    size="sm"
                    loading={confirmPayer.isPending}
                    onClick={() => void confirmPayer.mutateAsync(debt.id)}
                  >
                    Всё на месте
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    loading={dispute.isPending}
                    onClick={() => void dispute.mutateAsync(debt.id)}
                  >
                    Не пришло
                  </Button>
                </Stack>
              ) : (
                <span className={css.hint}>
                  {debt.status === 'PAID' ? 'Перевод подтверждён' : 'Ждём перевод'}
                </span>
              )}
            </Stack>
          </div>
        );
      })}
    </Stack>
  );
}
