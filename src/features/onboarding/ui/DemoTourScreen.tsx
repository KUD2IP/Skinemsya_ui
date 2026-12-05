import { useState, type MouseEvent } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { AnimatePresence, motion } from 'motion/react';
import { DemoScenario, type DemoScenarioVariant } from '@/app/demo/DemoScenario';
import { fade, haptics } from '@/shared/lib';
import { Button, Screen, ScreenBack } from '@/shared/ui';
import * as css from './DemoTourScreen.css';

const steps: Array<{
  variant: DemoScenarioVariant;
  title: string;
  description: string;
}> = [
  {
    variant: 'create',
    title: 'Создайте сбор без группы',
    description: 'Назовите счёт и укажите число участников. Для одного ужина больше ничего не нужно.',
  },
  {
    variant: 'positions',
    title: 'Добавьте один или несколько чеков',
    description: 'Позиции появятся автоматически. Два чека останутся доступны и после запуска сбора.',
  },
  {
    variant: 'picks',
    title: 'Каждый выбирает своё',
    description: 'Отправьте защищённую ссылку. Общие позиции разделятся, а личная сумма обновится сразу.',
  },
  {
    variant: 'pay',
    title: 'Участник отмечает перевод',
    description: 'Сумма и реквизиты уже на экране. Скриншот перевода можно приложить, но это необязательно.',
  },
  {
    variant: 'payer',
    title: 'Плательщик проверяет',
    description: 'Он подтверждает поступления и закрывает сбор. Видно, кто уже скинулся и кому напомнить.',
  },
];

export function DemoTourScreen() {
  const navigate = useNavigate();
  const [stepIndex, setStepIndex] = useState(0);
  const step = steps[stepIndex];
  const isLast = stepIndex === steps.length - 1;

  const finish = () => {
    haptics.success();
    void navigate({ to: '/' });
  };

  const advance = () => {
    if (isLast) {
      finish();
      return;
    }
    haptics.tap();
    setStepIndex((current) => Math.min(current + 1, steps.length - 1));
  };

  const rewind = () => {
    if (stepIndex === 0) return;
    haptics.tap();
    setStepIndex((current) => Math.max(0, current - 1));
  };

  const turnPage = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof Element) || target.closest('button, a, input, textarea, select')) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    if (x < bounds.width / 2) rewind();
    else advance();
  };

  return (
    <Screen
      title="Пример"
      subtitle={`Ужин без группы · шаг ${stepIndex + 1} из ${steps.length}`}
      headerLeading={<ScreenBack onBack={() => void navigate({ to: '/' })} />}
      headerAction={
        <Button type="button" variant="ghost" size="sm" onClick={() => void navigate({ to: '/' })}>
          Выйти
        </Button>
      }
    >
      <div className={css.tour} onClick={turnPage}>
        <div className={css.progress} aria-label={`Шаг ${stepIndex + 1} из ${steps.length}`}>
          {steps.map((item, index) => (
            <button
              key={item.variant}
              type="button"
              className={css.progressButton}
              aria-label={`Шаг ${index + 1}: ${item.title}`}
              aria-current={index === stepIndex ? 'step' : undefined}
              onClick={() => setStepIndex(index)}
            >
              <span className={css.progressSegment({ active: index <= stepIndex })} />
            </button>
          ))}
        </div>

        <div className={css.stage}>
          <div className={css.stepIntro}>
            <span className={css.eyebrow}>Демо · данные не сохраняются</span>
            <h2 className={css.stepTitle}>{step.title}</h2>
            <p className={css.stepDescription}>{step.description}</p>
          </div>

          <div className={css.scenarioFrame}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step.variant}
                variants={fade}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <DemoScenario variant={step.variant} onAdvance={advance} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </Screen>
  );
}
