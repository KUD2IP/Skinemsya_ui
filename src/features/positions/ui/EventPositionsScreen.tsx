import { useCallback, useMemo, useRef, useState } from 'react';
import { useMutationState } from '@tanstack/react-query';
import type { EventResponse, PositionResponse } from '@/shared/api';
import { useUploadFile } from '@/features/files/api/queries';
import { useProfileQuery } from '@/features/profile/api/queries';
import { EditProfileSheet } from '@/features/profile/ui/EditProfileSheet';
import { eventKeys, useSendToDistribution, useSetComposite } from '@/features/events/api/queries';
import { EventCapacityBar } from '@/features/events/ui/EventCapacityBar';
import { DeleteEventControl } from '@/features/events/ui/DeleteEventControl';
import { EventListBack } from '@/features/events/ui/EventListBack';
import { useGroupMembersQuery } from '@/features/groups/api/queries';
import { useParticipantsStatusQuery } from '@/features/debts/api/queries';
import { ContextHint } from '@/features/onboarding';
import { SplitPositionSheet } from '@/features/selections/ui/SplitPositionSheet';
import { isApiError } from '@/shared/api';
import { ReceiptPaywallSheet, useSubscriptionQuery } from '@/features/subscription';
import {
  eventStatusLabel,
  formatMoney,
  haptics,
  memberDisplayLabel,
  useScreenRefresh,
} from '@/shared/lib';
import {
  Button,
  EmptyState,
  RefreshIconButton,
  Screen,
  SelectField,
  Sheet,
  Skeleton,
  SkeletonCard,
  Stack,
  Switch,
  toast,
  useAnySheetOpen,
} from '@/shared/ui';
import {
  positionKeys,
  receiptKeys,
  useAssignReceiptPayer,
  useMarkShared,
  useUnmarkShared,
  useDeletePosition,
  useEventReceiptsQuery,
  usePositionsQuery,
  useDiscardReceiptPositions,
  useProcessReceipt,
  useSplitPosition,
  useSplitTips,
  useUnsplitPosition,
} from '../api/queries';
import { groupManualPositionsByPayer } from '../model/manualPayerGroups';
import { AddPositionSheet } from './AddPositionSheet';
import { EditPositionSheet } from './EditPositionSheet';
import { PhotoOrderSheet } from './PhotoOrderSheet';
import { ReceiptGroup } from './ReceiptGroup';
import { ReceiptParseStage } from './ReceiptParseStage';
import {
  AddManualButton,
  PositionCard,
  ReceiptUploadButton,
} from './PositionCard';
import * as css from './EventPositionsScreen.css';

interface EventPositionsScreenProps {
  groupId: number;
  eventId: number;
  event: EventResponse;
  currentUserId?: number;
}

type ParsePhase = 'idle' | 'uploading' | 'processing' | 'success' | 'failed';

export function EventPositionsScreen({
  groupId,
  eventId,
  event,
  currentUserId,
}: EventPositionsScreenProps) {
  const { data: positions, isLoading, isError, refetch } = usePositionsQuery(eventId);
  const { data: receipts } = useEventReceiptsQuery(eventId);
  const { refresh, refreshing } = useScreenRefresh([
    positionKeys.byEvent(eventId),
    receiptKeys.byEvent(eventId),
    eventKeys.detail(eventId),
  ]);
  const { data: payerProfile } = useProfileQuery();
  const uploadFile = useUploadFile(eventId);
  const processReceipt = useProcessReceipt(eventId);
  const markShared = useMarkShared(eventId);
  const unmarkShared = useUnmarkShared(eventId);
  const deletePosition = useDeletePosition(eventId);
  const splitTips = useSplitTips(eventId);
  const splitPosition = useSplitPosition(eventId);
  const unsplitPosition = useUnsplitPosition(eventId);
  const discardReceipt = useDiscardReceiptPositions(eventId);
  const sendToDistribution = useSendToDistribution(eventId, groupId);
  const setComposite = useSetComposite(eventId, groupId);
  const assignPayer = useAssignReceiptPayer(eventId);
  const { data: members } = useGroupMembersQuery(groupId);
  const { data: participantsStatus } = useParticipantsStatusQuery(eventId, event.composite);
  const subscription = useSubscriptionQuery();

  const [adding, setAdding] = useState(false);
  const [editingPosition, setEditingPosition] = useState<PositionResponse | null>(null);
  const [splitTarget, setSplitTarget] = useState<PositionResponse | null>(null);
  const [confirmLaunch, setConfirmLaunch] = useState(false);
  const [requisitesOpen, setRequisitesOpen] = useState(false);
  const [parsePhase, setParsePhase] = useState<ParsePhase>('idle');
  const [parseError, setParseError] = useState<string | null>(null);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [confirmSecond, setConfirmSecond] = useState(false);
  const [pendingPhotos, setPendingPhotos] = useState<File[]>([]);
  const [discardingManual, setDiscardingManual] = useState(false);
  const openPicker = useRef<(() => void) | null>(null);
  const bindOpen = useCallback((open: () => void) => {
    openPicker.current = open;
  }, []);
  const sheetOpen = useAnySheetOpen();

  const canLaunch =
    currentUserId != null &&
    (event.payerId === currentUserId || event.createdBy === currentUserId);

  const isPayer = currentUserId === event.payerId;
  const localRequisitesReady = Boolean(
    payerProfile?.phone?.trim() || payerProfile?.paymentDetails?.trim(),
  );
  const iPaid =
    event.composite &&
    ((receipts ?? []).some((receipt) => (receipt.paidByUserId ?? event.payerId) === currentUserId) ||
      (positions ?? []).some(
        (position) =>
          position.receiptId == null &&
          (position.paidByUserId ?? event.payerId) === currentUserId,
      ));
  const payerHasDetails = event.composite
    ? event.payersRequisitesReady && (!iPaid || localRequisitesReady)
    : isPayer
      ? localRequisitesReady
      : event.payerRequisitesReady;

  const totalKopecks = useMemo(
    () => (positions ?? []).reduce((sum, p) => sum + p.totalPriceKopecks, 0),
    [positions],
  );

  const payerOptions = useMemo(() => {
    const joined = new Set((participantsStatus?.participants ?? []).map((participant) => participant.userId));
    return (members ?? [])
      .filter((member) => joined.size === 0 || joined.has(member.userId))
      .map((member) => ({
        value: member.userId,
        label: memberDisplayLabel(member.displayName, member.telegramUsername),
      }));
  }, [members, participantsStatus?.participants]);

  const memberName = (userId: number) =>
    payerOptions.find((option) => option.value === userId)?.label ?? `Участник #${userId}`;

  const tipsReceiptId = useMemo(() => {
    const tipsPosition = (positions ?? []).find((p) => p.tips && p.receiptId != null && !p.shared);
    return tipsPosition?.receiptId ?? null;
  }, [positions]);

  const receiptIdsWithPositions = useMemo(() => {
    const ids = new Set<number>();
    for (const position of positions ?? []) {
      if (position.source === 'RECEIPT' && position.receiptId != null) ids.add(position.receiptId);
    }
    return ids;
  }, [positions]);

  const receiptGroups = useMemo(
    () =>
      (receipts ?? []).filter((receipt) =>
        (positions ?? []).some((position) => position.receiptId === receipt.id),
      ),
    [positions, receipts],
  );

  const mismatch = receipts?.find(
    (receipt) =>
      receipt.sumMismatch && receipt.totalKopecks != null && receipt.itemsSumKopecks != null,
  );
  const receiptParseInFlight = useMutationState({
    filters: { mutationKey: ['receipt-parse', eventId], status: 'pending' },
    select: (mutation) => mutation.state.submittedAt,
  });
  const parsing =
    parsePhase === 'uploading' || parsePhase === 'processing' || receiptParseInFlight.length > 0;

  const beforeOpenReceipt = () => {
    if (!subscription.data) return subscription.isError;
    if (!subscription.data.active && subscription.data.freeParsesRemaining <= 0) {
      setPaywallOpen(true);
      return false;
    }
    if (receiptIdsWithPositions.size > 0) {
      setConfirmSecond(true);
      return false;
    }
    return true;
  };

  const handleReceiptFiles = (files: File[]) => {
    if (files.length > 5) {
      toast.error('Можно загрузить не больше 5 фото одного чека');
      return;
    }
    if (files.length > 1) {
      setPendingPhotos(files);
      return;
    }
    void uploadAndProcess(files);
  };

  const uploadAndProcess = async (files: File[]) => {
    setPendingPhotos([]);
    setParsePhase('uploading');
    setParseError(null);
    try {
      const fileIds: number[] = [];
      for (const file of files) {
        const uploaded = await uploadFile.mutateAsync({ file, purpose: 'receipt' });
        fileIds.push(uploaded.id);
      }
      setParsePhase('processing');
      const receipt = await processReceipt.mutateAsync({
        fileIds,
        payerId: event.composite ? currentUserId : undefined,
      });
      if (receipt.status === 'FAILED') {
        setParsePhase('failed');
        setParseError('Не увидели позиции. Снимите чек целиком, без бликов');
      } else {
        setParsePhase('success');
        haptics.success();
        toast.success('Чек обработан');
        void subscription.refetch();
      }
    } catch (error) {
      if (isApiError(error) && error.code === 'SUBSCRIPTION_REQUIRED') {
        setParsePhase('idle');
        setPaywallOpen(true);
        return;
      }
      setParsePhase('failed');
      setParseError(isApiError(error) ? error.message : 'Не удалось обработать чек');
      haptics.error();
    }
  };

  const handleDiscardManual = async () => {
    const ids = (positions ?? []).filter((position) => position.receiptId == null).map((position) => position.id);
    if (ids.length === 0) return;
    setDiscardingManual(true);
    try {
      for (const id of ids) {
        await deletePosition.mutateAsync(id);
      }
      haptics.success();
      toast.success('Позиции удалены');
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось удалить позиции');
    } finally {
      setDiscardingManual(false);
    }
  };

  const handleDiscard = async (receiptId: number) => {
    try {
      await discardReceipt.mutateAsync(receiptId);
      haptics.success();
      toast.success('Чек удалён');
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось удалить чек');
    }
  };

  const handleLaunch = async () => {
    try {
      await sendToDistribution.mutateAsync();
      haptics.success();
      toast.success('Сбор запущен');
      setConfirmLaunch(false);
      void refetch();
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось запустить сбор');
    }
  };

  const handleSplitTips = async () => {
    if (tipsReceiptId == null) return;
    try {
      await splitTips.mutateAsync(tipsReceiptId);
      haptics.success();
      toast.success('Чаевые разделены на всех');
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось разделить чаевые');
    }
  };

  const handleSplit = async (shareCount: number) => {
    if (!splitTarget) return;
    const resplit = (splitTarget.splitCount ?? 0) > 1;
    try {
      await splitPosition.mutateAsync({ id: splitTarget.id, body: { shareCount } });
      haptics.success();
      setSplitTarget(null);
      toast.success(resplit ? `Теперь делим на ${shareCount}` : `Делим на ${shareCount}`);
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось разделить');
      void refetch();
    }
  };

  const renderPosition = (position: PositionResponse) => (
    <PositionCard
      key={position.id}
      position={position}
      payerLabel={
        event.composite && position.paidByUserId != null
          ? memberName(position.paidByUserId)
          : undefined
      }
      onEdit={(item) => setEditingPosition(item)}
      onSplit={setSplitTarget}
      onUnsplit={(id) =>
        void unsplitPosition.mutateAsync(id).catch((error) => {
          haptics.error();
          toast.error(isApiError(error) ? error.message : 'Не удалось вернуть к штукам');
        })
      }
      unsplitting={unsplitPosition.isPending && unsplitPosition.variables === position.id}
      onMarkShared={(id) =>
        void markShared.mutateAsync({ id, body: { forAll: true } }).catch((error) => {
          haptics.error();
          toast.error(isApiError(error) ? error.message : 'Не удалось отметить');
        })
      }
      markingShared={markShared.isPending && markShared.variables?.id === position.id}
      onUnmarkShared={(id) =>
        void unmarkShared.mutateAsync(id).catch((error) => {
          haptics.error();
          toast.error(isApiError(error) ? error.message : 'Не удалось отменить');
        })
      }
      unmarkingShared={unmarkShared.isPending && unmarkShared.variables === position.id}
      onDelete={(id) =>
        void deletePosition.mutateAsync(id).catch((error) => {
          haptics.error();
          toast.error(isApiError(error) ? error.message : 'Не удалось удалить');
        })
      }
      deleting={deletePosition.isPending && deletePosition.variables === position.id}
    />
  );

  const renderGroups = () => {
    const manual = (positions ?? []).filter((position) => position.receiptId == null);
    const numbered = event.composite || receiptGroups.length > 1;
    return (
      <>
        {receiptGroups.map((receipt, index) => {
          const payerId = receipt.paidByUserId ?? event.payerId;
          const lines = (positions ?? []).filter((position) => position.receiptId === receipt.id);
          const photos =
            receipt.fileIds && receipt.fileIds.length > 0 ? receipt.fileIds : [receipt.fileId];
          return (
            <ReceiptGroup
              key={receipt.id}
              title={numbered ? `Чек ${index + 1}` : 'Чек'}
              fileIds={photos}
              discarding={discardReceipt.isPending && discardReceipt.variables === receipt.id}
              onDiscard={
                event.status === 'DRAFT' ? () => void handleDiscard(receipt.id) : undefined
              }
              payer={
                event.composite ? (
                  canLaunch ? (
                    <SelectField
                      ariaLabel="Кто платил"
                      pickerTitle="Кто платил"
                      items={payerOptions}
                      value={payerOptions.some((option) => option.value === payerId) ? payerId : null}
                      placeholder={memberName(payerId)}
                      onChange={(nextPayerId) => {
                        void assignPayer
                          .mutateAsync({ receiptId: receipt.id, payerId: nextPayerId })
                          .catch((error) => {
                            haptics.error();
                            toast.error(isApiError(error) ? error.message : 'Не удалось сменить плательщика');
                          });
                      }}
                    />
                  ) : (
                    <span className={css.meta}>Платил {memberName(payerId)}</span>
                  )
                ) : undefined
              }
            >
              {lines.map((position) => renderPosition(position))}
              {tipsReceiptId === receipt.id ? (
                <Button
                  type="button"
                  variant="secondary"
                  fullWidth
                  loading={splitTips.isPending}
                  onClick={() => void handleSplitTips()}
                >
                  Разделить чаевые на всех
                </Button>
              ) : null}
            </ReceiptGroup>
          );
        })}
        {event.composite
          ? groupManualPositionsByPayer(manual, event.payerId).map(({ payerId, positions: lines }) => (
              <ReceiptGroup
                key={`manual-${payerId}`}
                title={memberName(payerId)}
                payer={<span className={css.meta}>Ручные позиции</span>}
                discarding={discardingManual}
                onDiscard={event.status === 'DRAFT' ? () => void handleDiscardManual() : undefined}
              >
                {lines.map((position) => renderPosition(position))}
              </ReceiptGroup>
            ))
          : manual.length > 0 ? (
              <ReceiptGroup
                title="Вручную"
                discarding={discardingManual}
                onDiscard={event.status === 'DRAFT' ? () => void handleDiscardManual() : undefined}
              >
                {manual.map((position) => renderPosition(position))}
              </ReceiptGroup>
            ) : null}
      </>
    );
  };

  return (
    <Screen
      title={event.name}
      subtitle={eventStatusLabel(event.status)}
      headerLeading={<EventListBack groupId={groupId} oneOff={event.oneOff} />}
      refreshing={refreshing && !isLoading}
      scrollLocked={parsing}
      headerAction={<RefreshIconButton refreshing={refreshing} onRefresh={() => void refresh()} />}
    >
      {isLoading ? (
        <Stack gap={4}>
          <Skeleton height={10} radius="full" />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </Stack>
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
        <div className={parsing ? css.pageFill : css.page}>
          {parsing ? <ReceiptParseStage /> : null}
          <div className={parsing ? css.screenBodyHidden : css.screenBody}>
            <EventCapacityBar event={event} currentUserId={currentUserId} />
            <ContextHint id="positions">
              Добавьте чек или позиции вручную. У каждой строки выберите: по штукам, делим на несколько человек или на всех.
            </ContextHint>
            {canLaunch ? (
              <div className={css.modeRow}>
                <Switch
                  checked={event.composite}
                  disabled={setComposite.isPending}
                  onChange={(checked) => {
                    void setComposite
                      .mutateAsync(checked)
                      .catch((error) => {
                        haptics.error();
                        toast.error(
                          isApiError(error) ? error.message : 'Не удалось переключить составной чек',
                        );
                      });
                  }}
                >
                  Составной чек
                </Switch>
              </div>
            ) : null}
            <div className={css.uploadRow}>
              <ReceiptUploadButton
                className={css.uploadAction}
                onFilesSelected={handleReceiptFiles}
                loading={
                  parsePhase === 'uploading' ||
                  parsePhase === 'processing' ||
                  (subscription.isPending && !subscription.data)
                }
                beforeOpen={beforeOpenReceipt}
                bindOpen={bindOpen}
              />
              <AddManualButton className={css.uploadAction} onClick={() => setAdding(true)} />
            </div>
            {receiptGroups.length > 0 ? null : (
              <p className={css.photoHint}>
                {subscription.data && !subscription.data.active && subscription.data.freeParsesRemaining > 0
                  ? '3 удачных разбора бесплатно. Если фото не разобралось, попытка остаётся.'
                  : event.composite
                    ? 'Каждый загружает свой чек. На карточке чека укажите, кто его оплатил.'
                    : 'Длинный чек можно снять несколькими фото сверху вниз'}
              </p>
            )}

            {parsePhase === 'failed' ? (
              <div className={css.bannerError}>
                {parseError ?? 'Не увидели позиции. Снимите чек целиком, без бликов'}
                {subscription.data?.active ? (
                  <p>Оплачены 30 дней распознавания, не один снимок.</p>
                ) : subscription.data && subscription.data.freeParsesRemaining > 0 ? (
                  <p>Бесплатная попытка не сгорела. Снимите чек ещё раз.</p>
                ) : null}
                <Stack gap={2}>
                  <Button type="button" variant="secondary" size="sm" onClick={() => setAdding(true)}>
                    Добавить вручную
                  </Button>
                </Stack>
              </div>
            ) : null}

            {mismatch ? (
              <p className={css.bannerWarning}>
                Блюда на {formatMoney(mismatch.itemsSumKopecks ?? 0)}, на чеке итог{' '}
                {formatMoney(mismatch.totalKopecks ?? 0)}. Проверьте чаевые, скидку или поправьте строки.
              </p>
            ) : null}

            {!payerHasDetails && canLaunch ? (
              <div className={css.gateCard}>
                <span>
                  {event.composite
                    ? 'У каждого, кто платил, должен быть телефон для СБП'
                    : isPayer
                      ? 'Добавьте телефон для СБП, чтобы запустить сбор'
                      : 'Плательщик должен указать телефон для СБП в профиле'}
                </span>
                {(isPayer || iPaid) && !localRequisitesReady ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setRequisitesOpen(true)}
                  >
                    Добавить телефон
                  </Button>
                ) : null}
              </div>
            ) : null}

            <Stack gap={3}>
              {event.composite || receiptGroups.length > 0
                ? renderGroups()
                : (positions ?? []).map((position) => renderPosition(position))}
            </Stack>

            {!positions?.length ? (
              <EmptyState
                title="Пока нет позиций"
                description="Загрузите чек или добавьте позиции вручную."
              />
            ) : null}

            <DeleteEventControl groupId={groupId} event={event} currentUserId={currentUserId} />
          </div>

          {canLaunch && !sheetOpen && !parsing && (positions?.length ?? 0) > 0 ? (
            <div className={css.stickyFooter}>
              <div className={css.footerPreview}>
                <span>
                  {event.joinedCount}/{event.expectedParticipantCount} в сборе
                </span>
                <span className={css.footerTotal}>Итого: {formatMoney(totalKopecks)}</span>
              </div>
              <Button
                type="button"
                fullWidth
                disabled={!payerHasDetails}
                onClick={() => setConfirmLaunch(true)}
              >
                Запустить сбор
              </Button>
            </div>
          ) : null}
        </div>
      )}

      <AddPositionSheet
        open={adding}
        onOpenChange={setAdding}
        eventId={eventId}
        composite={event.composite}
        payerOptions={payerOptions}
        defaultPayerId={currentUserId ?? event.payerId}
      />

      <SplitPositionSheet
        position={splitTarget}
        maxShares={event.expectedParticipantCount}
        pending={splitPosition.isPending || unsplitPosition.isPending}
        draft
        allowUnsplit={splitTarget != null && (splitTarget.splitCount ?? 0) > 1}
        onOpenChange={(open) => {
          if (!open) setSplitTarget(null);
        }}
        onConfirm={(shareCount) => void handleSplit(shareCount)}
        onUnsplit={() => {
          if (!splitTarget) return;
          void unsplitPosition
            .mutateAsync(splitTarget.id)
            .then(() => {
              haptics.success();
              setSplitTarget(null);
              toast.success('Снова по штукам');
            })
            .catch((error) => {
              haptics.error();
              toast.error(isApiError(error) ? error.message : 'Не удалось вернуть к штукам');
            });
        }}
      />

      <EditPositionSheet
        open={editingPosition != null}
        onOpenChange={(open) => {
          if (!open) setEditingPosition(null);
        }}
        eventId={eventId}
        position={editingPosition}
        composite={event.composite}
        payerOptions={payerOptions}
        defaultPayerId={event.payerId}
      />

      <Sheet
        open={confirmLaunch}
        onOpenChange={setConfirmLaunch}
        title="Запустить сбор?"
        description="Участники смогут выбирать позиции. Если в списке ошибка, сбор можно вернуть в подготовку, пока никто не отметил перевод."
      >
        <Stack gap={3}>
          <Button
            type="button"
            fullWidth
            loading={sendToDistribution.isPending}
            onClick={() => void handleLaunch()}
          >
            Запустить сбор
          </Button>
          <Button type="button" variant="secondary" fullWidth onClick={() => setConfirmLaunch(false)}>
            Отмена
          </Button>
        </Stack>
      </Sheet>

      <Sheet
        open={confirmSecond}
        onOpenChange={setConfirmSecond}
        title="Ещё один чек"
        description="Добавить ещё один чек? Уже добавленные блюда останутся."
      >
        <Stack gap={3}>
          <Button
            type="button"
            fullWidth
            onClick={() => {
              setConfirmSecond(false);
              openPicker.current?.();
            }}
          >
            Добавить чек
          </Button>
          <Button type="button" variant="secondary" fullWidth onClick={() => setConfirmSecond(false)}>
            Отмена
          </Button>
        </Stack>
      </Sheet>

      <PhotoOrderSheet
        files={pendingPhotos}
        open={pendingPhotos.length > 1}
        onOpenChange={(open) => {
          if (!open) setPendingPhotos([]);
        }}
        onConfirm={(files) => void uploadAndProcess(files)}
      />

      <ReceiptPaywallSheet
        open={paywallOpen}
        onOpenChange={setPaywallOpen}
        onManual={() => setAdding(true)}
        onActivated={() => openPicker.current?.()}
      />

      {payerProfile ? (
        <EditProfileSheet
          open={requisitesOpen}
          onOpenChange={setRequisitesOpen}
          user={payerProfile}
          focusField="phone"
          title="Реквизиты для сбора"
          description="Укажите телефон для СБП, чтобы участники могли перевести вам деньги."
        />
      ) : null}
    </Screen>
  );
}
