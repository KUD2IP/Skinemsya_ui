import type { EventResponse, PositionResponse } from '@/shared/api';

export interface SelectionSummaryItem {
  positionId: number;
  name: string;
  quantity: number;
  amountKopecks: number;
  shared: boolean;
  /** Если блюдо делят: quantity — число долей из splitCount. */
  splitCount?: number;
}

/** Сколько единиц можно разобрать: доли разделённого блюда или штуки. */
export function claimUnits(position: Pick<PositionResponse, 'quantity' | 'splitCount'>): number {
  if (position.splitCount != null && position.splitCount > 1) return position.splitCount;
  return Math.floor(position.quantity);
}

export function isSplit(position: Pick<PositionResponse, 'splitCount'>): boolean {
  return position.splitCount != null && position.splitCount > 1;
}

/** Цена одной доли: как на сервере, с округлением вниз. */
export function splitShareKopecks(totalPriceKopecks: number, splitCount: number): number {
  const shares = Math.max(Math.floor(splitCount), 1);
  return Math.trunc(totalPriceKopecks / shares);
}

/**
 * Делить и менять число долей можно позицию от одной штуки, пока никто из
 * взявших её не подтвердил выбор.
 */
export function canSplitPosition(
  position: PositionResponse,
  completedUserIds: ReadonlySet<number>,
): boolean {
  if (position.shared) return false;
  if (Math.floor(position.quantity) < 1) return false;
  return (position.selectedBy ?? []).every(
    (selector) => selector.quantity <= 0 || !completedUserIds.has(selector.userId),
  );
}

/** В выборе деление снимается, только пока доли ещё никто не взял. */
export function canUnsplitPosition(position: PositionResponse): boolean {
  return isSplit(position) && claimedUnits(position) === 0;
}

/** Меньше уже взятых долей сервер поделить не даст. */
export function claimedUnits(position: PositionResponse): number {
  return (position.selectedBy ?? []).reduce((sum, selector) => sum + Math.max(0, selector.quantity), 0);
}

export function splitShareLabel(shares: number, splitCount: number): string {
  return `${shares} ${pluralShares(shares)} из ${splitCount}`;
}

function pluralShares(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'доля';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'доли';
  return 'долей';
}

/** Как на бэкенде: общие позиции делятся на N, невзятые порции не размазываются. */
export function sharedShareKopecks(
  totalPriceKopecks: number,
  participantCount: number,
  coveredShares = 1,
): number {
  const count = Math.max(Math.floor(participantCount), 1);
  return Math.trunc(totalPriceKopecks / count) * Math.max(Math.floor(coveredShares), 1);
}

export function selectedShareKopecks(
  totalPriceKopecks: number,
  selectedQuantity: number,
  totalQuantity: number,
): number {
  const totalUnits = Math.floor(totalQuantity);
  const selectedUnits = Math.floor(selectedQuantity);
  if (totalUnits <= 0 || selectedUnits <= 0) return 0;
  if (selectedUnits >= totalUnits) return totalPriceKopecks;
  return Math.trunc((totalPriceKopecks * selectedUnits) / totalUnits);
}

export function leftoverQuantity(position: PositionResponse): number {
  if (position.shared) return 0;
  const total = claimUnits(position);
  const claimed = (position.selectedBy ?? []).reduce((sum, selector) => sum + selector.quantity, 0);
  return Math.max(0, total - claimed);
}

export function quantityForUser(
  position: PositionResponse,
  userId: number,
  currentUserId?: number,
): number {
  const fromList = position.selectedBy?.find((selector) => selector.userId === userId)?.quantity;
  if (fromList != null) return fromList;
  if (currentUserId != null && userId === currentUserId) {
    return position.mySelectedQuantity ?? 0;
  }
  return 0;
}

export function selectionItemsForUser(
  positions: PositionResponse[] | undefined,
  userId: number | undefined,
  participantCount: number,
  currentUserId?: number,
  payerId?: number,
  coveredShares = 1,
): SelectionSummaryItem[] {
  if (!positions?.length || userId == null) return [];
  const count = Math.max(participantCount, 1);
  const items: SelectionSummaryItem[] = [];

  for (const position of positions) {
    if (position.shared) {
      items.push({
        positionId: position.id,
        name: position.name,
        quantity: coveredShares,
        amountKopecks: sharedShareKopecks(position.totalPriceKopecks, count, coveredShares),
        shared: true,
      });
      continue;
    }
    let quantity = quantityForUser(position, userId, currentUserId);
    const positionPayerId = position.paidByUserId ?? payerId;
    if (positionPayerId != null && userId === positionPayerId) {
      quantity += leftoverQuantity(position);
    }
    if (quantity <= 0) continue;
    items.push({
      positionId: position.id,
      name: position.name,
      quantity,
      amountKopecks: selectedShareKopecks(position.totalPriceKopecks, quantity, claimUnits(position)),
      shared: false,
      splitCount: isSplit(position) ? claimUnits(position) : undefined,
    });
  }

  return items;
}

/** Фактический плательщик позиции. Без paidByUserId остаётся плательщик сбора. */
export function positionPayerId(
  position: Pick<PositionResponse, 'paidByUserId'>,
  fallbackPayerId?: number | null,
): number | null {
  return position.paidByUserId ?? fallbackPayerId ?? null;
}

/** Выбор можно открыть снова, пока сбор не закрыт. Переводы этому не мешают. */
export function canReopenSelection(eventStatus: EventResponse['status']): boolean {
  return eventStatus === 'DISTRIBUTION' || eventStatus === 'CALCULATED';
}
