import PropTypes from 'prop-types';

import Chat from '@/components/Chat/Chat';
import Launcher from '@/components/Launcher/Launcher';
import { ConversationStartersCompact } from '@/components/ConversationStarters/ConversationStarters';
import { OptInBalloon } from '@/components/OptInBalloon/OptInBalloon';
import { ChatProvider, useChatContext } from '@/contexts/ChatContext.jsx';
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
    clearTooltipMessage,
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
    isBackInStockNotify,
  } = useConversationStarters();

  const isChatFullscreenAndOpen = isChatFullscreen && isChatOpen;
  const isChatOpenOnNotifyPage =
    isChatOpen && currentPage?.view === 'back-in-stock-notify';
  const shouldRenderWidgetContent =
    !isBackInStockOnlyMode || isBackInStockNotify || isChatOpenOnNotifyPage;
  const isHiddenByRenderSample =
    shouldRender === false && !isBackInStockOnlyMode;
  const shouldShowOptInBalloon =
    isOptInBalloonVisible && !isChatOpen && !isBackInStockOnlyMode;
  const isCompactStartersVisible =
    !shouldShowOptInBalloon &&
    questions.length > 0 &&
    isCompactVisible &&
    !isChatOpen;
  const shouldShowCompactStarters = isCompactStartersVisible || isHiding;
  const hideNotification =
    (hasShownCompactStarters || isLoading) && isWelcomeTooltip;

  useEffect(() => {
    if (isChatOpen) {
      clearTooltipMessage();
    }
  }, [isChatOpen]);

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
          <Launcher hideNotification={hideNotification} />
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
        <ConversationStartersProvider>
          <WidgetContent />
        </ConversationStartersProvider>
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
