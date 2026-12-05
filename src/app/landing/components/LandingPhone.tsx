import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { DINNER } from '../lib/storyData';
import * as css from './LandingPhone.css';

export interface LandingPhoneProps {
  children: ReactNode;
}

function StatusIcons() {
  return (
    <span className={css.statusIcons} aria-hidden>
      <svg width="15" height="10" viewBox="0 0 15 10" fill="currentColor">
        <rect x="0" y="7" width="2.4" height="3" rx="0.8" />
        <rect x="4" y="5" width="2.4" height="5" rx="0.8" />
        <rect x="8" y="2.5" width="2.4" height="7.5" rx="0.8" />
        <rect x="12" y="0" width="2.4" height="10" rx="0.8" opacity="0.4" />
      </svg>
      <svg width="13" height="10" viewBox="0 0 13 10" fill="none" stroke="currentColor">
        <path d="M1 3.4a8 8 0 0 1 11 0" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M3.4 6a4.6 4.6 0 0 1 6.2 0" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="6.5" cy="8.6" r="1.1" fill="currentColor" stroke="none" />
      </svg>
      <svg width="22" height="11" viewBox="0 0 22 11" fill="none">
        <rect
          x="0.6"
          y="0.6"
          width="18"
          height="9.8"
          rx="3"
          stroke="currentColor"
          strokeWidth="1.1"
          opacity="0.5"
        />
        <rect x="2.2" y="2.2" width="13" height="6.6" rx="1.8" fill="currentColor" />
        <path
          d="M20.4 4v3a2 2 0 0 0 0-3Z"
          fill="currentColor"
          opacity="0.5"
        />
      </svg>
    </span>
  );
}

/** Вписывает экран в кадр: мини-приложение открывается на весь телефон, без обрезки снизу. */
function useFrameScale(content: ReactNode) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const scalerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const scaler = scalerRef.current;
    if (!viewport || !scaler) return;

    let measuring = false;

    const fit = () => {
      if (measuring) return;
      const styles = getComputedStyle(viewport);
      const available =
        viewport.clientHeight - parseFloat(styles.paddingTop) - parseFloat(styles.paddingBottom);
      if (available <= 0) return;

      measuring = true;
      scaler.style.transform = 'none';
      scaler.style.width = '100%';
      const needed = scaler.scrollHeight;
      const next = needed > available + 1 ? Math.round((available / needed) * 1000) / 1000 : 1;
      if (next < 1) {
        scaler.style.width = `${100 / next}%`;
        scaler.style.transform = `scale(${next})`;
      } else {
        scaler.style.width = '';
        scaler.style.transform = '';
      }
      setScale((current) => (current === next ? current : next));
      requestAnimationFrame(() => {
        measuring = false;
      });
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(viewport);
    observer.observe(scaler);
    return () => observer.disconnect();
  }, [content]);

  return { viewportRef, scalerRef, scale };
}

/** Корпус iPhone: титановая рамка, Dynamic Island и статусбар. Шапка Telegram не рисуется — приложение на весь экран. */
export function LandingPhone({ children }: LandingPhoneProps) {
  const { viewportRef, scalerRef, scale } = useFrameScale(children);

  return (
    <div className={css.device} aria-hidden {...{ inert: '' }}>
      <span className={css.btnAction} />
      <span className={css.btnVolumeUp} />
      <span className={css.btnVolumeDown} />
      <span className={css.btnPower} />

      <div className={css.screen}>
        <div className={css.screenHeader}>
          <div className={css.topBand}>
            <span className={css.island}>
              <span className={css.islandLens} />
            </span>
            <div className={css.statusBar}>
              <span className={css.statusTime}>{DINNER.clock}</span>
              <span className={css.statusSpacer} aria-hidden />
              <StatusIcons />
            </div>
          </div>
        </div>

        <div className={css.content} ref={viewportRef}>
          <div
            ref={scalerRef}
            className={css.scaler}
            style={
              scale < 1
                ? { width: `${100 / scale}%`, transform: `scale(${scale})` }
                : undefined
            }
          >
            {children}
          </div>
        </div>

        <span className={css.homeBar} />
      </div>
    </div>
  );
}
