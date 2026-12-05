import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, toApiError } from '@/shared/api';
import type {
  CreateEventRequest,
  CreateOneOffEventRequest,
  EventResponse,
  InviteLinkResponse,
  PageResult,
  UpdateEventRequest,
  UpdateExpectedParticipantsRequest,
} from '@/shared/api';
import { pageHasMore } from '@/shared/api/dto';
import { debtKeys } from '@/features/debts/api/queries';
import { positionKeys } from '@/features/positions/api/queries';

const PAGE_SIZE = 20;

export const eventKeys = {
  all: ['events'] as const,
  oneOff: () => [...eventKeys.all, 'one-off'] as const,
  byGroup: (groupId: number) => [...eventKeys.all, 'group', groupId] as const,
  detail: (eventId: number) => [...eventKeys.all, 'detail', eventId] as const,
};

async function fetchEventsPage(groupId: number, page: number): Promise<PageResult<EventResponse>> {
  try {
    return await api
      .get(`groups/${groupId}/events`, { searchParams: { page, size: PAGE_SIZE } })
      .json<PageResult<EventResponse>>();
  } catch (error) {
    throw await toApiError(error);
  }
}

export function useGroupEventsInfiniteQuery(groupId: number) {
  return useInfiniteQuery({
    queryKey: eventKeys.byGroup(groupId),
    queryFn: ({ pageParam }) => fetchEventsPage(groupId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => (pageHasMore(lastPage) ? lastPage.page + 1 : undefined),
    enabled: groupId > 0,
  });
}

export function useGroupEventsQuery(groupId: number) {
  return useQuery({
    queryKey: [...eventKeys.byGroup(groupId), 'legacy'],
    queryFn: async () => {
      const page = await fetchEventsPage(groupId, 0);
      return page.items;
    },
    enabled: groupId > 0,
  });
}

async function fetchOneOffEventsPage(page: number): Promise<PageResult<EventResponse>> {
  try {
    return await api
      .get('events/one-off', { searchParams: { page, size: PAGE_SIZE } })
      .json<PageResult<EventResponse>>();
  } catch (error) {
    throw await toApiError(error);
  }
}

export function useOneOffEventsInfiniteQuery() {
  return useInfiniteQuery({
    queryKey: eventKeys.oneOff(),
    queryFn: ({ pageParam }) => fetchOneOffEventsPage(pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => (pageHasMore(lastPage) ? lastPage.page + 1 : undefined),
  });
}

export function useCreateOneOffEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateOneOffEventRequest) => {
      try {
        return await api.post('events/one-off', { json: body }).json<EventResponse>();
      } catch (error) {
        throw await toApiError(error);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData(eventKeys.detail(data.id), data);
      void queryClient.invalidateQueries({ queryKey: eventKeys.oneOff() });
    },
  });
}

export function useEventInviteLinkQuery(eventId: number, enabled = true) {
  return useQuery({
    queryKey: [...eventKeys.detail(eventId), 'invite-link'] as const,
    queryFn: async () => {
      try {
        return await api.get(`events/${eventId}/invite-link`).json<InviteLinkResponse>();
      } catch (error) {
        throw await toApiError(error);
      }
    },
    enabled: enabled && eventId > 0,
  });
}

export function useEventQuery(eventId: number) {
  return useQuery({
    queryKey: eventKeys.detail(eventId),
    queryFn: async () => {
      try {
        return await api.get(`events/${eventId}`).json<EventResponse>();
      } catch (error) {
        throw await toApiError(error);
      }
    },
    enabled: eventId > 0,
  });
}

export function useCreateEvent(groupId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateEventRequest) => {
      try {
        return await api.post(`groups/${groupId}/events`, { json: body }).json<EventResponse>();
      } catch (error) {
        throw await toApiError(error);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: eventKeys.byGroup(groupId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.oneOff() });
    },
  });
}

export function useUpdateEvent(eventId: number, groupId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: UpdateEventRequest) => {
      try {
        return await api.put(`events/${eventId}`, { json: body }).json<EventResponse>();
      } catch (error) {
        throw await toApiError(error);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData(eventKeys.detail(eventId), data);
      void queryClient.invalidateQueries({ queryKey: eventKeys.byGroup(groupId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.oneOff() });
    },
  });
}

export function useUpdateExpectedParticipants(eventId: number, groupId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: UpdateExpectedParticipantsRequest) => {
      try {
        return await api
          .put(`events/${eventId}/expected-participants`, { json: body })
          .json<EventResponse>();
      } catch (error) {
        throw await toApiError(error);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData(eventKeys.detail(eventId), data);
      void queryClient.invalidateQueries({ queryKey: eventKeys.byGroup(groupId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.oneOff() });
      void queryClient.invalidateQueries({ queryKey: debtKeys.participants(eventId) });
      void queryClient.invalidateQueries({ queryKey: debtKeys.byEvent(eventId) });
    },
  });
}

export function useDeleteEvent(groupId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (eventId: number) => {
      try {
        await api.delete(`events/${eventId}`);
      } catch (error) {
        throw await toApiError(error);
      }
    },
    onSuccess: (_data, eventId) => {
      void queryClient.removeQueries({ queryKey: eventKeys.detail(eventId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.byGroup(groupId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.oneOff() });
    },
  });
}

export function useRemoveEventParticipant(eventId: number, groupId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (targetUserId: number) => {
      try {
        return await api
          .delete(`events/${eventId}/participants/${targetUserId}`)
          .json<EventResponse>();
      } catch (error) {
        throw await toApiError(error);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData(eventKeys.detail(eventId), data);
      void queryClient.invalidateQueries({ queryKey: eventKeys.byGroup(groupId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.oneOff() });
      void queryClient.invalidateQueries({ queryKey: debtKeys.participants(eventId) });
      void queryClient.invalidateQueries({ queryKey: debtKeys.byEvent(eventId) });
    },
  });
}

export function useSendToDistribution(eventId: number, groupId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      try {
        return await api.post(`events/${eventId}/send-to-distribution`).json<EventResponse>();
      } catch (error) {
        throw await toApiError(error);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData(eventKeys.detail(eventId), data);
      void queryClient.invalidateQueries({ queryKey: eventKeys.byGroup(groupId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.oneOff() });
    },
  });
}

export function useSetComposite(eventId: number, groupId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (composite: boolean) => {
      try {
        return await api.put(`events/${eventId}/composite`, { json: { composite } }).json<EventResponse>();
      } catch (error) {
        throw await toApiError(error);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData(eventKeys.detail(eventId), data);
      void queryClient.invalidateQueries({ queryKey: eventKeys.byGroup(groupId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.oneOff() });
    },
  });
}

export function useJoinEvent(eventId: number, groupId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      try {
        return await api.post(`events/${eventId}/join`).json<EventResponse>();
      } catch (error) {
        throw await toApiError(error);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData(eventKeys.detail(eventId), data);
      void queryClient.invalidateQueries({ queryKey: eventKeys.byGroup(groupId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.oneOff() });
      void queryClient.invalidateQueries({ queryKey: debtKeys.participants(eventId) });
      void queryClient.invalidateQueries({ queryKey: debtKeys.byEvent(eventId) });
    },
  });
}

export function useLeaveEvent(eventId: number, groupId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      try {
        return await api.post(`events/${eventId}/leave`).json<EventResponse>();
      } catch (error) {
        throw await toApiError(error);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.byGroup(groupId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.oneOff() });
    },
  });
}

export function useRevertToDraft(eventId: number, groupId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      try {
        return await api.post(`events/${eventId}/revert-to-draft`).json<EventResponse>();
      } catch (error) {
        throw await toApiError(error);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData(eventKeys.detail(eventId), data);
      void queryClient.invalidateQueries({ queryKey: eventKeys.byGroup(groupId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.oneOff() });
      void queryClient.invalidateQueries({ queryKey: positionKeys.byEvent(eventId) });
      void queryClient.invalidateQueries({ queryKey: debtKeys.byEvent(eventId) });
      void queryClient.invalidateQueries({ queryKey: debtKeys.participants(eventId) });
      void queryClient.invalidateQueries({ queryKey: debtKeys.summary() });
    },
  });
}

export function useCloseEvent(eventId: number, groupId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      try {
        return await api.post(`events/${eventId}/close`).json<EventResponse>();
      } catch (error) {
        throw await toApiError(error);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData(eventKeys.detail(eventId), data);
      void queryClient.invalidateQueries({ queryKey: eventKeys.byGroup(groupId) });
      void queryClient.invalidateQueries({ queryKey: eventKeys.oneOff() });
    },
  });
}

export function flattenPageItems<T>(pages: PageResult<T>[] | undefined): T[] {
  return pages?.flatMap((page) => page.items) ?? [];
}
