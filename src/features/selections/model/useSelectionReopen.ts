import { useNavigate } from '@tanstack/react-router';
import type { EventResponse } from '@/shared/api';
import { canReopenSelection } from './selectionSummary';

/** Открывает экран выбора в режиме правки; сервер переоткрывается только при сохранении. */
export function useSelectionReopen(
  eventId: number,
  groupId: number,
  eventStatus: EventResponse['status'],
) {
  const navigate = useNavigate();
  const canReopen = canReopenSelection(eventStatus);

  const handleReopen = async () => {
    await navigate({
      to: '/groups/$groupId/events/$eventId',
      params: { groupId: String(groupId), eventId: String(eventId) },
      search: { edit: true },
    });
  };

  return { canReopen, handleReopen };
}
