import { useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { cx, useMediaQuery, usePrefersReducedMotion } from '@/shared/lib';
import { LandingDemo } from '../components/LandingDemo';
import type { LandingDemoVariant } from '../components/LandingDemo';
import { LandingPhone } from '../components/LandingPhone';
import { LandingReveal } from '../components/LandingReveal';
import { LandingSection } from '../components/LandingSection';
import { landingBeatFade, landingScreenSwap } from '../lib/landingMotion';
import { useLandingScrollRef } from '../lib/scrollRoot';
import * as css from './LandingStory.css';

interface Beat {
  time: string;
  title: string;
  text: string;
  factLabel: string;
  fact: string;
  variant: LandingDemoVariant;
}

const BEATS: Beat[] = [
  {
    time: '21:35',
    title: 'Создали один сбор',
    text: 'Марк назвал ужин и указал четырёх участников. Группу ради одного вечера создавать не пришлось.',
    factLabel: 'Для приглашения',
    fact: '1 ссылка',
    variant: 'create',
  },
  {
    time: '21:40',
    title: 'Добавили два чека',
    text: 'Блюда распознались автоматически. Оба чека остались в сборе, а общий чай разделится поровну.',
    factLabel: 'В списке',
    fact: '8 позиций',
    variant: 'positions',
  },
  {
    time: '21:45',
    title: 'Каждый отметил своё',
    text: 'Аня перешла по защищённой ссылке, выбрала роллы и гёдза. Сумма обновилась без калькулятора.',
    factLabel: 'У Ани вышло',
    fact: '1 480 ₽',
    variant: 'picks',
  },
  {
    time: '21:47',
    title: 'Отметили перевод',
    text: 'Аня перевела через банк и нажала «Отправил». Реквизиты и сумма уже были на экране.',
    factLabel: 'Лишних напоминаний',
    fact: '0',
    variant: 'pay',
  },
  {
    time: '21:52',
    title: 'Проверили поступления',
    text: 'Марк видит статус каждого, подтверждает переводы и закрывает сбор.',
    factLabel: 'Собирается Марку',
    fact: '3 350 ₽',
    variant: 'payer',
  },
];

export function LandingStory() {
  const reduced = usePrefersReducedMotion();
  const timelineFocus = useMediaQuery('(min-width: 1024px)');
  const scrollRef = useLandingScrollRef();
  const beatsRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const { scrollYProgress } = useScroll({
    target: beatsRef,
    container: scrollRef ?? undefined,
    offset: ['start 70%', 'end 60%'],
  });
  const railScale = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.75 });

  const activeVariant = BEATS[active].variant;

  return (
    <LandingSection id="story">
      <LandingReveal className={css.intro}>
        <p className={css.kicker}>Тот же ужин, шаг за шагом</p>
        <h2 className={css.introTitle}>От одной ссылки до последнего перевода</h2>
        <p className={css.introText}>
          Без новой группы и калькулятора. Чеки, позиции, доли и статусы остаются перед глазами.
        </p>
      </LandingReveal>

      <div className={css.grid}>
        <div className={css.beats} ref={beatsRef}>
          <span className={css.rail} aria-hidden>
            <motion.span
              className={css.railFill}
              style={reduced ? { transform: 'scaleY(1)' } : { scaleY: railScale }}
            />
          </span>

          {BEATS.map((beat, index) => (
            <motion.div
              key={beat.variant}
              className={css.beat}
              animate={
                reduced || !timelineFocus
                  ? undefined
                  : { opacity: index === active ? 1 : 0.48 }
              }
              transition={reduced || !timelineFocus ? undefined : landingBeatFade}
              onViewportEnter={reduced ? undefined : () => setActive(index)}
              viewport={{ margin: '-40% 0px -40% 0px' }}
            >
              <span className={css.beatTime}>
                <span
                  className={cx(css.beatDot, index <= active && css.beatDotActive)}
                  aria-hidden
                />
                {beat.time}
              </span>
              <div className={css.beatBody}>
                <h3 className={css.beatTitle}>{beat.title}</h3>
                <p className={css.beatText}>{beat.text}</p>
                <p className={css.beatFact}>
                  <span className={css.beatFactLabel}>{beat.factLabel}</span>
                  <span>{beat.fact}</span>
                </p>
              </div>
              <div className={cx(css.beatPhone, reduced && css.beatPhoneForced)}>
                <LandingPhone>
                  <LandingDemo variant={beat.variant} />
                </LandingPhone>
              </div>
            </motion.div>
          ))}
        </div>

        {reduced ? null : (
          <div className={css.stickyCol}>
            <div className={css.stickyInner}>
              <div className={css.phoneStage}>
                <LandingPhone>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={activeVariant}
                      className={css.phoneScreen}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={landingScreenSwap}
                    >
                      <LandingDemo variant={activeVariant} />
                    </motion.div>
                  </AnimatePresence>
                </LandingPhone>
              </div>
            </div>
          </div>
        )}
      </div>
    </LandingSection>
  );
}
