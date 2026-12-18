import type { ReactNode } from 'react';
import { CaretRight, Copy, LinkSimple, UsersThree } from '@phosphor-icons/react';
import { eventCapacityLabel } from '@/features/events/model/eventRoster';
import { CountField } from '@/features/events/ui/CountField';
import * as capacityCss from '@/features/events/ui/EventCapacityBar.css';
import * as payerCss from '@/features/debts/ui/PayerDashboardScreen.css';
import {
  AddManualButton,
  PositionCard,
  ReceiptUploadButton,
} from '@/features/positions/ui/PositionCard';
import * as positionsCss from '@/features/positions/ui/EventPositionsScreen.css';
import { ReceiptGroup } from '@/features/positions/ui/ReceiptGroup';
import { preferredBankLabel } from '@/features/profile/model/banks';
import * as paymentCss from '@/features/payments/ui/PaymentScreen.css';
import { sharedShareKopecks } from '@/features/selections/model/selectionSummary';
import { SelectionSummary } from '@/features/selections/ui/SelectionSummary';
import * as selectionCss from '@/features/selections/ui/EventSelectionScreen.css';
import type { DebtStatus, EventResponse, PositionResponse } from '@/shared/api';
import {
  debtStatusLabel,
  formatMoney,
  formatPhone,
  paymentStatusLabel,
  positionUnitPriceKopecks,
} from '@/shared/lib';
import { Badge, Button, FieldGroup, Icon, IconButton, Input, Stack } from '@/shared/ui';
import { DINNER, DINNER_TRANSFERS } from '../landing/lib/storyData';
import {
  MOCK_ANYA_SELECTION,
  MOCK_DEBTS_PAYER,
  MOCK_POSITIONS_DRAFT,
  MOCK_POSITIONS_PICKS,
  mockEvent,
} from '../landing/lib/mockEvent';
import * as css from './DemoScenario.css';

export type DemoScenarioVariant = 'create' | 'positions' | 'picks' | 'payer' | 'pay';

const ANYA_TOTAL = 148_000;
const noop = () => undefined;

function CreateScenario({ onAdvance }: { onAdvance: () => void }) {
  return (
    <Stack gap={5}>
      <FieldGroup label="Название">
        <Input value={DINNER.title} readOnly aria-label="Название сбора" />
      </FieldGroup>
      <FieldGroup label="Сколько человек" hint="Общие позиции разделятся поровну">
        <CountField value={DINNER.guests} onChange={noop} />
      </FieldGroup>
      <div className={css.invitePreview}>
        <span className={css.inviteIcon} aria-hidden>
          <Icon icon={LinkSimple} size="sm" />
        </span>
        <Stack gap={1}>
          <span className={css.inviteTitle}>Группа не нужна</span>
          <span className={css.inviteText}>После создания появится защищённая ссылка для участников</span>
        </Stack>
      </div>
      <Button type="button" fullWidth className={css.createAction} onClick={onAdvance}>
        Создать и получить ссылку
      </Button>
    </Stack>
  );
}

function DemoReceiptGroups({
  positions,
  render,
  onDiscard,
}: {
  positions: PositionResponse[];
  render: (position: PositionResponse) => ReactNode;
  onDiscard?: () => void;
}) {
  const receiptIds = Array.from(
    new Set(
      positions.map((position) => position.receiptId).filter((id): id is number => id != null),
    ),
  );
  const manual = positions.filter((position) => position.receiptId == null);
  const numbered = receiptIds.length > 1;

  return (
    <Stack gap={3}>
      {receiptIds.map((id, index) => (
        <ReceiptGroup
          key={id}
          title={numbered ? `Чек ${index + 1}` : 'Чек'}
          mark={index + 1}
          onDiscard={onDiscard}
        >
          {positions.filter((position) => position.receiptId === id).map(render)}
        </ReceiptGroup>
      ))}
      {manual.length > 0 ? (
        <ReceiptGroup title="Вручную" onDiscard={onDiscard}>
          {manual.map(render)}
        </ReceiptGroup>
      ) : null}
    </Stack>
  );
}

function isSoldOut(position: PositionResponse): boolean {
  if (position.soldOut != null) return position.soldOut;
  const remaining = position.remainingQuantity ?? 0;
  const mine = position.mySelectedQuantity ?? 0;
  return remaining <= 0 && mine <= 0;
}

function payerBadgeTone(status: DebtStatus): 'neutral' | 'warning' | 'success' {
  if (status === 'PAID') return 'success';
  if (status === 'PENDING_CONFIRMATION') return 'warning';
  return 'neutral';
}

function payerStatusLabel(name: string, status: DebtStatus): string {
  if (name === 'Аня' && status === 'PENDING_CONFIRMATION') {
    return paymentStatusLabel('DEBTOR_CONFIRMED');
  }
  return debtStatusLabel(status);
}

function DemoCapacity({ event }: { event: EventResponse }) {
  return (
    <div className={capacityCss.panel}>
      <div className={capacityCss.previewRow}>
        <span className={capacityCss.previewIcon} aria-hidden>
          <Icon icon={UsersThree} size="sm" />
        </span>
        <span className={capacityCss.previewTitle}>Участники</span>
        <span className={capacityCss.previewMeta}>{eventCapacityLabel(event)}</span>
      </div>
    </div>
  );
}

/** В кадре телефона остаются действие, обычная позиция и общая — список целиком не обрезается. */
function framedDraftPositions(positions: PositionResponse[]): PositionResponse[] {
  const lead = positions.find((position) => !position.shared);
  const shared = positions.find((position) => position.shared);
  const picked = [lead, shared].filter((position): position is PositionResponse => position != null);
  return picked.length > 0 ? picked : positions.slice(0, 2);
}

function PositionsScenario({
  onAdvance,
  framed = false,
}: {
  onAdvance: () => void;
  framed?: boolean;
}) {
  const event = mockEvent('DRAFT');
  const positions = framed ? framedDraftPositions(MOCK_POSITIONS_DRAFT) : MOCK_POSITIONS_DRAFT;
  const total = MOCK_POSITIONS_DRAFT.reduce((sum, position) => sum + position.totalPriceKopecks, 0);

  return (
    <div className={css.scenario}>
      <DemoCapacity event={event} />
      <div className={positionsCss.uploadRow}>
        <ReceiptUploadButton className={positionsCss.uploadAction} onFilesSelected={noop} />
        <AddManualButton className={positionsCss.uploadAction} onClick={noop} />
      </div>
      <p className={positionsCss.bannerInfo}>Позиции добавлены из двух чеков</p>
      <DemoReceiptGroups
        positions={positions}
        onDiscard={noop}
        render={(position) => (
          <PositionCard
            key={position.id}
            position={position}
            onEdit={noop}
            onMarkShared={noop}
            onUnmarkShared={noop}
            onSplit={noop}
            onUnsplit={noop}
            onDelete={noop}
          />
        )}
      />
      <div className={css.dockedFooter}>
        <div className={positionsCss.footerPreview}>
          <span>{event.joinedCount}/{event.expectedParticipantCount} в сборе</span>
          <span className={positionsCss.footerTotal}>Итого: {formatMoney(total)}</span>
        </div>
        <Button type="button" fullWidth onClick={onAdvance}>
          Запустить сбор
        </Button>
      </div>
    </div>
  );
}

function PicksScenario({ onAdvance }: { onAdvance: () => void }) {
  const event = mockEvent('DISTRIBUTION');
  const participantCount = event.expectedParticipantCount;

  return (
    <div className={css.scenario}>
      <DemoCapacity event={event} />
      <DemoReceiptGroups
        positions={MOCK_POSITIONS_PICKS}
        render={(position) => {
          if (position.shared) {
            return (
            <div key={position.id} className={`${selectionCss.row} ${selectionCss.rowShared}`}>
              <div className={selectionCss.rowTop}>
                <span className={selectionCss.name}>{position.name}</span>
                <span className={selectionCss.price}>{formatMoney(position.totalPriceKopecks)}</span>
              </div>
              <div className={selectionCss.rowBottom}>
                <span className={selectionCss.sharedMark}>На всех</span>
                <span className={selectionCss.shareDue}>
                  {formatMoney(sharedShareKopecks(position.totalPriceKopecks, participantCount))} с вас
                </span>
              </div>
              {position.linesMerged ? (
                <p className={selectionCss.mergedNote}>Одинаковые позиции объединены в одну</p>
              ) : null}
            </div>
            );
          }
          const quantity = position.mySelectedQuantity ?? 0;
          const max = position.remainingQuantity ?? 0;
          const soldOut = isSoldOut(position);
          const leftoverHint = soldOut ? 'разобрали' : `осталось ${max}`;
          return (
            <div
              key={position.id}
              className={soldOut ? `${selectionCss.row} ${selectionCss.rowSoldOut}` : selectionCss.row}
            >
              <div className={selectionCss.rowTop}>
                <span className={soldOut ? selectionCss.nameSoldOut : selectionCss.name}>
                  {position.name}
                </span>
                <span className={selectionCss.price}>{formatMoney(position.totalPriceKopecks)}</span>
              </div>
              <div className={selectionCss.rowBottom}>
                <span className={selectionCss.meta}>
                  {formatMoney(positionUnitPriceKopecks(position))}/шт · {leftoverHint}
                </span>
                {!soldOut ? (
                  <div className={selectionCss.qtyStepper} aria-label={`Выбрано: ${quantity}`}>
                    <span className={selectionCss.qtyBtn} aria-hidden>−</span>
                    <span className={selectionCss.qtyValue}>{quantity}</span>
                    <span className={selectionCss.qtyBtn} aria-hidden>+</span>
                  </div>
                ) : null}
              </div>
              {position.linesMerged ? (
                <p className={selectionCss.mergedNote}>Одинаковые позиции объединены в одну</p>
              ) : null}
            </div>
          );
        }}
      />
      <div className={css.dockedFooter}>
        <div className={selectionCss.footerSum}>
          <span>Твоя сумма</span>
          <span className={selectionCss.footerAmount}>{formatMoney(ANYA_TOTAL)}</span>
        </div>
        <Button type="button" fullWidth onClick={onAdvance}>
          Скинуть {formatMoney(ANYA_TOTAL)}
        </Button>
      </div>
    </div>
  );
}

function PayScenario({ onAdvance }: { onAdvance: () => void }) {
  const event = mockEvent('CALCULATED');

  return (
    <Stack gap={6}>
      <DemoCapacity event={event} />
      <div className={paymentCss.amountBlock}>
        <span className={paymentCss.amountLabel}>К переводу</span>
        <span className={paymentCss.amountValue}>{formatMoney(ANYA_TOTAL)}</span>
      </div>
      <div className={paymentCss.detailsCard}>
        <Stack gap={3}>
          <span className={paymentCss.creditorName}>{DINNER.payer}</span>
          <div className={paymentCss.detailRow}>
            <Stack gap={1} flex={1}>
              <span className={paymentCss.detailLabel}>Банк</span>
              <p className={paymentCss.detailsText}>{preferredBankLabel('sber')}</p>
            </Stack>
          </div>
          <div className={paymentCss.detailRow}>
            <Stack gap={1} flex={1}>
              <span className={paymentCss.detailLabel}>Телефон для СБП</span>
              <p className={paymentCss.detailsText}>{formatPhone('+79001234567')}</p>
            </Stack>
            <IconButton variant="bare" aria-label="Скопировать телефон" tabIndex={-1} onClick={noop}>
              <Icon icon={Copy} size="sm" />
            </IconButton>
          </div>
        </Stack>
      </div>
      <p className={paymentCss.hint}>
        Переведи в банке и нажми «Отправил». Чек можно прикрепить, но это необязательно
      </p>
      <Button type="button" variant="secondary" fullWidth tabIndex={-1} onClick={noop}>
        Прикрепить чек перевода
      </Button>
      <Button type="button" fullWidth onClick={onAdvance}>
        Отправил
      </Button>
      <SelectionSummary title="Твои позиции" items={MOCK_ANYA_SELECTION} variant="plain" />
    </Stack>
  );
}

function PayerScenario() {
  const event = mockEvent('CALCULATED');

  return (
    <div className={payerCss.body}>
      <DemoCapacity event={event} />
      <Stack gap={2}>
        <p className={payerCss.progress}>Проверь переводы участников</p>
        <p className={payerCss.progressMeta}>Подтверди получение или отметь проблему</p>
      </Stack>
      <div className={payerCss.toolbar}>
        <Button type="button" onClick={noop}>Всё на месте</Button>
        <Button type="button" variant="secondary" onClick={noop}>Напомнить</Button>
      </div>
      <Stack gap={3}>
        {DINNER_TRANSFERS.map((share) => {
          const debt = MOCK_DEBTS_PAYER.find((item) => item.amountKopecks === share.amount);
          const status = debt?.status ?? 'UNPAID';
          return (
            <div key={share.name} className={payerCss.participantRow}>
              <div className={payerCss.participantHeader}>
                <span className={css.iconSlot} aria-hidden>
                  <Icon icon={CaretRight} size="sm" />
                </span>
                <div className={payerCss.participantMain}>
                  <span className={payerCss.participantName}>{share.name}</span>
                  <span className={payerCss.participantAmount}>{formatMoney(share.amount)}</span>
                </div>
                <Badge tone={payerBadgeTone(status)}>{payerStatusLabel(share.name, status)}</Badge>
              </div>
            </div>
          );
        })}
      </Stack>
    </div>
  );
}

export interface DemoScenarioProps {
  variant: DemoScenarioVariant;
  onAdvance?: () => void;
  /** Кадр лендинга: экран должен читаться целиком, без обрезки снизу. */
  framed?: boolean;
}

export function DemoScenario({ variant, onAdvance = noop, framed = false }: DemoScenarioProps) {
  if (variant === 'create') return <CreateScenario onAdvance={onAdvance} />;
  if (variant === 'positions') return <PositionsScenario onAdvance={onAdvance} framed={framed} />;
  if (variant === 'picks') return <PicksScenario onAdvance={onAdvance} />;
  if (variant === 'pay') return <PayScenario onAdvance={onAdvance} />;
  return <PayerScenario />;
}
