import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import type { EventResponse, PositionResponse, ReceiptResponse } from '@/shared/api';
import { positionKeys, receiptKeys, useEventReceiptsQuery, usePositionsQuery } from '@/features/positions/api/queries';
import { eventKeys } from '@/features/events/api/queries';
import { ReceiptGroup } from '@/features/positions/ui/ReceiptGroup';
import { PaymentScreen } from '@/features/payments/ui/PaymentScreen';
import { debtKeys, useParticipantsStatusQuery, useEventDebtsQuery } from '@/features/debts/api/queries';
import { isApiError } from '@/shared/api';
import { eventStatusLabel, formatMoney, haptics, positionUnitPriceKopecks, useScreenRefresh } from '@/shared/lib';
import {
  Button,
  EmptyState,
  RefreshIconButton,
  Screen,
  ScreenBack,
  SkeletonList,
  Stack,
  toast,
} from '@/shared/ui';
import { EventCapacityBar } from '@/features/events/ui/EventCapacityBar';
import { DeleteEventControl } from '@/features/events/ui/DeleteEventControl';
import { RevertToDraftControl } from '@/features/events/ui/RevertToDraftControl';
import { ContextHint } from '@/features/onboarding';
import { useCompleteSelection, useReopenSelection, useUpdateSelections } from '../api/queries';
import {
  leftoverQuantity,
  selectedShareKopecks,
  selectionItemsForUser,
  sharedShareKopecks,
} from '../model/selectionSummary';
import { useSelectionReopen } from '../model/useSelectionReopen';
import { SelectionSummary } from './SelectionSummary';
import * as css from './EventSelectionScreen.css';

interface EventSelectionScreenProps {
  groupId: number;
  eventId: number;
  event: EventResponse;
  currentUserId?: number;
}

function remainingFor(position: PositionResponse, currentUserId?: number): number {
  if (position.shared) return 0;
  if (position.remainingQuantity != null) return position.remainingQuantity;
  const total = Math.floor(position.quantity);
  const takenByOthers = (position.selectedBy ?? [])
    .filter((selector) => selector.userId !== currentUserId)
    .reduce((sum, selector) => sum + selector.quantity, 0);
  return Math.max(0, total - takenByOthers);
}

function isSoldOut(position: PositionResponse, currentUserId?: number): boolean {
  if (position.soldOut != null) return position.soldOut;
  const remaining = remainingFor(position, currentUserId);
  const mine = position.mySelectedQuantity ?? 0;
  return remaining <= 0 && mine <= 0;
}

function receiptPhotos(receipt: ReceiptResponse | undefined): number[] | undefined {
  if (!receipt) return undefined;
  if (receipt.fileIds && receipt.fileIds.length > 0) return receipt.fileIds;
  return [receipt.fileId];
}

function SelectionReceiptGroups({
  positions,
  receipts,
  currentUserId,
  payerId,
  participantCount,
  quantities,
  onAdjust,
}: {
  positions: PositionResponse[];
  receipts: ReceiptResponse[];
  currentUserId?: number;
  payerId?: number | null;
  participantCount: number;
  quantities: Record<number, number>;
  onAdjust: (positionId: number, delta: number, max: number) => void;
}) {
  const byReceipt = new Map<number, PositionResponse[]>();
  const manual: PositionResponse[] = [];
  for (const position of positions) {
    if (position.receiptId == null) {
      manual.push(position);
      continue;
    }
    const lines = byReceipt.get(position.receiptId) ?? [];
    lines.push(position);
    byReceipt.set(position.receiptId, lines);
  }

  const orderedIds = [
    ...receipts.map((receipt) => receipt.id).filter((id) => byReceipt.has(id)),
    ...[...byReceipt.keys()].filter((id) => !receipts.some((receipt) => receipt.id === id)),
  ];
  const numbered = orderedIds.length > 1;
  const receiptById = new Map(receipts.map((receipt) => [receipt.id, receipt]));

  const renderLine = (position: PositionResponse) => {
    if (position.shared) {
      return (
        <div key={position.id} className={`${css.row} ${css.rowShared}`}>
          <div className={css.rowTop}>
            <span className={css.name}>{position.name}</span>
            <span className={css.price}>{formatMoney(position.totalPriceKopecks)}</span>
          </div>
          <div className={css.rowBottom}>
            <span className={css.sharedMark}>На всех</span>
            <span className={css.shareDue}>
              {formatMoney(sharedShareKopecks(position.totalPriceKopecks, participantCount))} с вас
            </span>
          </div>
          {position.linesMerged ? <p className={css.mergedNote}>Одинаковые позиции объединены в одну</p> : null}
        </div>
      );
    }

    const qty = quantities[position.id] ?? 0;
    const max = remainingFor(position, currentUserId);
    const soldOut = isSoldOut(position, currentUserId);
    const leftover = leftoverQuantity(position);
    const yours = leftover > 0 && currentUserId === payerId;
    return (
      <div key={position.id} className={soldOut ? `${css.row} ${css.rowSoldOut}` : css.row}>
        <div className={css.rowTop}>
          <span className={soldOut ? css.nameSoldOut : css.name}>{position.name}</span>
          <span className={css.price}>{formatMoney(position.totalPriceKopecks)}</span>
        </div>
        <div className={css.rowBottom}>
          <span className={css.meta}>
            {formatMoney(positionUnitPriceKopecks(position))}/шт · {soldOut ? 'разобрали' : `осталось ${max}`}
          </span>
          {!soldOut ? (
            <div className={css.qtyStepper}>
              <button
                type="button"
                className={css.qtyBtn}
                aria-label="Меньше"
                disabled={qty <= 0}
                onClick={() => onAdjust(position.id, -1, max)}
              >
                −
              </button>
              <span className={css.qtyValue}>{qty}</span>
              <button
                type="button"
                className={css.qtyBtn}
                aria-label="Больше"
                disabled={qty >= max}
                onClick={() => onAdjust(position.id, 1, max)}
              >
                +
              </button>
            </div>
          ) : null}
        </div>
        {position.linesMerged ? <p className={css.mergedNote}>Одинаковые позиции объединены в одну</p> : null}
        {yours ? <p className={css.leftoverNote}>невзятое остается вам</p> : null}
      </div>
    );
  };

  const renderGroup = (title: string, fileIds: number[] | undefined, lines: PositionResponse[]) => {
    const selectable = sortSelectablePositions(
      lines.filter((position) => !position.shared),
      currentUserId,
    );
    const shared = lines.filter((position) => position.shared);
    return (
      <ReceiptGroup key={title} title={title} fileIds={fileIds}>
        {selectable.map(renderLine)}
        {shared.map(renderLine)}
      </ReceiptGroup>
    );
  };

  return (
    <>
      {orderedIds.map((id, index) =>
        renderGroup(
          numbered ? `Чек ${index + 1}` : 'Чек',
          receiptPhotos(receiptById.get(id)),
          byReceipt.get(id) ?? [],
        ),
      )}
      {manual.length > 0 ? renderGroup('Вручную', undefined, manual) : null}
    </>
  );
}

function sortSelectablePositions(
  positions: PositionResponse[],
  currentUserId?: number,
): PositionResponse[] {
  return [...positions].sort((a, b) => {
    const aSoldOut = isSoldOut(a, currentUserId);
    const bSoldOut = isSoldOut(b, currentUserId);
    if (aSoldOut === bSoldOut) return 0;
    return aSoldOut ? 1 : -1;
  });
}

export function EventSelectionScreen({
  groupId,
  eventId,
  event,
  currentUserId,
}: EventSelectionScreenProps) {
  const navigate = useNavigate();
  const { edit } = useSearch({ from: '/app/groups/$groupId/events/$eventId' });
  const { data: positions, isLoading, isError, refetch } = usePositionsQuery(eventId, {
    refetchInterval: 3000,
  });
  const { data: receipts } = useEventReceiptsQuery(eventId);
  const { data: participantsStatus } = useParticipantsStatusQuery(eventId);
  const { data: debts, refetch: refetchDebts } = useEventDebtsQuery(eventId);
  const { refresh, refreshing } = useScreenRefresh([
    positionKeys.byEvent(eventId),
    receiptKeys.byEvent(eventId),
    debtKeys.participants(eventId),
    debtKeys.byEvent(eventId),
    eventKeys.detail(eventId),
  ]);
  const updateSelections = useUpdateSelections(eventId);
  const completeSelection = useCompleteSelection(eventId, groupId);
  const reopenSelection = useReopenSelection(eventId, groupId);
  const { canReopen, handleReopen, isReopening } = useSelectionReopen(
    eventId,
    groupId,
    event.status,
    debts,
  );
  const myItems = selectionItemsForUser(
    positions,
    currentUserId,
    event.expectedParticipantCount,
    currentUserId,
    event.payerId,
  );

  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [showPayment, setShowPayment] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const myStatus = participantsStatus?.participants.find((p) => p.userId === currentUserId);
  const selectionDone = myStatus?.selectionCompleted ?? false;

  const myDebt = useMemo(
    () => (debts ?? []).find((d) => d.debtorId === currentUserId),
    [debts, currentUserId],
  );

  useEffect(() => {
    if (!positions?.length) return;
    setQuantities((prev) => {
      const next = { ...prev };
      for (const position of positions) {
        if (position.shared) continue;
        const max = remainingFor(position, currentUserId);
        const fromServer = position.mySelectedQuantity ?? 0;
        const current = prev[position.id];
        if (current == null) {
          next[position.id] = Math.min(fromServer, max);
        } else {
          next[position.id] = Math.min(current, max);
        }
      }
      return next;
    });
  }, [currentUserId, positions]);

  const participantCount = event.expectedParticipantCount;

  const totalKopecks = useMemo(() => {
    if (!positions) return 0;
    return positions.reduce((sum, position) => {
      const qty = quantities[position.id] ?? 0;
      if (position.shared) {
        return sum + sharedShareKopecks(position.totalPriceKopecks, participantCount);
      }
      if (qty <= 0) return sum;
      return sum + selectedShareKopecks(position.totalPriceKopecks, qty, position.quantity);
    }, 0);
  }, [participantCount, positions, quantities]);

  const hasPayableSelection = useMemo(() => {
    if (!positions?.length) return false;
    const hasNonSharedQty = Object.values(quantities).some((qty) => qty > 0);
    const hasShared = positions.some((p) => p.shared);
    return hasNonSharedQty || hasShared;
  }, [positions, quantities]);

  const nothingToSelect = useMemo(() => {
    if (!positions?.length) return false;
    if (positions.some((position) => position.shared)) return false;
    return positions.every((position) => isSoldOut(position, currentUserId));
  }, [currentUserId, positions]);

  const autoCompleteStarted = useRef(false);
  useEffect(() => {
    if (autoCompleteStarted.current) return;
    if (!nothingToSelect || selectionDone || edit) return;
    if (event.status !== 'DISTRIBUTION') return;
    autoCompleteStarted.current = true;
    void completeSelection.mutateAsync().catch(() => {
      autoCompleteStarted.current = false;
    });
  }, [completeSelection, edit, event.status, nothingToSelect, selectionDone]);

  const hasUnsavedChanges = useMemo(() => {
    if (!positions?.length) return false;
    return positions.some((position) => {
      if (position.shared) return false;
      const local = quantities[position.id] ?? 0;
      const server = position.mySelectedQuantity ?? 0;
      return local !== server;
    });
  }, [positions, quantities]);

  const adjustQty = (positionId: number, delta: number, max: number) => {
    setQuantities((prev) => {
      const current = prev[positionId] ?? 0;
      const next = Math.min(max, Math.max(0, current + delta));
      return { ...prev, [positionId]: next };
    });
  };

  const buildSelectionsPayload = () =>
    Object.entries(quantities)
      .filter(([, qty]) => qty > 0)
      .map(([positionId, quantity]) => ({
        positionId: Number(positionId),
        quantity,
      }));

  const persistSelection = async () => {
    if (edit && (event.status === 'DISTRIBUTION' || event.status === 'CALCULATED')) {
      await reopenSelection.mutateAsync();
    }
    await updateSelections.mutateAsync({ selections: buildSelectionsPayload() });
    await completeSelection.mutateAsync();
  };

  const leaveEditMode = async () => {
    await navigate({
      to: '/groups/$groupId/events/$eventId',
      params: { groupId: String(groupId), eventId: String(eventId) },
      search: {},
    });
  };

  const handlePay = async () => {
    if (!hasPayableSelection && !nothingToSelect) return;
    setSubmitting(true);
    try {
      await persistSelection();
      if (edit) {
        await leaveEditMode();
        haptics.success();
        return;
      }
      const { data: updatedDebts } = await refetchDebts();
      const debt = updatedDebts?.find((d) => d.debtorId === currentUserId);
      haptics.success();
      if (debt) {
        setShowPayment(true);
      } else {
        toast.info('Выбор сохранён.');
      }
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось сохранить выбор');
      void refetch();
    } finally {
      setSubmitting(false);
    }
  };

  const handleBack = async () => {
    if (!edit) {
      await navigate(
        event.oneOff
          ? { to: '/' }
          : { to: '/groups/$groupId', params: { groupId: String(groupId) } },
      );
      return;
    }
    if (!hasUnsavedChanges || !canReopen) {
      await leaveEditMode();
      return;
    }
    setSubmitting(true);
    try {
      await persistSelection();
      await leaveEditMode();
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось сохранить выбор');
      void refetch();
    } finally {
      setSubmitting(false);
    }
  };

  if (showPayment && myDebt) {
    return (
      <PaymentScreen
        groupId={groupId}
        eventId={eventId}
        event={event}
        debtId={myDebt.id}
        currentUserId={currentUserId}
      />
    );
  }

  if (selectionDone && !myDebt && !edit && currentUserId !== event.payerId) {
    return (
      <Screen
        title={event.name}
        subtitle={eventStatusLabel(event.status)}
        headerLeading={<ScreenBack onBack={() => void handleBack()} />}
        refreshing={refreshing && !isLoading}
        headerAction={<RefreshIconButton refreshing={refreshing} onRefresh={() => void refresh()} />}
      >
        <Stack gap={4}>
          <EventCapacityBar event={event} currentUserId={currentUserId} />
          <p className={css.waitCard}>
            Ждём, пока все выберут позиции…
          </p>
          <SelectionSummary
            title="Твои позиции"
            items={myItems}
            onEdit={canReopen ? () => void handleReopen() : undefined}
            editing={isReopening}
          />
        </Stack>
      </Screen>
    );
  }

  return (
    <Screen
      title={event.name}
      subtitle={eventStatusLabel(event.status)}
      headerLeading={<ScreenBack onBack={() => void handleBack()} />}
      refreshing={refreshing && !isLoading}
      headerAction={<RefreshIconButton refreshing={refreshing} onRefresh={() => void refresh()} />}
    >
      {isLoading ? (
        <SkeletonList rows={3} />
      ) : isError ? (
        <EmptyState
          title="Не удалось загрузить позиции"
          actions={
            <Button variant="secondary" loading={refreshing} onClick={() => void refresh()}>
              Повторить
            </Button>
          }
        />
      ) : (
        <>
          <EventCapacityBar event={event} currentUserId={currentUserId} />
          <ContextHint id="selection">
            Выберите свои позиции. Общие делятся автоматически, а итог виден до подтверждения.
          </ContextHint>
          <div className={css.body}>
            <SelectionReceiptGroups
              positions={positions ?? []}
              receipts={receipts ?? []}
              currentUserId={currentUserId}
              payerId={event.payerId}
              participantCount={participantCount}
              quantities={quantities}
              onAdjust={adjustQty}
            />

            <RevertToDraftControl groupId={groupId} event={event} currentUserId={currentUserId} />
            <DeleteEventControl groupId={groupId} event={event} currentUserId={currentUserId} />
          </div>

          <div className={css.stickyFooter}>
            <div className={css.footerSum}>
              <span>Твоя сумма</span>
              <span className={css.footerAmount}>{formatMoney(totalKopecks)}</span>
            </div>
            <Button
              type="button"
              fullWidth
              disabled={!hasPayableSelection && !nothingToSelect}
              loading={submitting || completeSelection.isPending}
              onClick={() => void handlePay()}
            >
              {nothingToSelect ? 'Готово' : `Скинуть ${formatMoney(totalKopecks)}`}
            </Button>
          </div>
        </>
      )}
    </Screen>
  );
}
