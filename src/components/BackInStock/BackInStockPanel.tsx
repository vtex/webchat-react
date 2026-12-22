import { useEffect, useLayoutEffect, useRef } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/common/Button';
import { FSButton } from '@/components/common/FSButton';
import { useChatContext } from '@/contexts/ChatContext';
import { useBackInStockOffer } from '@/contexts/BackInStockOfferContext';
import { useBackInStockContactForm } from '@/hooks/useBackInStockContactForm';
import { BackInStockProductPreview } from './BackInStockProductPreview';
import { BackInStockContactFields } from './BackInStockContactFields';

import './BackInStockPanel.scss';

// FR-021: without the Shopping Assistant the confirmation closes by itself.
export const PANEL_AUTO_CLOSE_MS = 5000;

const TITLE_ID = 'weni-back-in-stock-panel-title';

export interface BackInStockPanelProps {
  onSimilarProducts: () => void;
}

export function BackInStockPanel({ onSimilarProducts }: BackInStockPanelProps) {
  const { t } = useTranslation();
  const { config, isBackInStockOnlyMode } = useChatContext();
  const offerApi = useBackInStockOffer();
  const form = useBackInStockContactForm();
  const titleRef = useRef<HTMLHeadingElement | null>(null);

  const { offer } = offerApi.state;
  const isConfirmation = form.panelStatus === 'confirmation';
  const isAssistantVisible = isBackInStockOnlyMode !== true;
  const shouldAutoClose = isConfirmation && !isAssistantVisible;
  const shouldOfferSimilarProducts = isConfirmation && isAssistantVisible;
  const position =
    config?.position === 'bottom-left' ? 'bottom-left' : 'bottom-right';
  const panelClassName = [
    'weni-back-in-stock-panel',
    `weni-back-in-stock-panel--${position}`,
    isConfirmation && 'weni-back-in-stock-panel--confirmation',
  ]
    .filter(Boolean)
    .join(' ');

  useLayoutEffect(() => {
    titleRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!shouldAutoClose) return undefined;
    const timer = setTimeout(
      () => offerApi.closePanel('auto'),
      PANEL_AUTO_CLOSE_MS,
    );
    return () => clearTimeout(timer);
  }, [shouldAutoClose]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void form.submit();
  }

  if (!offer) return null;

  return (
    <section
      className={panelClassName}
      aria-labelledby={TITLE_ID}
    >
      <header className="weni-back-in-stock-panel__header">
        <h2
          id={TITLE_ID}
          ref={titleRef}
          tabIndex={-1}
          className="weni-back-in-stock-panel__title"
        >
          {isConfirmation
            ? t('back_in_stock.success_title')
            : t('back_in_stock.panel_title')}
        </h2>
        <Button
          className="weni-back-in-stock-panel__close"
          variant="tertiary"
          icon="close"
          iconColor="fg-emphasized"
          aria-label={t('back_in_stock.close_panel')}
          onClick={() => offerApi.closePanel('close')}
        />
      </header>

      <div className="weni-back-in-stock-panel__content">
        <BackInStockProductPreview {...offer.preview} />

        {isConfirmation ? (
          <>
            <p className="weni-back-in-stock-panel__description">
              {t('back_in_stock.panel_description')}
            </p>
            {shouldOfferSimilarProducts && (
              <>
                <p className="weni-back-in-stock-panel__description">
                  {t('back_in_stock.wait_prompt')}
                </p>
                <footer className="weni-back-in-stock-panel__actions">
                  <FSButton onClick={onSimilarProducts}>
                    {t('back_in_stock.show_similar_products')}
                  </FSButton>
                </footer>
              </>
            )}
          </>
        ) : (
          <form
            className="weni-back-in-stock-panel__form"
            noValidate
            onSubmit={handleSubmit}
          >
            <p className="weni-back-in-stock-panel__description">
              {t('back_in_stock.panel_description')}
            </p>
            <BackInStockContactFields
              draft={form.draft}
              fieldErrors={form.fieldErrors}
              isDisabled={form.isSubmitting}
              onNameChange={form.handleNameChange}
              onDdiChange={form.handleDdiChange}
              onNationalChange={form.handleNationalChange}
            />
            <footer className="weni-back-in-stock-panel__actions">
              <FSButton
                type="submit"
                isLoading={form.isSubmitting}
                disabled={form.isSubmitting}
              >
                {t('back_in_stock.notify_me')}
              </FSButton>
            </footer>
          </form>
        )}
      </div>
    </section>
  );
}

export default BackInStockPanel;
