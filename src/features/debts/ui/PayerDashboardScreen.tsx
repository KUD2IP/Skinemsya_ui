import { useEffect, useMemo, useState } from 'react';
import { CaretDown, CaretRight } from '@phosphor-icons/react';
import type { DebtResponse, EventResponse } from '@/shared/api';
import { groupKeys, useGroupMembersQuery } from '@/features/groups/api/queries';
import {
  useConfirmAll,
  useConfirmPayer,
  useDispute,
} from '@/features/payments/api/queries';
import { isApiError } from '@/shared/api';
import { debtStatusLabel, eventStatusLabel, formatMoney, haptics, memberDisplayLabel, paymentStatusLabel, useScreenRefresh, zeroDebtStatusLabel } from '@/shared/lib';
import {
  Badge,
  Button,
  EmptyState,
  Icon,
  RefreshIconButton,
  Screen,
  SkeletonCard,
  SkeletonList,
  Stack,
  toast,
} from '@/shared/ui';
import { eventKeys, useCloseEvent } from '@/features/events/api/queries';
import { EventCapacityBar } from '@/features/events/ui/EventCapacityBar';
import { DeleteEventControl } from '@/features/events/ui/DeleteEventControl';
import { EventListBack } from '@/features/events/ui/EventListBack';
import { RevertToDraftControl } from '@/features/events/ui/RevertToDraftControl';
import { FilePreview } from '@/features/files/ui/FilePreview';
import { positionKeys, usePositionsQuery } from '@/features/positions/api/queries';
import { SelectionSummary } from '@/features/selections/ui/SelectionSummary';
import { selectionItemsForUser } from '@/features/selections/model/selectionSummary';
import { useSelectionReopen } from '@/features/selections/model/useSelectionReopen';
import { EventSelectionOverview } from '@/features/selections/ui/EventSelectionOverview';
import {
  debtKeys,
  useEventDebtsQuery,
  useParticipantsStatusQuery,
  useRemindMutation,
} from '../api/queries';
import * as css from './PayerDashboardScreen.css';

interface PayerDashboardScreenProps {
  groupId: number;
  eventId: number;
  event: EventResponse;
  currentUserId?: number;
}

function participantBadgeTone(
  debt: DebtResponse | undefined,
  fallbackDebtStatus: string,
): 'neutral' | 'warning' | 'success' | 'danger' {
  if (debt?.paymentStatus === 'DISPUTED') {
    return 'danger';
  }
  if (debt?.paymentStatus === 'DEBTOR_CONFIRMED') {
    return 'warning';
  }
  const status = debt?.status ?? fallbackDebtStatus;
  if (status === 'PAID') {
    return 'success';
  }
  if (status === 'PENDING_CONFIRMATION') {
    return 'warning';
  }
  return 'neutral';
}

function canPayerConfirm(debt: DebtResponse): boolean {
  return debt.status === 'PENDING_CONFIRMATION'
    && (!debt.paymentStatus || debt.paymentStatus === 'DEBTOR_CONFIRMED' || debt.paymentStatus === 'DISPUTED');
}

function canPayerDispute(debt: DebtResponse): boolean {
  return debt.status === 'PENDING_CONFIRMATION'
    && (!debt.paymentStatus || debt.paymentStatus === 'DEBTOR_CONFIRMED');
}

function shouldShowPaymentProof(debt: DebtResponse): boolean {
  return debt.screenshotFileId != null
    && (debt.paymentStatus === 'DEBTOR_CONFIRMED' || debt.paymentStatus === 'DISPUTED');
}

function participantStatusLabel(
  debt: DebtResponse | undefined,
  fallbackDebtStatus: string,
  selectionCompleted: boolean,
  eventStatus: EventResponse['status'],
): string {
  if (debt?.paymentStatus === 'DISPUTED') {
    return paymentStatusLabel('DISPUTED');
  }
  if (debt?.paymentStatus === 'DEBTOR_CONFIRMED' || debt?.status === 'PENDING_CONFIRMATION') {
    return paymentStatusLabel('DEBTOR_CONFIRMED');
  }
  if (debt?.status === 'PAID') {
    return debtStatusLabel('PAID');
  }
  if (debt?.status === 'UNPAID' && (eventStatus === 'CALCULATED' || selectionCompleted)) {
    return debtStatusLabel('UNPAID');
  }
  if (!selectionCompleted) {
    return 'Выбирает';
  }
  const status = debt?.status ?? fallbackDebtStatus;
  if (!status || status === 'NONE') {
    return zeroDebtStatusLabel(true);
  }
  return debtStatusLabel(status);
}

export function PayerDashboardScreen({
  groupId,
  eventId,
  event,
  currentUserId,
}: PayerDashboardScreenProps) {
  const { data: status, isLoading, isError } = useParticipantsStatusQuery(eventId);
  const { data: debts, refetch: refetchDebts } = useEventDebtsQuery(eventId);
  const { refresh, refreshing } = useScreenRefresh([
    debtKeys.participants(eventId),
    debtKeys.byEvent(eventId),
    groupKeys.members(groupId),
    positionKeys.byEvent(eventId),
    eventKeys.detail(eventId),
  ]);
  const { data: members } = useGroupMembersQuery(groupId);
  const { data: positions } = usePositionsQuery(eventId, {
    refetchInterval: event.status === 'DISTRIBUTION' ? 5000 : false,
  });
  const { canReopen, handleReopen } = useSelectionReopen(eventId, groupId, event.status, debts);
  const remind = useRemindMutation(eventId);
  const confirmAll = useConfirmAll(eventId, groupId);
  const confirmPayer = useConfirmPayer(eventId, groupId);
  const dispute = useDispute(eventId, groupId);
  const closeEvent = useCloseEvent(eventId, groupId);

  const memberMap = useMemo(
    () => new Map((members ?? []).map((m) => [m.userId, m])),
    [members],
  );

  const pendingDebts = useMemo(
    () =>
      (debts ?? []).filter(
        (debt) => debt.status === 'PENDING_CONFIRMATION' && debt.creditorId === currentUserId,
      ),
    [debts, currentUserId],
  );

  useEffect(() => {
    if (pendingDebts.length === 0) return;

    const poll = () => void refetchDebts();
    const onVisible = () => {
      if (document.visibilityState === 'visible') poll();
    };

    document.addEventListener('visibilitychange', onVisible);
    const intervalId = window.setInterval(poll, 3_000);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(intervalId);
    };
  }, [pendingDebts.length, refetchDebts]);

  // В составном сборе закрывает только создатель; сервер закрывает, когда оплачены все долги сбора.
  const isCloser = event.composite
    ? currentUserId === event.createdBy
    : currentUserId === event.payerId || currentUserId === event.createdBy;
  const allDebtsPaid = (debts ?? []).every((debt) => debt.status === 'PAID');
  const canCloseEvent = event.status === 'CALCULATED' && isCloser && allDebtsPaid;
  const myIncomingPaid =
    (debts ?? []).filter((debt) => debt.creditorId === currentUserId).every((debt) => debt.status === 'PAID');
  const closeHint =
    event.status !== 'CALCULATED' || canCloseEvent
      ? null
      : !isCloser
        ? myIncomingPaid
          ? 'Ваши переводы получены. Сбор закроет создатель.'
          : 'Сбор закроет создатель, когда все переводы подтвердятся.'
        : 'Закрыть сбор можно, когда все переводы подтверждены.';

  const handleConfirmAll = async () => {
    try {
      await confirmAll.mutateAsync();
      haptics.success();
      toast.success('Все переводы подтверждены');
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось подтвердить');
    }
  };

  const handleConfirmOne = async (debtId: number) => {
    try {
      await confirmPayer.mutateAsync(debtId);
      haptics.success();
      toast.success('Подтверждено');
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось подтвердить');
    }
  };

  const handleDispute = async (debtId: number) => {
    try {
      await dispute.mutateAsync(debtId);
      haptics.success();
      toast.success('Отмечено как не пришедшее');
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось отметить');
    }
  };

  const handleRemind = async () => {
    try {
      await remind.mutateAsync();
      haptics.success();
      toast.success('Напоминание отправлено');
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось отправить напоминание');
    }
  };

  const handleCloseEvent = async () => {
    try {
      await closeEvent.mutateAsync();
      haptics.success();
      toast.success('Сбор закрыт');
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось закрыть сбор');
    }
  };

  const completedPayments = status?.completedSelections ?? 0;
  const totalParticipants = status?.totalParticipants ?? 0;
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const mySelectionCompleted =
    status?.participants.find((participant) => participant.userId === currentUserId)?.selectionCompleted ?? false;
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
  const personLabel = (userId: number) => {
    if (userId === currentUserId) return 'Вы';
    const member = memberMap.get(userId);
    return member
      ? memberDisplayLabel(member.displayName, member.telegramUsername)
      : `Участник #${userId}`;
  };

  const toggleExpanded = (id: number) => {
    setExpandedId((current) => (current === id ? null : id));
  };

  return (
    <Screen
      title={event.name}
      subtitle={eventStatusLabel(event.status)}
      headerLeading={<EventListBack groupId={groupId} oneOff={event.oneOff} />}
      refreshing={refreshing && !isLoading}
      headerAction={<RefreshIconButton refreshing={refreshing} onRefresh={() => void refresh()} />}
    >
      {isLoading ? (
        <Stack gap={4}>
          <SkeletonCard lines={1} />
          <SkeletonList rows={3} />
        </Stack>
      ) : isError || !status ? (
        <EmptyState
          title="Не удалось загрузить статусы"
          actions={
            <Button variant="secondary" loading={refreshing} onClick={() => void refresh()}>
              Повторить
            </Button>
          }
        />
      ) : (
        <div className={css.body}>
          <EventCapacityBar event={event} currentUserId={currentUserId} />
          <Stack gap={2}>
            <p className={css.progress}>
              {event.status === 'DISTRIBUTION'
                ? `${completedPayments} из ${status.joinedCount ?? totalParticipants} выбрали`
                : 'Проверь переводы участников'}
            </p>
            <p className={css.progressMeta}>
              {event.status === 'DISTRIBUTION'
                ? 'Участники выбирают позиции'
                : 'Подтверди получение или отметь проблему'}
            </p>
          </Stack>

          <div className={css.toolbar}>
            {pendingDebts.length > 0 ? (
              <Button
                type="button"
                loading={confirmAll.isPending}
                onClick={() => void handleConfirmAll()}
              >
                Всё на месте
              </Button>
            ) : null}
            {canCloseEvent ? (
              <Button
                type="button"
                variant="tonal"
                loading={closeEvent.isPending}
                onClick={() => void handleCloseEvent()}
              >
                Сбор закрыт
              </Button>
            ) : null}
            <Button
              type="button"
              variant="secondary"
              loading={remind.isPending}
              onClick={() => void handleRemind()}
            >
              Напомнить
            </Button>
          </div>
          {closeHint ? <p className={css.progressMeta}>{closeHint}</p> : null}

          {event.status === 'DISTRIBUTION' && !mySelectionCompleted ? (
            <Button type="button" fullWidth onClick={() => void handleReopen()}>
              Выбрать свои позиции
            </Button>
          ) : (
            <SelectionSummary
              title="Твои позиции"
              items={myItems}
              emptyText="Вы ничего не выбрали"
              editLabel="Изменить выбор"
              onEdit={canReopen ? () => void handleReopen() : undefined}
            />
          )}

          <EventSelectionOverview positions={positions} personLabel={personLabel} />

          <Stack gap={3}>
            <span className={css.sectionTitle}>Участники</span>
            {status.participants
              .filter((p) => p.userId !== currentUserId)
              .map((participant) => {
                const debt = (debts ?? []).find(
                  (item) => item.debtorId === participant.userId && item.creditorId === currentUserId,
                );
                const label = personLabel(participant.userId);
                const statusLabel = participantStatusLabel(
                  debt,
                  participant.debtStatus,
                  participant.selectionCompleted,
                  event.status,
                );
                const showConfirm = debt ? canPayerConfirm(debt) : false;
                const showDispute = debt ? canPayerDispute(debt) : false;
                const participantItems = selectionItemsForUser(
                  positions,
                  participant.userId,
                  status.expectedParticipantCount ?? event.expectedParticipantCount,
                  currentUserId,
                  event.payerId,
                );
                const isExpanded = expandedId === participant.userId;

                return (
                  <div key={participant.userId} className={css.participantRow}>
                    <button
                      type="button"
                      className={css.participantHeader}
                      aria-expanded={isExpanded}
                      onClick={() => {
                        toggleExpanded(participant.userId);
                      }}
                    >
                      <Icon
                        icon={isExpanded ? CaretDown : CaretRight}
                        size="sm"
                        className={css.caret}
                      />
                      <div className={css.participantMain}>
                        <span className={css.participantName}>{label}</span>
                        {debt ? (
                          <span className={css.participantAmount}>{formatMoney(debt.amountKopecks)}</span>
                        ) : null}
                      </div>
                      <Badge tone={participantBadgeTone(debt, participant.debtStatus)}>
                        {statusLabel}
                      </Badge>
                    </button>
                    {isExpanded ? (
                      <SelectionSummary items={participantItems} variant="plain" />
                    ) : null}
                    {debt && shouldShowPaymentProof(debt) ? (
                      <FilePreview
                        fileId={debt.screenshotFileId!}
                        variant="link"
                        linkLabel="Чек перевода"
                        sheetTitle="Чек перевода"
                      />
                    ) : null}
                    {showConfirm || showDispute ? (
                      <div
                        className={css.actionRow}
                        onClick={(event) => event.stopPropagation()}
                      >
                        {showConfirm ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="tonal"
                            fullWidth
                            loading={confirmPayer.isPending}
                            onClick={() => void handleConfirmOne(debt!.id)}
                          >
                            Всё на месте
                          </Button>
                        ) : null}
                        {showDispute ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            fullWidth
                            loading={dispute.isPending}
                            onClick={() => void handleDispute(debt!.id)}
                          >
                            Не пришло
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
          </Stack>
          <RevertToDraftControl groupId={groupId} event={event} currentUserId={currentUserId} />
          <DeleteEventControl groupId={groupId} event={event} currentUserId={currentUserId} />
        </div>
      )}
    </Screen>
  );
}
