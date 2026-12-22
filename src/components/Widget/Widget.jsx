import PropTypes from 'prop-types';

import Chat from '@/components/Chat/Chat';
import Launcher from '@/components/Launcher/Launcher';
import { ConversationStartersCompact } from '@/components/ConversationStarters/ConversationStarters';
import { OptInBalloon } from '@/components/OptInBalloon/OptInBalloon';
import { ChatProvider, useChatContext } from '@/contexts/ChatContext.jsx';
import { BackInStockPanel } from '@/components/BackInStock/BackInStockPanel';
import { BackInStockPill } from '@/components/BackInStock/BackInStockPill';
import { BackInStockMeasurementProvider } from '@/contexts/BackInStockMeasurementContext';
import {
  BackInStockOfferProvider,
  useBackInStockOffer,
} from '@/contexts/BackInStockOfferContext';
import {
  ConversationStartersProvider,
  useConversationStarters,
} from '@/contexts/ConversationStartersContext';
import { ThemeProvider } from '@/theme/ThemeProvider';
import './Widget.scss';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

const VTEX_HEADER_STYLE_ID = 'vtex-cx-webchat-vtex-header-style';

const VTEX_HEADER_SELECTORS = [
  '.vtex-store-header-2-x-headerStickyRow--main-header',
  '[class*="vtex-sticky-layout-0-x-container--sticky-header"]',
  '.vtex-sticky-layout-0-x-container--header-mobile',
  '.vtex-sticky-layout-0-x-container--SiteHeader',
  '.vtex-sticky-layout-0-x-wrapper--SiteHeader',
  '.vtex-sticky-layout-0-x-container--desktop__sticky--header',
  '.vtex-sticky-layout-0-x-container--header__principal',
  '.vtex-sticky-layout-0-x-container--mobile__header--sticky',
  '.vtex-sticky-layout-0-x-container--desktop__header--sticky',
  '.vtex-sticky-layout-0-x-container',
];

/**
 * Widget - Main container component
 * TODO: Add fullscreen support
 * TODO: Add mobile responsiveness
 * TODO: Handle widget visibility and animations
 */

function WidgetContent() {
  const { t } = useTranslation();
  const {
    isChatFullscreen,
    isChatOpen,
    setIsChatOpen,
    clearTooltipMessage,
    clearPageHistory,
    sendMessage,
    config,
    shouldRender,
    isWelcomeTooltip,
    isBackInStockOnlyMode,
    currentPage,
  } = useChatContext();

  const {
    questions,
    isCompactVisible,
    isHiding,
    isLoading,
    hasShownCompactStarters,
    handleCompactStarterClick,
    clearStarters,
    isOptInBalloonVisible,
    couponPercent,
    handleWhatsappOffersClick,
    dismissWhatsappOffersBalloon,
  } = useConversationStarters();

  const {
    state: backInStockState,
    isOfferActive,
    shouldShowPill,
    shouldHideLauncher,
    openPanel,
    closePanel,
  } = useBackInStockOffer();

  const isChatFullscreenAndOpen = isChatFullscreen && isChatOpen;
  const isChatOpenOnNotifyPage =
    isChatOpen && currentPage?.view === 'back-in-stock-notify';
  const isBackInStockPanelOpen = backInStockState.isPanelOpen;
  const shouldRenderWidgetContent =
    !isBackInStockOnlyMode ||
    isOfferActive ||
    isBackInStockPanelOpen ||
    isChatOpenOnNotifyPage;
  const isHiddenByRenderSample =
    shouldRender === false && !isBackInStockOnlyMode;
  const shouldShowOptInBalloon =
    isOptInBalloonVisible &&
    !isChatOpen &&
    !isBackInStockOnlyMode &&
    !shouldHideLauncher;
  const isCompactStartersVisible =
    !shouldShowOptInBalloon &&
    !shouldHideLauncher &&
    questions.length > 0 &&
    isCompactVisible &&
    !isChatOpen;
  const shouldShowCompactStarters = isCompactStartersVisible || isHiding;
  const shouldShowBackInStockPill = shouldShowPill && !config.embedded;
  const hideNotification =
    (hasShownCompactStarters || isLoading) && isWelcomeTooltip;

  useEffect(() => {
    if (isChatOpen) {
      clearTooltipMessage();
    }
  }, [isChatOpen]);

  function handleSimilarProducts() {
    closePanel('similar_products');
    clearPageHistory();
    setIsChatOpen(true);
    sendMessage(t('back_in_stock.show_similar_products'));
  }

  if (isHiddenByRenderSample || !shouldRenderWidgetContent) {
    return null;
  }

  return (
    <aside
      className={`
        weni-widget
        weni-widget--${config.position}
        ${isChatFullscreenAndOpen ? 'weni-widget--fullscreen' : ''}
        ${config.embedded ? 'weni-widget--disabled-animation' : ''}
        ${isChatOpen ? 'weni-widget--open' : 'weni-widget--closed'}
      `}
    >
      <Chat />
      {!isChatFullscreenAndOpen && !isChatOpen && (
        <>
          {shouldShowOptInBalloon && (
            <OptInBalloon
              title={
                couponPercent != null
                  ? t('whatsapp_offers_opt_in.coupon_form_title', {
                      percent: couponPercent,
                    })
                  : t('whatsapp_offers_opt_in.form_title')
              }
              body={
                couponPercent != null
                  ? t('whatsapp_offers_opt_in.coupon_form_description')
                  : t('whatsapp_offers_opt_in.form_description')
              }
              onOpen={handleWhatsappOffersClick}
              onClose={dismissWhatsappOffersBalloon}
            />
          )}
          {shouldShowCompactStarters && (
            <ConversationStartersCompact
              questions={questions}
              onStarterClick={handleCompactStarterClick}
              onClose={clearStarters}
              isVisible={isCompactStartersVisible}
              isHiding={isHiding}
              position={config.position}
            />
          )}
          {isBackInStockPanelOpen && (
            <BackInStockPanel onSimilarProducts={handleSimilarProducts} />
          )}
          {shouldShowBackInStockPill && <BackInStockPill onOpen={openPanel} />}
          {!shouldHideLauncher && (
            <Launcher hideNotification={hideNotification} />
          )}
        </>
      )}
    </aside>
  );
}

export function Widget({ config, theme = null }) {
  useEffect(() => {
    // temporary fix only for bravtexgrocerystore account
    if (typeof document === 'undefined') {
      return undefined;
    }

    if (document.getElementById(VTEX_HEADER_STYLE_ID)) {
      return undefined;
    }

    const style = document.createElement('style');
    style.id = VTEX_HEADER_STYLE_ID;
    style.textContent = VTEX_HEADER_SELECTORS.join(', ') + ' { z-index: 997; }';
    document.head.appendChild(style);

    return () => {
      document.getElementById(VTEX_HEADER_STYLE_ID)?.remove();
    };
  }, []);

  return (
    <ThemeProvider theme={theme}>
      <ChatProvider config={config}>
        <BackInStockMeasurementProvider>
          <BackInStockOfferProvider>
            <ConversationStartersProvider>
              <WidgetContent />
            </ConversationStartersProvider>
          </BackInStockOfferProvider>
        </BackInStockMeasurementProvider>
      </ChatProvider>
    </ThemeProvider>
  );
}

Widget.propTypes = {
  config: PropTypes.shape({
    socketUrl: PropTypes.string,
    channelUuid: PropTypes.string,
    host: PropTypes.string.isRequired,
    shoppingAssistantDisabled: PropTypes.bool,
    // TODO: Add all config properties
  }).isRequired,
  theme: PropTypes.object,
};

export default Widget;
