import { useEffect, useState } from 'react';
import { cx, formatMoney } from '@/shared/lib';
import { Button, Sheet, Stack } from '@/shared/ui';
import * as screenCss from './EventPositionsScreen.css';
import * as css from './CompositeExampleSheet.css';

interface CompositeExampleSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Person = 'ivan' | 'masha';
type Eater = Person | 'all';

interface DemoItem {
  id: string;
  name: string;
  kopecks: number;
}

interface DemoReceipt {
  payer: Person;
  payerName: string;
  title: string;
  items: DemoItem[];
}

const RECEIPTS: DemoReceipt[] = [
  {
    payer: 'ivan',
    payerName: 'Иван',
    title: 'Продукты',
    items: [
      { id: 'pizza', name: 'Пицца', kopecks: 60_000 },
      { id: 'salad', name: 'Салат', kopecks: 40_000 },
    ],
  },
  {
    payer: 'masha',
    payerName: 'Маша',
    title: 'Алкоголь',
    items: [{ id: 'wine', name: 'Вино', kopecks: 80_000 }],
  },
];

const CHOICES: { id: Eater; label: string }[] = [
  { id: 'ivan', label: 'Иван' },
  { id: 'masha', label: 'Маша' },
  { id: 'all', label: 'На всех' },
];

const INITIAL: Record<string, Eater> = {
  pizza: 'masha',
  salad: 'all',
  wine: 'ivan',
};

function sameAssignments(left: Record<string, Eater>, right: Record<string, Eater>): boolean {
  return (Object.keys(INITIAL) as string[]).every((id) => left[id] === right[id]);
}

function grossDebts(assignments: Record<string, Eater>) {
  let ivanToMasha = 0;
  let mashaToIvan = 0;
  for (const receipt of RECEIPTS) {
    for (const item of receipt.items) {
      const eater = assignments[item.id];
      if (eater === 'all') {
        const share = item.kopecks / 2;
        if (receipt.payer === 'ivan') mashaToIvan += share;
        else ivanToMasha += share;
      } else if (eater !== receipt.payer) {
        if (eater === 'ivan') ivanToMasha += item.kopecks;
        else mashaToIvan += item.kopecks;
      }
    }
  }
  return { ivanToMasha, mashaToIvan };
}

export function CompositeExampleSheet({ open, onOpenChange }: CompositeExampleSheetProps) {
  const [assignments, setAssignments] = useState(INITIAL);
  const { ivanToMasha, mashaToIvan } = grossDebts(assignments);
  const ivanPays = Math.max(0, ivanToMasha - mashaToIvan);
  const mashaPays = Math.max(0, mashaToIvan - ivanToMasha);
  const cleared = ivanPays === 0 && mashaPays === 0;
  const changed = !sameAssignments(assignments, INITIAL);

  useEffect(() => {
    if (open) setAssignments(INITIAL);
  }, [open]);

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Как устроен составной чек"
      description="Нажмите, кто ел блюдо. Долг идёт тому, кто оплатил чек, а встречные суммы гасятся."
    >
      <Stack gap={3}>
        <div className={cx(css.result, cleared && css.resultClear)}>
          <div className={css.resultTitle}>
            {cleared
              ? 'Переводить не нужно'
              : ivanPays > 0
                ? `Иван переводит Маше ${formatMoney(ivanPays)}`
                : `Маша переводит Ивану ${formatMoney(mashaPays)}`}
          </div>
          <div className={css.resultLine}>
            <span>Иван должен Маше</span>
            <span>{formatMoney(ivanToMasha)}</span>
          </div>
          <div className={css.resultLine}>
            <span>Маша должна Ивану</span>
            <span>{formatMoney(mashaToIvan)}</span>
          </div>
        </div>

        {RECEIPTS.map((receipt) => {
          const total = receipt.items.reduce((sum, item) => sum + item.kopecks, 0);
          return (
            <section key={receipt.payer} className={screenCss.receiptGroup}>
              <div className={screenCss.receiptHead}>
                <span className={screenCss.exampleMark}>{receipt.payerName.slice(0, 1)}</span>
                <div className={screenCss.receiptMeta}>
                  <span className={screenCss.groupTitle}>{receipt.payerName} платил</span>
                  <span className={screenCss.meta}>
                    {receipt.title} · {formatMoney(total)}
                  </span>
                </div>
              </div>
              <div className={screenCss.receiptLines}>
                {receipt.items.map((item) => (
                  <div key={item.id} className={css.item}>
                    <div className={css.itemHead}>
                      <span className={screenCss.name}>{item.name}</span>
                      <span className={screenCss.price}>{formatMoney(item.kopecks)}</span>
                    </div>
                    <div className={css.choices} role="group" aria-label={`Кто ел: ${item.name}`}>
                      {CHOICES.map((choice) => {
                        const selected = assignments[item.id] === choice.id;
                        return (
                          <Button
                            key={choice.id}
                            type="button"
                            size="sm"
                            fullWidth
                            className={css.choice}
                            variant={selected ? 'primary' : 'secondary'}
                            aria-pressed={selected}
                            onClick={() =>
                              setAssignments((current) => ({ ...current, [item.id]: choice.id }))
                            }
                          >
                            {choice.label}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}

        {changed ? (
          <Button type="button" variant="secondary" fullWidth onClick={() => setAssignments(INITIAL)}>
            Вернуть пример
          </Button>
        ) : null}
        <Button type="button" fullWidth onClick={() => onOpenChange(false)}>
          Понятно
        </Button>
      </Stack>
    </Sheet>
  );
}
