import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import type { EventResponse, PositionResponse, ReceiptResponse } from '@/shared/api';
import {
  positionKeys,
  receiptKeys,
  useEventReceiptsQuery,
  usePositionsQuery,
  useSplitPosition,
  useUnsplitPosition,
} from '@/features/positions/api/queries';
import { groupManualPositionsByPayer } from '@/features/positions/model/manualPayerGroups';
import { eventKeys } from '@/features/events/api/queries';
import { ReceiptGroup } from '@/features/positions/ui/ReceiptGroup';
import { PaymentScreen } from '@/features/payments/ui/PaymentScreen';
import { debtKeys, useParticipantsStatusQuery, useEventDebtsQuery } from '@/features/debts/api/queries';
import { useGroupMembersQuery } from '@/features/groups/api/queries';
import { isApiError } from '@/shared/api';
import { eventStatusLabel, formatMoney, haptics, memberDisplayLabel, positionUnitPriceKopecks, useScreenRefresh } from '@/shared/lib';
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
import { useSelectionReopen } from '../model/useSelectionReopen';
import {
  canSplitPosition,
  canUnsplitPosition,
  claimUnits,
  isSplit,
  splitShareKopecks,
  leftoverQuantity,
  selectedShareKopecks,
  selectionItemsForUser,
  sharedShareKopecks,
} from '../model/selectionSummary';
import { SelectionSummary } from './SelectionSummary';
import { SplitPositionSheet } from './SplitPositionSheet';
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
  const total = claimUnits(position);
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
  composite,
  memberName,
  participantCount,
  coveredShares,
  quantities,
  onAdjust,
  allowSplit,
  completedUserIds,
  onSplit,
}: {
  positions: PositionResponse[];
  receipts: ReceiptResponse[];
  currentUserId?: number;
  payerId?: number | null;
  composite: boolean;
  memberName: (userId: number) => string;
  participantCount: number;
  coveredShares: number;
  quantities: Record<number, number>;
  onAdjust: (positionId: number, delta: number, max: number) => void;
  allowSplit: boolean;
  completedUserIds: ReadonlySet<number>;
  onSplit: (position: PositionResponse) => void;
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
              {formatMoney(sharedShareKopecks(position.totalPriceKopecks, participantCount, coveredShares))} с вас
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
    const positionPayerId = position.receiptId == null ? (position.paidByUserId ?? payerId) : payerId;
    const yours = leftover > 0 && currentUserId === positionPayerId;
    const split = isSplit(position);
    const units = claimUnits(position);
    const splittable = allowSplit && canSplitPosition(position, completedUserIds);
    return (
      <div key={position.id} className={soldOut ? `${css.row} ${css.rowSoldOut}` : css.row}>
        <div className={css.rowTop}>
          <span className={soldOut ? css.nameSoldOut : css.name}>{position.name}</span>
          <span className={css.price}>{formatMoney(position.totalPriceKopecks)}</span>
        </div>
        {split ? (
          <span className={css.splitMark}>
            {Math.floor(position.quantity) > 1 ? `${Math.floor(position.quantity)} шт · ` : null}
            Делим на {units}
          </span>
        ) : null}
        <div className={css.rowBottom}>
          <span className={css.meta}>
            {split
              ? `${formatMoney(splitShareKopecks(position.totalPriceKopecks, units))} доля · ${
                  soldOut ? 'все доли разобрали' : `свободно ${max} из ${units}`
                }`
              : `${formatMoney(positionUnitPriceKopecks(position))}/шт · ${soldOut ? 'разобрали' : `осталось ${max}`}`}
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

        {splittable ? (
          <button type="button" className={css.splitAction} onClick={() => onSplit(position)}>
            {split ? 'Ели больше или меньше? Поменять деление' : 'Ели несколько человек? Разделить'}
          </button>
        ) : null}
        {position.linesMerged ? <p className={css.mergedNote}>Одинаковые позиции объединены в одну</p> : null}
        {yours ? <p className={css.leftoverNote}>невзятое остается вам</p> : null}
      </div>
    );
  };

  const renderGroup = (
    title: string,
    fileIds: number[] | undefined,
    lines: PositionResponse[],
    payer?: string,
    groupKey = title,
  ) => {
    const selectable = sortSelectablePositions(
      lines.filter((position) => !position.shared),
      currentUserId,
    );
    const shared = lines.filter((position) => position.shared);
    return (
      <ReceiptGroup
        key={groupKey}
        title={title}
        fileIds={fileIds}
        payer={payer ? <span className={css.meta}>{payer}</span> : undefined}
      >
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
      {composite
        ? groupManualPositionsByPayer(manual, payerId).map(({ payerId: manualPayerId, positions: lines }) =>
            renderGroup(
              memberName(manualPayerId),
              undefined,
              lines,
              'Ручные позиции',
              `manual-${manualPayerId}`,
            ),
          )
        : manual.length > 0 ? renderGroup('Вручную', undefined, manual) : null}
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
  const queryClient = useQueryClient();
  const { edit } = useSearch({ from: '/app/groups/$groupId/events/$eventId' });
  const { data: positions, isLoading, isError, refetch } = usePositionsQuery(eventId, {
    refetchInterval: 3000,
  });
  const { data: receipts } = useEventReceiptsQuery(eventId);
  const { data: participantsStatus } = useParticipantsStatusQuery(eventId);
  const { data: debts, refetch: refetchDebts } = useEventDebtsQuery(eventId);
  const { data: members } = useGroupMembersQuery(groupId);
  const memberName = (userId: number) => {
    const member = (members ?? []).find((item) => item.userId === userId);
    return member ? memberDisplayLabel(member.displayName, member.telegramUsername) : `Участник #${userId}`;
  };
  const { refresh, refreshing } = useScreenRefresh([
    positionKeys.byEvent(eventId),
    receiptKeys.byEvent(eventId),
    debtKeys.participants(eventId),
    debtKeys.byEvent(eventId),
    eventKeys.detail(eventId),
  ]);
  const updateSelections = useUpdateSelections(eventId);
  const completeSelection = useCompleteSelection(eventId, groupId);
  const reopenSelection = useReopenSelection(eventId);
  const { canReopen, handleReopen } = useSelectionReopen(eventId, groupId, event.status, debts);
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

  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [showPayment, setShowPayment] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [splitTarget, setSplitTarget] = useState<PositionResponse | null>(null);
  const splitPosition = useSplitPosition(eventId);
  const unsplitPosition = useUnsplitPosition(eventId);

  const myStatus = participantsStatus?.participants.find((p) => p.userId === currentUserId);
  const selectionDone = myStatus?.selectionCompleted ?? false;
  const editMode = edit === true;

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
        return sum + sharedShareKopecks(position.totalPriceKopecks, participantCount, coveredShares);
      }
      if (qty <= 0) return sum;
      return sum + selectedShareKopecks(position.totalPriceKopecks, qty, claimUnits(position));
    }, 0);
  }, [coveredShares, participantCount, positions, quantities]);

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
    if (!nothingToSelect || selectionDone || editMode) return;
    if (event.status !== 'DISTRIBUTION') return;
    autoCompleteStarted.current = true;
    void completeSelection.mutateAsync().catch(() => {
      autoCompleteStarted.current = false;
    });
  }, [completeSelection, editMode, event.status, nothingToSelect, selectionDone]);

  const hasUnsavedChanges = useMemo(() => {
    if (!positions?.length) return false;
    return positions.some((position) => {
      if (position.shared) return false;
      return (quantities[position.id] ?? 0) !== (position.mySelectedQuantity ?? 0);
    });
  }, [positions, quantities]);

  const allowSplit = event.status === 'DISTRIBUTION' && !selectionDone;
  const completedUserIds = useMemo(
    () =>
      new Set(
        (participantsStatus?.participants ?? [])
          .filter((participant) => participant.selectionCompleted)
          .map((participant) => participant.userId),
      ),
    [participantsStatus],
  );

  const handleSplit = async (shareCount: number) => {
    if (!splitTarget) return;
    const positionId = splitTarget.id;
    const resplit = isSplit(splitTarget);
    try {
      const updated = await splitPosition.mutateAsync({ id: positionId, body: { shareCount } });
      setQuantities((prev) => ({
        ...prev,
        [positionId]: updated.mySelectedQuantity ?? prev[positionId] ?? 0,
      }));
      haptics.success();
      setSplitTarget(null);
      toast.success(resplit ? `Теперь делим на ${shareCount}` : `Делим на ${shareCount}`);
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось разделить');
      void refetch();
    }
  };

  const handleUnsplit = async () => {
    if (!splitTarget) return;
    const positionId = splitTarget.id;
    try {
      const updated = await unsplitPosition.mutateAsync(positionId);
      setQuantities((prev) => ({
        ...prev,
        [positionId]: updated.mySelectedQuantity ?? 0,
      }));
      haptics.success();
      setSplitTarget(null);
      toast.success('Снова по штукам');
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось вернуть к штукам');
      void refetch();
    }
  };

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

  const leaveEditMode = async () => {
    await navigate({
      to: '/groups/$groupId/events/$eventId',
      params: { groupId: String(groupId), eventId: String(eventId) },
      search: {},
    });
  };

  const canSubmit = hasPayableSelection || nothingToSelect || (editMode && selectionDone);

  const handlePay = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      // Подтверждённый выбор сервер не даёт перезаписать: сначала снимаем подтверждение.
      if (editMode && selectionDone) {
        await reopenSelection.mutateAsync();
      }
      await updateSelections.mutateAsync({ selections: buildSelectionsPayload() });
      await completeSelection.mutateAsync();
      if (editMode) {
        haptics.success();
        toast.success('Выбор сохранён');
        await leaveEditMode();
        return;
      }
      const { data: updatedDebts } = await refetchDebts();
      const debt = updatedDebts?.find((d) => d.debtorId === currentUserId);
      haptics.success();
      if (debt) {
        setShowPayment(true);
      } else {
        toast.info('Выбор сохранён');
      }
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось сохранить выбор');
      void refetch();
      void queryClient.invalidateQueries({ queryKey: debtKeys.participants(eventId) });
      void queryClient.invalidateQueries({ queryKey: debtKeys.byEvent(eventId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBack = async () => {
    if (editMode) {
      if (hasUnsavedChanges) toast.info('Изменения не сохранены');
      await leaveEditMode();
      return;
    }
    await navigate(
      event.oneOff
        ? { to: '/' }
        : { to: '/groups/$groupId', params: { groupId: String(groupId) } },
    );
  };

  if (showPayment && myDebt && !editMode) {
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

  if (selectionDone && !myDebt && !editMode && currentUserId !== event.payerId) {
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
          {editMode && selectionDone ? (
            <p className={css.editNote}>
              Поменяйте количество и сохраните — сумма пересчитается.
            </p>
          ) : event.status === 'CALCULATED' && !selectionDone ? (
            <p className={css.editNote}>
              Остальные уже выбрали. Отметьте, что ели из оставшегося — иначе это оплатит плательщик.
            </p>
          ) : (
            <ContextHint id="selection">
              Выберите свои позиции. Поменять выбор можно, пока никто не отправил перевод.
            </ContextHint>
          )}
          <div className={css.body}>
            <SelectionReceiptGroups
              positions={positions ?? []}
              receipts={receipts ?? []}
              currentUserId={currentUserId}
              payerId={event.payerId}
              composite={event.composite}
              memberName={memberName}
              participantCount={participantCount}
              coveredShares={coveredShares}
              quantities={quantities}
              onAdjust={adjustQty}
              allowSplit={allowSplit}
              completedUserIds={completedUserIds}
              onSplit={setSplitTarget}
            />

            {editMode ? null : (
              <>
                <RevertToDraftControl groupId={groupId} event={event} currentUserId={currentUserId} />
                <DeleteEventControl groupId={groupId} event={event} currentUserId={currentUserId} />
              </>
            )}
          </div>

          <div className={css.stickyFooter}>
            <div className={css.footerSum}>
              <span>Твоя сумма</span>
              <span className={css.footerAmount}>{formatMoney(totalKopecks)}</span>
            </div>
            <Button
              type="button"
              fullWidth
              disabled={!canSubmit}
              loading={submitting || completeSelection.isPending}
              onClick={() => void handlePay()}
            >
              {editMode && selectionDone
                ? 'Сохранить'
                : nothingToSelect
                  ? 'Готово'
                  : `Скинуть ${formatMoney(totalKopecks)}`}
            </Button>
          </div>
        </>
      )}
      <SplitPositionSheet
        position={splitTarget}
        maxShares={event.expectedParticipantCount}
        pending={splitPosition.isPending || unsplitPosition.isPending}
        allowUnsplit={splitTarget != null && canUnsplitPosition(splitTarget)}
        onOpenChange={(open) => {
          if (!open) setSplitTarget(null);
        }}
        onConfirm={(shareCount) => void handleSplit(shareCount)}
        onUnsplit={() => void handleUnsplit()}
      />
    </Screen>
  );
}
