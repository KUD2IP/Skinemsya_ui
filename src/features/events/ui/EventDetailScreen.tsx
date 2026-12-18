import { useEffect, useMemo, useState } from 'react';
import { useSearch } from '@tanstack/react-router';
import { CaretDown, CaretRight } from '@phosphor-icons/react';
import { PayerDashboardScreen, debtKeys, useParticipantsStatusQuery } from '@/features/debts';
import { useEventDebtsQuery } from '@/features/debts/api/queries';
import { groupKeys, useGroupMembersQuery } from '@/features/groups/api/queries';
import { EventPositionsScreen } from '@/features/positions';
import { EventListBack } from './EventListBack';
import { positionKeys, usePositionsQuery } from '@/features/positions/api/queries';
import { PaymentScreen } from '@/features/payments';
import { EventSelectionScreen } from '@/features/selections/ui/EventSelectionScreen';
import { SelectionSummary } from '@/features/selections/ui/SelectionSummary';
import { canReopenSelection, selectionItemsForUser } from '@/features/selections/model/selectionSummary';
import { useSelectionReopen } from '@/features/selections/model/useSelectionReopen';
import { eventKeys, useEventQuery, useJoinEvent } from '../api/queries';
import { canJoinEvent } from '../model/eventRoster';
import { EventCapacityBar } from './EventCapacityBar';
import { DeleteEventControl } from './DeleteEventControl';
import { RevertToDraftControl } from './RevertToDraftControl';
import { EventDetailSkeleton } from './EventDetailSkeleton';
import * as css from './EventDetailScreen.css';
import type { EventResponse } from '@/shared/api';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Icon,
  RefreshIconButton,
  Screen,
  Stack,
} from '@/shared/ui';
import {
  debtStatusLabel,
  eventStatusLabel,
  formatDateTime,
  formatMoney,
  memberDisplayLabel,
  useScreenRefresh,
  zeroDebtStatusLabel,
} from '@/shared/lib';

interface EventDetailScreenProps {
  groupId: number;
  eventId: number;
  currentUserId?: number;
}

function CompletedEventSummary({
  groupId,
  event,
  currentUserId,
}: {
  groupId: number;
  event: EventResponse;
  currentUserId?: number;
}) {
  const { data: debts } = useEventDebtsQuery(event.id);
  const { data: members } = useGroupMembersQuery(groupId);
  const { data: positions } = usePositionsQuery(event.id);
  const { data: participantsStatus } = useParticipantsStatusQuery(event.id);
  const { refresh, refreshing } = useScreenRefresh([
    eventKeys.detail(event.id),
    debtKeys.byEvent(event.id),
    debtKeys.participants(event.id),
    groupKeys.members(groupId),
    positionKeys.byEvent(event.id),
  ]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const participantCount = event.expectedParticipantCount;

  const memberMap = useMemo(
    () => new Map((members ?? []).map((member) => [member.userId, member])),
    [members],
  );

  const people = useMemo(() => {
    const byId = new Map(
      (participantsStatus?.participants ?? []).map((participant) => [participant.userId, participant]),
    );
    if (!byId.has(event.payerId)) {
      byId.set(event.payerId, {
        userId: event.payerId,
        selectionCompleted: true,
        debtStatus: '',
      });
    }
    for (const debt of debts ?? []) {
      if (!byId.has(debt.debtorId)) {
        byId.set(debt.debtorId, {
          userId: debt.debtorId,
          selectionCompleted: true,
          debtStatus: debt.status,
        });
      }
    }
    return [...byId.values()].sort((left, right) => {
      if (left.userId === event.payerId) return -1;
      if (right.userId === event.payerId) return 1;
      return 0;
    });
  }, [debts, event.payerId, participantsStatus?.participants]);

  const personLabel = (userId: number) => {
    if (userId === currentUserId) return 'Вы';
    const member = memberMap.get(userId);
    return member
      ? memberDisplayLabel(member.displayName, member.telegramUsername)
      : `Участник #${userId}`;
  };

  return (
    <Screen
      title={event.name}
      subtitle={`${eventStatusLabel(event.status)} · ${formatDateTime(event.updatedAt)}`}
      headerLeading={
        <EventListBack groupId={groupId} oneOff={event?.oneOff} />
      }
      refreshing={refreshing}
      headerAction={<RefreshIconButton refreshing={refreshing} onRefresh={() => void refresh()} />}
    >
      <Stack gap={6}>
        <EventCapacityBar event={event} currentUserId={currentUserId} />

        <Stack gap={3}>
          <span className={css.meta}>Итоги по участникам</span>
          {people.map((person) => {
            const isPayer = person.userId === event.payerId;
            const debt = (debts ?? []).find((item) => item.debtorId === person.userId);
            const items = selectionItemsForUser(
              positions,
              person.userId,
              participantCount,
              currentUserId,
              event.payerId,
            );
            const isExpanded = expandedId === person.userId;

            return (
              <div key={person.userId} className={css.participantRow}>
                <button
                  type="button"
                  className={css.participantHeader}
                  aria-expanded={isExpanded}
                  onClick={() => {
                    setExpandedId((current) => (current === person.userId ? null : person.userId));
                  }}
                >
                  <Icon
                    icon={isExpanded ? CaretDown : CaretRight}
                    size="sm"
                    className={css.caret}
                  />
                  <div className={css.participantMain}>
                    <span className={css.participantName}>{personLabel(person.userId)}</span>
                    {debt ? (
                      <span className={css.participantAmount}>{formatMoney(debt.amountKopecks)}</span>
                    ) : isPayer ? (
                      <span className={css.participantAmount}>Платил</span>
                    ) : null}
                  </div>
                  <Badge tone={isPayer ? 'brand' : 'success'}>
                    {isPayer
                      ? 'Плательщик'
                      : debt
                        ? debtStatusLabel(debt.status)
                        : zeroDebtStatusLabel(person.selectionCompleted)}
                  </Badge>
                </button>
                {isExpanded ? <SelectionSummary items={items} variant="plain" /> : null}
              </div>
            );
          })}
        </Stack>
        <DeleteEventControl groupId={groupId} event={event} currentUserId={currentUserId} />
      </Stack>
    </Screen>
  );
}

function PayerWaitScreen({
  groupId,
  event,
  currentUserId,
  selectionCompleted,
}: {
  groupId: number;
  event: EventResponse;
  currentUserId?: number;
  selectionCompleted: boolean;
}) {
  const { data: positions, isLoading: positionsLoading } = usePositionsQuery(event.id);
  const { data: debts } = useEventDebtsQuery(event.id);
  const { refresh, refreshing } = useScreenRefresh([
    eventKeys.detail(event.id),
    positionKeys.byEvent(event.id),
    debtKeys.byEvent(event.id),
  ]);
  const { canReopen, handleReopen } = useSelectionReopen(event.id, groupId, event.status, debts);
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

  // Вошёл после того, как все остальные подтвердили выбор: даём взять то, что осталось.
  const lateJoiner = !selectionCompleted && canReopen;
  if (lateJoiner && positionsLoading) return <EventDetailSkeleton />;
  const hasFreeUnits = (positions ?? []).some(
    (position) => !position.shared && (position.remainingQuantity ?? 0) > 0,
  );
  if (lateJoiner && hasFreeUnits) {
    return (
      <EventSelectionScreen
        groupId={groupId}
        eventId={event.id}
        event={event}
        currentUserId={currentUserId}
      />
    );
  }

  return (
    <Screen
      title={event.name}
      subtitle={eventStatusLabel(event.status)}
      headerLeading={
        <EventListBack groupId={groupId} oneOff={event?.oneOff} />
      }
      refreshing={refreshing}
      headerAction={<RefreshIconButton refreshing={refreshing} onRefresh={() => void refresh()} />}
    >
      <Stack gap={4}>
        <EventCapacityBar event={event} currentUserId={currentUserId} />
        <Card padding="lg">
          <Stack gap={3}>
            <Badge tone="brand">{eventStatusLabel(event.status)}</Badge>
            <p className={css.description}>
              Вы в сборе с нулём. Плательщик проверит переводы.
            </p>
          </Stack>
        </Card>
        <SelectionSummary
          title="Твои позиции"
          items={myItems}
          onEdit={canReopen ? () => void handleReopen() : undefined}
        />
        <RevertToDraftControl groupId={groupId} event={event} currentUserId={currentUserId} />
        <DeleteEventControl groupId={groupId} event={event} currentUserId={currentUserId} />
      </Stack>
    </Screen>
  );
}

export function EventDetailScreen({ groupId, eventId, currentUserId }: EventDetailScreenProps) {
  const { edit } = useSearch({ from: '/app/groups/$groupId/events/$eventId' });
  const { data: event, isLoading, isError, refetch } = useEventQuery(eventId);
  const join = useJoinEvent(eventId, groupId);
  const { data: debts } = useEventDebtsQuery(eventId, event?.currentUserJoined === true);
  const { data: participantsStatus } = useParticipantsStatusQuery(eventId, event?.currentUserJoined === true);

  useEffect(() => {
    if (!event || !canJoinEvent(event) || join.isPending || join.isSuccess || join.isError) {
      return;
    }
    join.mutate();
  }, [event, join.isError, join.isPending, join.isSuccess, join.mutate]);

  if (isLoading) {
    return (
      <Screen
        title="Сбор"
        headerLeading={<EventListBack groupId={groupId} />}
      >
        <EventDetailSkeleton />
      </Screen>
    );
  }

  if (isError || !event) {
    return (
      <Screen
        title="Сбор"
        headerLeading={
          <EventListBack groupId={groupId} oneOff={event?.oneOff} />
        }
      >
        <EmptyState
          title="Сбор не найден"
          actions={
            <Button variant="secondary" onClick={() => void refetch()}>
              Повторить
            </Button>
          }
        />
      </Screen>
    );
  }

  if (!event.currentUserJoined) {
    const joining = join.isPending || (canJoinEvent(event) && !join.isError);
    return (
      <Screen
        title={event.name}
        headerLeading={
          <EventListBack groupId={groupId} oneOff={event?.oneOff} />
        }
      >
        {joining ? (
          <EventDetailSkeleton />
        ) : join.isError ? (
          <EmptyState
            title="Не удалось войти в сбор"
            actions={
              <Button variant="secondary" onClick={() => join.reset()}>
                Повторить
              </Button>
            }
          />
        ) : (
          <Stack gap={6}>
            <EmptyState
              title={event.status === 'COMPLETED' ? 'Вы не участвовали в этом сборе' : 'Сбор набран'}
              description={`${event.joinedCount}/${event.expectedParticipantCount} уже в сборе`}
            />
            <DeleteEventControl groupId={groupId} event={event} currentUserId={currentUserId} />
          </Stack>
        )}
      </Screen>
    );
  }

  const isPayer = currentUserId != null && event.payerId === currentUserId;
  const isOrganizer = currentUserId != null && event.createdBy === currentUserId;
  const myDebts = (debts ?? []).filter((debt) => debt.debtorId === currentUserId && debt.status !== 'PAID');
  const incomingDebts = (debts ?? []).filter((debt) => debt.creditorId === currentUserId);
  const mySelectionCompleted =
    participantsStatus?.participants.find((p) => p.userId === currentUserId)?.selectionCompleted ?? false;
  const controlsEvent = isPayer || isOrganizer;
  const showDashboard =
    myDebts.length === 0 && (controlsEvent || incomingDebts.length > 0);
  const inSelectionPhase = event.status === 'DISTRIBUTION' || event.status === 'CALCULATED';
  // Правка уже подтверждённого выбора закрыта, как только кто-то нажал «Отправил».
  const editingSelection =
    edit === true &&
    inSelectionPhase &&
    (!mySelectionCompleted || canReopenSelection(event.status, debts));

  const paymentScreen = myDebts[0] ? (
    <PaymentScreen
      groupId={groupId}
      eventId={eventId}
      event={event}
      debtId={myDebts[0].id}
      currentUserId={currentUserId}
    />
  ) : null;

  const dashboard = (
    <PayerDashboardScreen
      groupId={groupId}
      eventId={eventId}
      event={event}
      currentUserId={currentUserId}
    />
  );

  if (editingSelection) {
    return (
      <EventSelectionScreen
        groupId={groupId}
        eventId={eventId}
        event={event}
        currentUserId={currentUserId}
      />
    );
  }

  switch (event.status) {
    case 'DRAFT':
      return (
        <EventPositionsScreen
          groupId={groupId}
          eventId={eventId}
          event={event}
          currentUserId={currentUserId}
        />
      );
    case 'DISTRIBUTION':
      if (!mySelectionCompleted && !controlsEvent) {
        return (
          <EventSelectionScreen
            groupId={groupId}
            eventId={eventId}
            event={event}
            currentUserId={currentUserId}
          />
        );
      }
      if (paymentScreen) return paymentScreen;
      if (showDashboard) return dashboard;
      return (
        <EventSelectionScreen
          groupId={groupId}
          eventId={eventId}
          event={event}
          currentUserId={currentUserId}
        />
      );
    case 'CALCULATED':
      if (paymentScreen) return paymentScreen;
      if (showDashboard) return dashboard;
      return (
        <PayerWaitScreen
          groupId={groupId}
          event={event}
          currentUserId={currentUserId}
          selectionCompleted={mySelectionCompleted}
        />
      );
    case 'COMPLETED':
      return (
        <CompletedEventSummary
          groupId={groupId}
          event={event}
          currentUserId={currentUserId}
        />
      );
    default:
      return null;
  }
}
