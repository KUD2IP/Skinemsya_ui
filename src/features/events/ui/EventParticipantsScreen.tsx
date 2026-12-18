import { useMemo, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Trash } from '@phosphor-icons/react';
import { telegramPhotoUrl } from '@/features/auth';
import { debtKeys, useEventDebtsQuery, useParticipantsStatusQuery } from '@/features/debts';
import { usePositionsQuery } from '@/features/positions/api/queries';
import { groupKeys, useGroupMembersQuery, useGroupQuery } from '@/features/groups/api/queries';
import { InviteLinkButton } from '@/features/groups/ui/InviteLinkButton';
import * as membersCss from '@/features/groups/ui/GroupMembers.css';
import { isApiError } from '@/shared/api';
import {
  Avatar,
  Button,
  EmptyState,
  FieldGroup,
  Icon,
  IconButton,
  RefreshIconButton,
  Screen,
  ScreenBack,
  Sheet,
  SkeletonList,
  Stack,
  toast,
} from '@/shared/ui';
import { avatarToneFromSeed, formatTelegramUsername, haptics, memberDisplayLabel, useScreenRefresh } from '@/shared/lib';
import {
  eventKeys,
  useEventInviteLinkQuery,
  useEventQuery,
  useLeaveEvent,
  useRemoveEventParticipant,
  useUpdateExpectedParticipants,
} from '../api/queries';
import {
  LEAVE_BLOCKED_BY_TRANSFER,
  canChangeExpectedCount,
  leaveBlockedMessage,
  canLeaveEvent,
  canRemoveEventParticipant,
  eventCapacityLabel,
} from '../model/eventRoster';
import { CountField } from './CountField';
import * as revertCss from './RevertToDraftControl.css';

interface EventParticipantsScreenProps {
  groupId: number;
  eventId: number;
  currentUserId?: number;
}

export function EventParticipantsScreen({
  groupId,
  eventId,
  currentUserId,
}: EventParticipantsScreenProps) {
  const navigate = useNavigate();
  const { data: event, isLoading: eventLoading, isError: eventError } =
    useEventQuery(eventId);
  const { data: status, isLoading: statusLoading, isError: statusError } =
    useParticipantsStatusQuery(eventId, event?.currentUserJoined === true);
  const { refresh, refreshing } = useScreenRefresh([
    eventKeys.detail(eventId),
    debtKeys.byEvent(eventId),
    debtKeys.participants(eventId),
    groupKeys.members(groupId),
    groupKeys.detail(groupId),
  ]);
  const { data: members } = useGroupMembersQuery(groupId);
  const { data: group } = useGroupQuery(groupId);
  const leave = useLeaveEvent(eventId, groupId);
  const inviteLink = useEventInviteLinkQuery(eventId);
  const removeParticipant = useRemoveEventParticipant(eventId, groupId);
  const updateCount = useUpdateExpectedParticipants(eventId, groupId);
  const [editingCount, setEditingCount] = useState(false);
  const [countDraft, setCountDraft] = useState<number | ''>('');
  const [userToRemove, setUserToRemove] = useState<number | null>(null);
  const [leaveDenied, setLeaveDenied] = useState(false);

  const memberMap = useMemo(
    () => new Map((members ?? []).map((member) => [member.userId, member])),
    [members],
  );

  const people = status?.participants ?? [];
  const canLeave = event ? canLeaveEvent(event, currentUserId) : false;
  const { data: positions } = usePositionsQuery(eventId);
  const { data: debts, isLoading: debtsLoading, isError: debtsError } = useEventDebtsQuery(
    eventId,
    event?.currentUserJoined === true,
  );
  const hasFixedDebts = (debts ?? []).length > 0;
  const transferWaiting =
    currentUserId != null &&
    (debts ?? []).some(
      (debt) =>
        debt.debtorId === currentUserId &&
        (debt.status === 'PENDING_CONFIRMATION' ||
          debt.paymentStatus === 'DEBTOR_CONFIRMED' ||
          debt.paymentStatus === 'DISPUTED'),
    );
  const canEditCount = event ? canChangeExpectedCount(event, currentUserId) : false;
  const minCount = Math.max(2, event?.joinedCount ?? 2);

  const openCountEditor = () => {
    if (!event) return;
    setCountDraft(event.expectedParticipantCount);
    setEditingCount(true);
  };

  const handleSaveCount = async () => {
    if (countDraft === '' || typeof countDraft !== 'number') {
      toast.error('Укажите число');
      return;
    }
    try {
      await updateCount.mutateAsync({ expectedParticipantCount: countDraft });
      haptics.success();
      toast.success('Количество обновлено');
      setEditingCount(false);
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось изменить количество');
    }
  };

  const handleLeave = async () => {
    try {
      await leave.mutateAsync();
      haptics.success();
      await navigate(
        event?.oneOff
          ? { to: '/' }
          : { to: '/groups/$groupId', params: { groupId: String(groupId) } },
      );
    } catch (error) {
      haptics.error();
      const explanation = leaveBlockedMessage(error, 'Не удалось выйти из сбора');
      if (explanation === LEAVE_BLOCKED_BY_TRANSFER) setLeaveDenied(true);
      toast.error(explanation);
    }
  };

  const handleRemove = async () => {
    if (userToRemove == null) return;
    try {
      await removeParticipant.mutateAsync(userToRemove);
      haptics.success();
      toast.saved('Участник удалён из сбора');
    } catch (error) {
      haptics.error();
      toast.error(isApiError(error) ? error.message : 'Не удалось удалить участника');
    } finally {
      setUserToRemove(null);
    }
  };

  const personLabel = (userId: number) => {
    if (userId === currentUserId) return 'Вы';
    const member = memberMap.get(userId);
    return member
      ? memberDisplayLabel(member.displayName, member.telegramUsername)
      : `Участник #${userId}`;
  };

  const personUsername = (userId: number) => {
    const member = memberMap.get(userId);
    return member?.telegramUsername ? formatTelegramUsername(member.telegramUsername) : null;
  };

  const personPhoto = (userId: number) => {
    const member = memberMap.get(userId);
    if (member?.photoUrl) return member.photoUrl;
    if (userId === currentUserId) return telegramPhotoUrl();
    return null;
  };

  const personRole = (userId: number) => {
    if (!event) return null;
    const paid = event.composite
      ? (positions ?? []).some((position) => position.paidByUserId === userId) ||
        (debts ?? []).some((debt) => debt.creditorId === userId)
      : userId === event.payerId;
    if (userId === event.createdBy && paid) return 'Создатель · платил';
    if (userId === event.createdBy) return 'Создатель';
    if (paid) return 'Плательщик';
    return null;
  };

  const isLoading = eventLoading || statusLoading;
  const isError = eventError || statusError;

  return (
    <Screen
      title="Участники"
      subtitle={event ? eventCapacityLabel(event) : undefined}
      headerLeading={
        <ScreenBack
          onBack={() =>
            void navigate({
              to: '/groups/$groupId/events/$eventId',
              params: { groupId: String(groupId), eventId: String(eventId) },
            })
          }
        />
      }
      refreshing={refreshing && !isLoading}
      headerAction={<RefreshIconButton refreshing={refreshing} onRefresh={() => void refresh()} />}
    >
      {isLoading ? (
        <SkeletonList rows={3} leading={44} trailing={false} />
      ) : isError || !event ? (
        <EmptyState
          title="Не удалось загрузить участников"
          actions={
            <Button variant="secondary" loading={refreshing} onClick={() => void refresh()}>
              Повторить
            </Button>
          }
        />
      ) : (
        <Stack gap={5}>
          <InviteLinkButton
            link={inviteLink.data}
            isLoading={inviteLink.isLoading}
            isError={inviteLink.isError}
          />
          {canEditCount ? (
            <Button type="button" variant="secondary" onClick={openCountEditor}>
              Изменить количество
            </Button>
          ) : null}

          <div className={membersCss.membersList} role="list">
            {people.map((person) => {
              const role = personRole(person.userId);
              const username = personUsername(person.userId);
              return (
                <div key={person.userId} className={membersCss.memberRow} role="listitem">
                  <Avatar
                    name={personLabel(person.userId)}
                    size="md"
                    tone={avatarToneFromSeed(String(person.userId))}
                    src={personPhoto(person.userId)}
                  />
                  <span className={membersCss.memberBody}>
                    <span className={membersCss.memberName}>{personLabel(person.userId)}</span>
                    {username ? <span className={membersCss.memberUsername}>{username}</span> : null}
                  </span>
                  {role ? <span className={membersCss.rolePill}>{role}</span> : null}
                  {!(debtsLoading && !debtsError) && canRemoveEventParticipant(event, person.userId, currentUserId, group?.ownerId, debts ?? []) ? (
                    <IconButton
                      variant="bare"
                      aria-label={`Удалить ${personLabel(person.userId)}`}
                      onClick={() => {
                        haptics.tap();
                        setUserToRemove(person.userId);
                      }}
                    >
                      <Icon icon={Trash} size="sm" />
                    </IconButton>
                  ) : null}
                </div>
              );
            })}
          </div>

          {canLeave && (hasFixedDebts || transferWaiting || leaveDenied) ? (
            <p className={revertCss.lockedNote}>{LEAVE_BLOCKED_BY_TRANSFER}</p>
          ) : null}
          {canLeave && !hasFixedDebts && !transferWaiting && !leaveDenied && !(debtsLoading && !debtsError) ? (
            <Button
              type="button"
              variant="secondary"
              loading={leave.isPending}
              onClick={() => void handleLeave()}
            >
              Выйти из сбора
            </Button>
          ) : null}
        </Stack>
      )}

      <Sheet
        open={userToRemove != null}
        onOpenChange={(open) => {
          if (!open) setUserToRemove(null);
        }}
        title="Удалить из сбора?"
        description={
          userToRemove != null
            ? `${personLabel(userToRemove)} больше не будет в этом сборе.`
            : undefined
        }
      >
        <Stack gap={3}>
          <Button
            type="button"
            variant="secondary"
            fullWidth
            loading={removeParticipant.isPending}
            onClick={() => void handleRemove()}
          >
            Да, удалить
          </Button>
          <Button type="button" fullWidth onClick={() => setUserToRemove(null)}>
            Отмена
          </Button>
        </Stack>
      </Sheet>

      <Sheet open={editingCount} onOpenChange={setEditingCount} title="Сколько человек">
        <Stack gap={6}>
          <FieldGroup
            label="Было за столом"
            hint={`Не меньше уже вошедших (${minCount})`}
          >
            <CountField
              value={countDraft}
              min={minCount}
              max={99}
              onChange={setCountDraft}
            />
          </FieldGroup>
          <Button
            type="button"
            fullWidth
            loading={updateCount.isPending}
            onClick={() => void handleSaveCount()}
          >
            Сохранить
          </Button>
        </Stack>
      </Sheet>
    </Screen>
  );
}
