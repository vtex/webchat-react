/**
 * Standalone entry point for script tag usage
 * This file provides WebChat.init() method for backward compatibility
 * with the old weni-webchannel usage pattern
 */

import React from 'react';
import ReactDOM from 'react-dom/client';

import Widget from './components/Widget/Widget';
import { service } from './contexts/ChatContext';
import { sendVtexUtm } from '@/utils/sendVtexUtm';
import {
  getConversationStartersLog,
  recordConversationStarterEvent,
  setConversationStartersLogConfig,
} from '@/utils/conversationStartersLog';
import './styles/index.scss';
import './i18n';
import i18n from './i18n';

let widgetInstance = null;
let shoppingAssistantDisabled = false;

async function serviceWhenReady() {
  if (typeof service.onReady === 'function') {
    return await service.onReady();
  } else {
    return service;
  }
}

/**
 * Extract theme properties from params
 * Separates visual customization from functional config
 * Handles both direct properties and customizeWidget (push-webchat legacy)
 */
function extractThemeFromParams(params) {
  // Get customizeWidget object (legacy format)
  const customize = params.customizeWidget || {};

  // Helper to get value from customizeWidget first, then params (for flexibility)
  const getValue = (key) => customize[key] ?? params[key];

  const themeProps = {
    // Colors - Header
    titleColor: getValue('titleColor'),
    subtitleColor: getValue('subtitleColor'),
    headerBackgroundColor: getValue('headerBackgroundColor'),

    // Colors - Chat
    chatBackgroundColor: getValue('chatBackgroundColor'),

    // Colors - Launcher
    launcherColor: getValue('launcherColor') || getValue('mainColor'),
    mainColor: getValue('mainColor') || getValue('launcherColor'),

    // Colors - Input
    inputBackgroundColor: getValue('inputBackgroundColor'),
    inputFontColor: getValue('inputFontColor'),
    inputPlaceholderColor: getValue('inputPlaceholderColor'),

    // Colors - Messages
    userMessageBubbleColor: getValue('userMessageBubbleColor'),
    userMessageTextColor: getValue('userMessageTextColor'),
    botMessageBubbleColor: getValue('botMessageBubbleColor'),
    botMessageTextColor: getValue('botMessageTextColor'),
    fullScreenBotMessageBubbleColor: getValue(
      'fullScreenBotMessageBubbleColor',
    ),

    // Colors - Quick Replies
    quickRepliesFontColor: getValue('quickRepliesFontColor'),
    quickRepliesBackgroundColor: getValue('quickRepliesBackgroundColor'),
    quickRepliesBorderColor: getValue('quickRepliesBorderColor'),
    quickRepliesBorderWidth: getValue('quickRepliesBorderWidth'),

    // Colors - Suggestions
    suggestionsBackgroundColor: getValue('suggestionsBackgroundColor'),
    suggestionsSeparatorColor: getValue('suggestionsSeparatorColor'),
    suggestionsFontColor: getValue('suggestionsFontColor'),
    suggestionsHoverFontColor: getValue('suggestionsHoverFontColor'),

    // Dimensions
    widgetHeight: getValue('widgetHeight'),
    widgetWidth: getValue('widgetWidth'),
    launcherHeight: getValue('launcherHeight'),
    launcherWidth: getValue('launcherWidth'),
  };

  // Remove undefined values
  return Object.fromEntries(
    Object.entries(themeProps).filter(([_, value]) => value !== undefined),
  );
}

/**
 * Map old params to new config format
 * Ensures backward compatibility with push-webchat
 */
function mapConfig(params) {
  const config = {
    // Required properties
    socketUrl: params.socketUrl,
    channelUuid: params.channelUuid,
    host: params.host,

    // Connection settings
    connectOn: params.connectOn || 'mount',
    storage: params.params?.storage || 'local',
    initPayload: params.initPayload,
    sessionId: params.sessionId,
    sessionToken: params.sessionToken,
    customData: params.customData,
    hideWhenNotConnected: params.hideWhenNotConnected,
    autoClearCache: params.autoClearCache,
    contactTimeout: params.contactTimeout,

    // UI settings
    title: params.title || 'Welcome',
    subtitle: params.subtitle,
    inputTextFieldHint: params.inputTextFieldHint || 'Type a message',
    position: params.position || 'bottom-right',
    embedded: params.embedded || false,
    showCloseButton: params.showCloseButton !== false,
    showFullScreenButton: params.showFullScreenButton || false,
    startFullScreen: params.startFullScreen || false,
    displayUnreadCount: params.displayUnreadCount || false,
    showMessageDate: params.showMessageDate || false,
    showHeaderAvatar: params.showHeaderAvatar !== false,
    connectingText: params.connectingText || 'Waiting for server...',
    renderPercentage: params.renderPercentage ?? 100,
    mode: params.mode || 'live',
    showMode: params.showMode || false,
    shoppingAssistantDisabled: params.shoppingAssistantDisabled || false,
    unavailableProductNotify: params.unavailableProductNotify || false,
    whatsappOffersNotify: params.whatsappOffersNotify || false,
    showCameraButton: params.showCameraButton !== false,
    showVoiceRecordingButton: params.showVoiceRecordingButton !== false,
    showFileUploaderButton: params.showFileUploaderButton !== false,
    showChatAvatar: params.showChatAvatar !== false,

    // Media settings
    docViewer: params.docViewer || false,
    params: params.params,

    // Images/Icons
    profileAvatar: params.profileAvatar,
    openLauncherImage: params.openLauncherImage,
    closeImage: params.closeImage,
    headerImage: params.headerImage,

    // Tooltips
    tooltipMessage: params.tooltipMessage,
    tooltipDelay: params.tooltipDelay ?? 500,
    disableTooltips: params.disableTooltips || false,

    // Experimental flags
    navigateIfSameDomain: params.navigateIfSameDomain,
    addToCart: params.addToCart,

    // Callbacks
    onSocketEvent: params.onSocketEvent,
    onWidgetEvent: params.onWidgetEvent,
    handleNewUserMessage: params.handleNewUserMessage,
    customMessageDelay: params.customMessageDelay,
    customComponent: params.customComponent,
    customAutoComplete: params.customAutoComplete,

    // Suggestions
    suggestionsConfig: params.suggestionsConfig,

    // Voice mode
    voiceMode: params.voiceMode,

    // Conversation starters
    conversationStarters: params.conversationStarters,

    // Legacy support
    selector: params.selector,
  };

  // Remove undefined values to keep config clean
  return Object.fromEntries(
    Object.entries(config).filter(([_, value]) => value !== undefined),
  );
}

/**
 * Initialize WebChat widget
 * @param {Object} params - Configuration parameters
 */
function init(params) {
  shoppingAssistantDisabled = params.shoppingAssistantDisabled || false;
  if (shoppingAssistantDisabled && !params.unavailableProductNotify) {
    console.warn(
      'WebChat: shoppingAssistantDisabled needs unavailableProductNotify',
    );
  }

  if (!params.selector) {
    console.error('WebChat: selector is required');
    return;
  }

  const container = document.querySelector(params.selector);
  if (!container) {
    console.error(
      `WebChat: element not found for selector "${params.selector}"`,
    );
    return;
  }

  // Map config (functional properties)
  const config = mapConfig(params);
  setConversationStartersLogConfig(config);

  // Extract theme (visual properties)
  const theme = extractThemeFromParams(params);

  // Widget props - config and theme separated
  const widgetProps = {
    config,
    theme: Object.keys(theme).length > 0 ? theme : null,
  };

  // Render widget
  try {
    widgetInstance = ReactDOM.createRoot(container);
    widgetInstance.render(
      <React.StrictMode>
        <Widget {...widgetProps} />
      </React.StrictMode>,
    );

    console.log('WebChat initialized successfully');
  } catch (error) {
    console.error('WebChat: Failed to initialize', error);
  }
}

/**
 * Destroy widget instance
 */
function destroy() {
  if (widgetInstance) {
    widgetInstance.unmount();
    widgetInstance = null;
  }
}

/**
 * Open chat window
 * @returns {Promise<void>}
 */
async function open() {
  const service = await serviceWhenReady();
  await service.setIsChatOpen(true);
}

/**
 * Close chat window
 * @returns {Promise<void>}
 */
async function close() {
  const service = await serviceWhenReady();
  await service.setIsChatOpen(false);
}

/**
 * Toggle chat window
 * @returns {Promise<void>}
 */
async function toggle() {
  const service = await serviceWhenReady();
  const isOpen = await service.getIsChatOpen();
  await service.setIsChatOpen(!isOpen);
}

/**
 * Send message programmatically
 * @param {string} message
 * @param {Object} options
 * @returns {Promise<void>}
 */
async function send(message, options = {}) {
  if (shoppingAssistantDisabled) {
    console.warn('WebChat.send: shopping assistant is disabled');
    return;
  }
  const service = await serviceWhenReady();
  await service.sendMessage(message, options);
}

/**
 * Add product(s) to cart
 * @param {Object} props - Product properties
 * @param {string} props.VTEXAccountName - VTEX account name
 * @param {string} props.orderFormId - Order form ID
 * @param {Array<{ id: string, seller: string, quantity?: number }>} [props.items] - Items to add
 * @param {string} [props.seller] - Seller ID (legacy single-item API)
 * @param {string} [props.id] - Product ID (legacy single-item API)
 * @param {number} [props.quantity] - Quantity (legacy single-item API)
 * @returns {Promise<void>}
 */
async function addProductToCart(props) {
  const service = await serviceWhenReady();
  await service.addProductToCart(props);
}

/**
 * Send UTM attribution to the VTEX orderForm
 * @param {string} utm_source
 * @param {{ silent?: boolean, once?: boolean }} [options]
 * @returns {Promise<void>}
 */
async function sendUtm(utm_source, options = {}) {
  const svc = await serviceWhenReady();
  return sendVtexUtm(svc, utm_source, options);
}

/**
 * Clear chat messages, product/catalog views, and widget cart while keeping session and connection
 * @returns {Promise<void>}
 */
async function clear() {
  const service = await serviceWhenReady();
  service.clearMessages();
  if (typeof service.clearPageHistory === 'function') {
    service.clearPageHistory();
  }
  if (typeof service.clearCart === 'function') {
    service.clearCart();
  }
}

/**
 * Clear page history (e.g. close product/catalog views and return to chat)
 * @returns {Promise<void>}
 */
async function clearPageHistory() {
  const service = await serviceWhenReady();
  if (typeof service.clearPageHistory === 'function') {
    service.clearPageHistory();
  }
}

/**
 * Clear shopping cart state
 * @returns {Promise<void>}
 */
async function clearCart() {
  const service = await serviceWhenReady();
  if (typeof service.clearCart === 'function') {
    service.clearCart();
  }
}

/**
 * Set session ID
 * If there's an active session, restarts it with the new ID
 * @param {string} sessionId
 * @returns {Promise<void>}
 */
async function setSessionId(sessionId) {
  const service = await serviceWhenReady();
  await service.setSessionId(sessionId);
}

/**
 * Set context
 */
async function setContext(context) {
  const service = await serviceWhenReady();
  service.setContext(context);
}

/**
 * Get context
 */
async function getContext() {
  const service = await serviceWhenReady();
  return service.getContext();
}

/**
 * Set custom field
 */
async function setCustomField(field, value) {
  const service = await serviceWhenReady();
  service.setCustomField(field, value);
}

/**
 * Check if chat is open
 * @returns {Promise<boolean>}
 */
async function isOpen() {
  const service = await serviceWhenReady();
  return service.getIsChatOpen();
}

/**
 * Check if chat is visible
 * TODO: Implement via service state
 */
function isVisible() {
  console.warn('WebChat.isVisible() - Not implemented yet');
  // TODO: Check widget state
  return false;
}

/**
 * Reload widget
 */
function reload() {
  console.warn('WebChat.reload() - Not implemented yet');
  // TODO: Implement reload logic
}

/**
 * Simulate message received
 * @param {Object} message
 * @returns {Promise<void>}
 */
async function simulateMessageReceived(message) {
  const service = await serviceWhenReady();
  service.simulateMessageReceived(message);
}

/**
 * Simulate message sent
 * @param {Object} message
 * @returns {Promise<void>}
 */
async function simulateMessageSent(message) {
  const service = await serviceWhenReady();
  service.simulateMessageSent(message);
}

/**
 * Simulate an unavailable product: shows the back-in-stock pill.
 * Simulated offers send no storefront measurement events.
 * @param {string} [productName]
 * @returns {Promise<void>}
 */
async function simulateUnavailableProduct(productName) {
  const svc = await serviceWhenReady();
  svc.emit('starters:simulate-unavailable', {
    productName: productName || 'Sample Product',
  });
}

/**
 * Open the legacy in-chat back-in-stock form for local UI debugging. The live
 * offer uses the pill and its panel instead. Sends no measurement events.
 * @param {{ productName?: string, skuId?: string, seller?: string }} [product]
 * @returns {Promise<void>}
 */
async function simulateBackInStockPage(product = {}) {
  const svc = await serviceWhenReady();
  const productName =
    typeof product?.productName === 'string' && product.productName.trim()
      ? product.productName.trim()
      : 'Sample Product';
  const skuId = typeof product?.skuId === 'string' ? product.skuId : '';
  const seller = typeof product?.seller === 'string' ? product.seller : '';

  svc.emit('starters:simulate-back-in-stock-page', {
    productName,
    skuId,
    seller,
  });
}

/**
 * Simulate WhatsApp offers opt-in balloon (generic or coupon copy)
 * @param {{ couponPercent?: number }} [options]
 * @returns {Promise<void>}
 */
async function simulateWhatsappOffersOptIn(options = {}) {
  const svc = await serviceWhenReady();
  const couponPercent = options?.couponPercent;
  const payload =
    typeof couponPercent === 'number' && Number.isFinite(couponPercent)
      ? { couponPercent }
      : {};
  svc.emit('starters:simulate-whatsapp-offers', payload);
}

/**
 * Simulate socket connection status for UI debug (connection banner).
 * @param {{ status?: string, nextAttemptAt?: number|null, reconnectAttempts?: number }} connection
 * @returns {Promise<void>}
 */
async function simulateConnectionStatus(connection = {}) {
  const service = await serviceWhenReady();
  const current =
    typeof service.getState === 'function' ? service.getState() : {};
  const nextState = {
    ...current,
    connection: {
      ...(current.connection || {}),
      ...connection,
    },
  };
  service.emit('state:changed', nextState);
}

function validateStartersInput(questions) {
  if (!Array.isArray(questions)) return false;
  if (questions.length < 1 || questions.length > 3) return false;
  return questions.every((q) => typeof q === 'string' && q.trim().length > 0);
}

async function setConversationStarters(questions) {
  if (shoppingAssistantDisabled) {
    console.warn(
      'WebChat.setConversationStarters: shopping assistant is disabled',
    );
    return;
  }
  if (!validateStartersInput(questions)) {
    recordConversationStarterEvent('manual_invalid', 'warn', {
      reason: 'invalid_input',
    });
    if (process.env.NODE_ENV === 'development') {
      console.warn(
        'WebChat.setConversationStarters: expected array of 1–3 non-empty strings',
      );
    }
    return;
  }

  if (!widgetInstance && typeof service.emit !== 'function') {
    return;
  }

  const svc = await serviceWhenReady();
  recordConversationStarterEvent('manual_set', 'info', {
    count: questions.length,
  });
  svc.emit('starters:set-manual', questions);
}

async function clearConversationStarters() {
  if (!widgetInstance && typeof service.emit !== 'function') {
    return;
  }

  const svc = await serviceWhenReady();
  recordConversationStarterEvent('manual_clear', 'info');
  svc.emit('starters:clear');
}

function isValidThinkingText(text) {
  return typeof text === 'string' && text.trim().length > 0;
}

async function setThinkingText(text) {
  if (!isValidThinkingText(text)) {
    if (process.env.NODE_ENV === 'development') {
      console.warn('WebChat.setThinkingText: expected a non-empty string');
    }
    return;
  }

  if (!widgetInstance && typeof service.emit !== 'function') {
    return;
  }

  const svc = await serviceWhenReady();
  svc.setThinkingText(text);
}

function changeLanguage(language) {
  i18n.changeLanguage(language);
}

// Export WebChat API
const WebChat = {
  init,
  destroy,
  open,
  close,
  toggle,
  send,
  addProductToCart,
  sendUtm,
  clear,
  clearPageHistory,
  clearCart,
  setSessionId,
  setContext,
  getContext,
  setCustomField,
  setConversationStarters,
  clearConversationStarters,
  getConversationStartersLog,
  setThinkingText,
  isOpen,
  isVisible,
  reload,
  simulateMessageReceived,
  simulateMessageSent,
  simulateUnavailableProduct,
  simulateBackInStockPage,
  simulateWhatsappOffersOptIn,
  simulateConnectionStatus,
  changeLanguage,
};

WebChat.default = WebChat;

// Expose to window for script tag usage
if (typeof window !== 'undefined') {
  window.WebChat = { default: WebChat };
}

export default WebChat;
