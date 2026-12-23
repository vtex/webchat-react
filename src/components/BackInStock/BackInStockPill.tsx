import { useEffect, useRef } from 'react';
import type { AnimationEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { FSButton } from '@/components/common/FSButton';
import { Icon } from '@/components/common/Icon';
import { useBackInStockOffer } from '@/contexts/BackInStockOfferContext';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

import './BackInStockPill.scss';

// Matches the keyframes in BackInStockPill.scss. Its `animationend` fires once,
// after the last of the 3 pulses.
export const PILL_RING_ANIMATION = 'weni-back-in-stock-pill-ring';

export interface BackInStockPillProps {
  onOpen: () => void;
}

export function BackInStockPill({ onOpen }: BackInStockPillProps) {
  const { t } = useTranslation();
  const { state, settlePill, shouldRestorePillFocusRef } =
    useBackInStockOffer();
  const prefersReducedMotion = usePrefersReducedMotion();
  const containerRef = useRef<HTMLSpanElement | null>(null);

  const isEntering = state.pillPhase === 'entering';
  const shouldAnimate = isEntering && !prefersReducedMotion;
  const pillClassName = `weni-back-in-stock-pill weni-back-in-stock-pill--${
    shouldAnimate ? 'entering' : 'idle'
  }`;

  useEffect(() => {
    if (isEntering && prefersReducedMotion) settlePill();
  }, [isEntering, prefersReducedMotion]);

  useEffect(() => {
    if (!shouldRestorePillFocusRef.current) return;
    shouldRestorePillFocusRef.current = false;
    containerRef.current?.querySelector('button')?.focus();
  }, []);

  function handleAnimationEnd(event: AnimationEvent<HTMLElement>) {
    if (event.animationName === PILL_RING_ANIMATION) settlePill();
  }

  return (
    <span
      ref={containerRef}
      className="weni-back-in-stock-pill__container"
      onAnimationEnd={handleAnimationEnd}
    >
      <FSButton
        className={pillClassName}
        onClick={onOpen}
      >
        <Icon
          name="notifications"
          size="medium"
          filled
          className="weni-back-in-stock-pill__icon"
        />
        <span className="weni-back-in-stock-pill__label">
          {t('back_in_stock.pill_label')}
        </span>
      </FSButton>
    </span>
  );
}

export default BackInStockPill;
