import type { PositionResponse } from '@/shared/api';

export interface ManualPayerGroup {
  payerId: number;
  positions: PositionResponse[];
}

export function groupManualPositionsByPayer(
  positions: PositionResponse[],
  fallbackPayerId?: number | null,
): ManualPayerGroup[] {
  const groups = new Map<number, PositionResponse[]>();
  for (const position of positions) {
    const payerId = position.paidByUserId ?? fallbackPayerId ?? 0;
    const lines = groups.get(payerId) ?? [];
    lines.push(position);
    groups.set(payerId, lines);
  }
  return [...groups].map(([payerId, lines]) => ({ payerId, positions: lines }));
}
