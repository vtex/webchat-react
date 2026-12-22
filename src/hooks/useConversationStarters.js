import { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useChatContext } from '@/contexts/ChatContext';
import {
  isVtexPdpPage,
  extractSlugFromUrl,
  extractProductPathFromUrl,
  getVtexAccount,
  resolveProductData,
  normalizeForContext,
  buildProductContextString,
  getSelectedSkuId,
  getSkuIdFromRawProduct,
} from '@/utils/vtex';
import { createNavigationMonitor } from '@/utils/navigationMonitor';
import { sendVtexUtm, UTM_SOURCES } from '@/utils/sendVtexUtm';
import {
  recordConversationStarterEvent,
  setConversationStartersLogConfig,
} from '@/utils/conversationStartersLog';
import { useBackInStockMeasurement } from '@/hooks/useBackInStockMeasurement';
import { useBackInStockOffer } from '@/contexts/BackInStockOfferContext';
import { buildVisitIdentity } from '@/utils/backInStockMeasurement';
import { buildBackInStockPreview } from '@/utils/backInStockPreview';

const MOBILE_BREAKPOINT = '(max-width: 768px)';
const MOBILE_AUTO_HIDE_MS = 5000;
const NAVIGATION_DEBOUNCE_MS = 300;
const NAVIGATION_URL_SETTLE_MS = 200;

function parseCouponPercent(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value;
  }
  return null;
}

// FastStore next-data only carries the offer of the current variant, so another
// SKU cannot be judged from the cached product (FR-009).
function hasVerifiableAvailability(normalized, skuId) {
  const items = Array.isArray(normalized?.items) ? normalized.items : [];
  return items.some(
    (item) =>
      String(item?.itemId) === String(skuId) &&
      Array.isArray(item?.sellers) &&
      item.sellers.length > 0,
  );
}

export function useConversationStartersCore() {
  const { t } = useTranslation();
  const {
    service,
    isChatOpen,
    isConnected,
    sendMessage,
    config,
    setIsChatOpen,
    setCurrentPage,
    isInsideVTEXStore,
    currentPage,
    clearPageHistory,
    isBackInStockOnlyMode,
  } = useChatContext();
  const measurement = useBackInStockMeasurement();
  const measurementRef = useRef(measurement);
  measurementRef.current = measurement;
  const offerApi = useBackInStockOffer();
  const offerApiRef = useRef(offerApi);
  offerApiRef.current = offerApi;

  const [questions, setQuestions] = useState([]);
  const [source, setSource] = useState(null);
  const [fingerprint, setFingerprint] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isCompactVisible, setIsCompactVisible] = useState(false);
  const [isHiding, setIsHiding] = useState(false);
  const [isInChatStartersDismissed, setIsInChatStartersDismissed] =
    useState(false);
  const [hasShownCompactStarters, setHasShownCompactStarters] = useState(false);
  const [isWhatsappOffersOptIn, setIsWhatsappOffersOptIn] = useState(false);
  const [isOptInBalloonVisible, setIsOptInBalloonVisible] = useState(false);
  const [couponPercent, setCouponPercent] = useState(null);

  const pendingStarterRef = useRef(null);
  const pendingWhatsappOffersRef = useRef(false);
  const notifySkuIdRef = useRef('');
  const notifySellerRef = useRef('');
  const productNameRef = useRef('');
  const lastProductRef = useRef(null);
  const lastEvaluatedSkuRef = useRef(null);
  const currentFingerprintRef = useRef(null);
  const sourceRef = useRef(source);
  const couponPercentRef = useRef(couponPercent);
  const mobileTimerRef = useRef(null);
  const deferredProductDataRef = useRef(null);
  const navigationDebounceRef = useRef(null);
  const navigationRetryRef = useRef(null);
  const lastHandledPathnameRef = useRef(null);
  const fetchGenerationRef = useRef(0);
  const isConnectedRef = useRef(isConnected);
  const prevIsChatOpenRef = useRef(isChatOpen);
  const wasInsideVTEXStoreRef = useRef(isInsideVTEXStore);
  const isPdpEnabledRef = useRef(config?.conversationStarters?.pdp === true);
  const isUnavailableNotifyEnabledRef = useRef(
    config?.unavailableProductNotify === true,
  );
  const isWhatsappOffersNotifyEnabledRef = useRef(
    config?.whatsappOffersNotify === true,
  );
  const isBackInStockOnlyModeRef = useRef(false);
  const isChatOpenRef = useRef(isChatOpen);
  const setIsChatOpenRef = useRef(setIsChatOpen);
  const clearPageHistoryRef = useRef(clearPageHistory);

  sourceRef.current = source;
  couponPercentRef.current = couponPercent;
  isConnectedRef.current = isConnected;
  isPdpEnabledRef.current = config?.conversationStarters?.pdp === true;
  isUnavailableNotifyEnabledRef.current =
    config?.unavailableProductNotify === true;
  isWhatsappOffersNotifyEnabledRef.current =
    config?.whatsappOffersNotify === true;
  isBackInStockOnlyModeRef.current =
    isBackInStockOnlyMode ||
    (config?.unavailableProductNotify === true &&
      !config?.embedded &&
      service?.isRenderEnabled?.() === false);
  isChatOpenRef.current = isChatOpen;
  setIsChatOpenRef.current = setIsChatOpen;
  clearPageHistoryRef.current = clearPageHistory;
  setConversationStartersLogConfig(config || {});

  const clearMobileTimer = useCallback(() => {
    if (mobileTimerRef.current) {
      clearTimeout(mobileTimerRef.current);
      mobileTimerRef.current = null;
    }
  }, []);

  const startMobileAutoHide = useCallback(() => {
    clearMobileTimer();
    const isMobile = window.matchMedia(MOBILE_BREAKPOINT).matches;
    if (!isMobile) return;

    mobileTimerRef.current = setTimeout(() => {
      setIsHiding(true);
      setTimeout(() => {
        setIsCompactVisible(false);
        setIsHiding(false);
      }, 250);
    }, MOBILE_AUTO_HIDE_MS);
  }, [clearMobileTimer]);

  const resetStartersState = useCallback(() => {
    setQuestions([]);
    setSource(null);
    setFingerprint(null);
    setIsLoading(false);
    setIsCompactVisible(false);
    setIsHiding(false);
    setIsInChatStartersDismissed(false);
    setIsWhatsappOffersOptIn(false);
    setIsOptInBalloonVisible(false);
    setCouponPercent(null);
    clearMobileTimer();
    currentFingerprintRef.current = null;
    deferredProductDataRef.current = null;
    pendingWhatsappOffersRef.current = false;
    notifySkuIdRef.current = '';
    notifySellerRef.current = '';
  }, [clearMobileTimer]);

  const closeBackInStockOnlyChat = useCallback(() => {
    if (!isBackInStockOnlyModeRef.current || !isChatOpenRef.current) return;
    setIsChatOpenRef.current(false);
    clearPageHistoryRef.current?.();
  }, []);

  const leaveProduct = useCallback(
    (reason) => {
      measurementRef.current.endVisit(reason);
      lastProductRef.current = null;
      lastEvaluatedSkuRef.current = null;
      offerApiRef.current.resetForNavigation();
      closeBackInStockOnlyChat();
    },
    [closeBackInStockOnlyChat],
  );

  // Returns whether the selected SKU is unavailable, so starters are skipped.
  const evaluateBackInStockOffer = useCallback(
    (product, selectedSkuId) => {
      if (!service?.evaluateBackInStockOffer) return false;
      lastEvaluatedSkuRef.current = selectedSkuId || null;

      try {
        const offer = service.evaluateBackInStockOffer({
          product: product.normalized,
          selectedSkuId,
        });
        if (!offer?.isUnavailable) {
          offerApiRef.current.withdrawOffer('available');
          return false;
        }

        const skuId = offer.skuId || selectedSkuId || '';
        recordConversationStarterEvent('divert_back_in_stock', 'info', {
          skuId: selectedSkuId || '',
          productName: product.productName,
        });
        offerApiRef.current.presentOffer({
          skuId,
          seller: offer.seller || '',
          productName: product.productName,
          preview: buildBackInStockPreview({
            rawProduct: product.rawProduct,
            source: product.source,
            skuId,
            productName: product.productName,
          }),
          source: 'pdp',
        });
        return true;
      } catch {
        recordConversationStarterEvent('back_in_stock_evaluate_error', 'warn', {
          skuId: selectedSkuId || '',
        });
        offerApiRef.current.withdrawOffer('unverifiable');
        return false;
      }
    },
    [service],
  );

  const openBackInStockPage = useCallback(
    (name) => {
      if (!setCurrentPage) return;
      setCurrentPage({
        view: 'back-in-stock-notify',
        title: t('back_in_stock.form_title'),
        props: {
          productName: name || productNameRef.current || '',
          skuId: notifySkuIdRef.current || getSelectedSkuId() || '',
          seller: notifySellerRef.current || '',
        },
      });
    },
    [setCurrentPage, t],
  );

  const getWhatsappOffersFormTitle = useCallback(
    (percent) => {
      if (percent != null) {
        return t('whatsapp_offers_opt_in.coupon_form_title', { percent });
      }
      return t('whatsapp_offers_opt_in.form_title');
    },
    [t],
  );

  const showWhatsappOffersOptIn = useCallback((percent) => {
    setQuestions([]);
    setIsCompactVisible(false);
    setIsHiding(false);
    setCouponPercent(percent);
    setIsWhatsappOffersOptIn(true);
    setIsOptInBalloonVisible(true);
    setIsInChatStartersDismissed(false);
    setIsLoading(false);
  }, []);

  const openWhatsappOffersPage = useCallback(
    (percent) => {
      if (!setCurrentPage) return;
      const resolvedPercent =
        percent != null ? percent : couponPercentRef.current;
      setCurrentPage({
        view: 'whatsapp-offers-opt-in',
        title: getWhatsappOffersFormTitle(resolvedPercent),
        props: { couponPercent: resolvedPercent },
      });
    },
    [getWhatsappOffersFormTitle, setCurrentPage],
  );

  const requestStarters = useCallback(
    (productData) => {
      if (!service) {
        recordConversationStarterEvent('ws_request', 'warn', {
          reason: 'no_service',
        });
        return;
      }

      try {
        if (isConnectedRef.current) {
          recordConversationStarterEvent('ws_request', 'info', {
            account: productData?.account,
            linkText: productData?.linkText,
            productPath: productData?.productPath,
            productName: productData?.productName,
          });
          service.getStarters(productData);
        } else {
          recordConversationStarterEvent('ws_deferred', 'info', {
            account: productData?.account,
            linkText: productData?.linkText,
            productPath: productData?.productPath,
            connectOn: config?.connectOn,
          });
          deferredProductDataRef.current = productData;
          if (config?.connectOn === 'demand') {
            service.connect();
          }
        }
      } catch (error) {
        recordConversationStarterEvent('ws_request_error', 'error', {
          message: error?.message || 'getStarters_failed',
        });
        setIsLoading(false);
      }
    },
    [service, config?.connectOn],
  );

  const detectAndFetchPdp = useCallback(async () => {
    // Product detection also feeds the back-in-stock offer, so it runs when
    // starters are off. Starters themselves still require conversationStarters.pdp.
    const shouldResolveProduct =
      isPdpEnabledRef.current || isUnavailableNotifyEnabledRef.current;
    if (!shouldResolveProduct) {
      recordConversationStarterEvent('skip', 'info', {
        reason: 'pdp_disabled',
      });
      return;
    }
    if (!isVtexPdpPage()) {
      recordConversationStarterEvent('skip', 'info', {
        reason: 'not_pdp',
        pathname: window.location.pathname,
      });
      leaveProduct('not_pdp');
      return;
    }

    const slug = extractSlugFromUrl();
    if (!slug) {
      recordConversationStarterEvent('skip', 'info', { reason: 'no_slug' });
      leaveProduct('not_pdp');
      return;
    }

    const account = getVtexAccount();
    if (!account) {
      recordConversationStarterEvent('skip', 'info', { reason: 'no_account' });
      leaveProduct('not_pdp');
      return;
    }

    const productPath = extractProductPathFromUrl();
    const newFingerprint = `${account}:${productPath || slug}`;
    const generation = ++fetchGenerationRef.current;

    recordConversationStarterEvent('attempt', 'info', {
      fingerprint: newFingerprint,
      slug,
      account,
      productPath,
      generation,
    });

    currentFingerprintRef.current = newFingerprint;
    setFingerprint(newFingerprint);
    setIsLoading(true);
    setSource('pdp');

    const result = await resolveProductData(slug, account);
    if (generation !== fetchGenerationRef.current) {
      recordConversationStarterEvent('ws_discarded', 'warn', {
        reason: 'stale_generation',
        generation,
        currentGeneration: fetchGenerationRef.current,
      });
      return;
    }

    if (!result) {
      recordConversationStarterEvent('product_resolve_failed', 'warn', {
        slug,
        account,
      });
      leaveProduct('navigation');
      setIsLoading(false);
      return;
    }

    recordConversationStarterEvent('product_resolved', 'info', {
      source: result.source,
      account: result.productData?.account,
      linkText: result.productData?.linkText,
      productPath: result.productData?.productPath,
      productName: result.productData?.productName,
    });

    if (currentFingerprintRef.current !== newFingerprint) {
      recordConversationStarterEvent('ws_discarded', 'warn', {
        reason: 'fingerprint_changed',
        fingerprint: newFingerprint,
      });
      return;
    }

    const selectedSkuId =
      getSelectedSkuId() ||
      getSkuIdFromRawProduct(result.rawProduct, result.source);
    const normalized = normalizeForContext(result.rawProduct, result.source);
    const resolvedProductName =
      normalized?.productName || result.productData?.productName || '';
    if (isUnavailableNotifyEnabledRef.current) {
      const identity = buildVisitIdentity(
        account,
        normalized?.productId,
        window.location.pathname,
      );
      // A FastStore variant slug of the same product keeps the offer, the
      // panel and the visit; only another product starts over (FR-013, FR-032).
      const previousProduct = lastProductRef.current;
      const isSameProduct = previousProduct?.identity === identity;
      if (previousProduct && !isSameProduct) {
        offerApiRef.current.resetForNavigation();
        closeBackInStockOnlyChat();
      } else if (
        isSameProduct &&
        lastEvaluatedSkuRef.current !== selectedSkuId
      ) {
        recordConversationStarterEvent(
          'back_in_stock_variation_changed',
          'info',
          {
            fromSkuId: lastEvaluatedSkuRef.current || '',
            toSkuId: selectedSkuId || '',
            panelOpen: offerApiRef.current.state.isPanelOpen,
          },
        );
      }
      lastProductRef.current = {
        identity,
        slug,
        account,
        rawProduct: result.rawProduct,
        source: result.source,
        normalized,
        productName: resolvedProductName,
      };
      measurementRef.current.startVisit(identity);
    }
    const contextString = buildProductContextString(normalized, selectedSkuId);
    if (contextString && service) {
      recordConversationStarterEvent('context_set', 'info', {
        length: contextString.length,
        skuId: selectedSkuId || '',
      });
      service.setContext(contextString);
    }

    const isUnavailable =
      isUnavailableNotifyEnabledRef.current &&
      evaluateBackInStockOffer(lastProductRef.current, selectedSkuId);
    if (isUnavailable) {
      setIsLoading(false);
      return;
    }

    if (!isPdpEnabledRef.current) {
      recordConversationStarterEvent('skip', 'info', {
        reason: 'starters_disabled',
        fingerprint: currentFingerprintRef.current,
      });
      setIsLoading(false);
      return;
    }

    if (isBackInStockOnlyModeRef.current) {
      setIsLoading(false);
      return;
    }

    requestStarters(result.productData);
  }, [
    requestStarters,
    service,
    leaveProduct,
    closeBackInStockOnlyChat,
    evaluateBackInStockOffer,
  ]);

  // VTEX IO switches variations through `?skuId=` with replaceState, which
  // keeps the pathname, so the cached product is evaluated again (FR-009).
  const reevaluateSelectedSku = useCallback(async () => {
    const product = lastProductRef.current;
    if (!product || !isUnavailableNotifyEnabledRef.current) return;

    const selectedSkuId = getSelectedSkuId();
    if (!selectedSkuId || selectedSkuId === lastEvaluatedSkuRef.current) return;

    recordConversationStarterEvent('back_in_stock_variation_changed', 'info', {
      fromSkuId: lastEvaluatedSkuRef.current || '',
      toSkuId: selectedSkuId,
      panelOpen: offerApiRef.current.state.isPanelOpen,
    });
    lastEvaluatedSkuRef.current = selectedSkuId;

    if (hasVerifiableAvailability(product.normalized, selectedSkuId)) {
      evaluateBackInStockOffer(product, selectedSkuId);
      return;
    }

    const generation = fetchGenerationRef.current;
    const result = await resolveProductData(product.slug, product.account);
    const isStale =
      generation !== fetchGenerationRef.current ||
      lastProductRef.current?.identity !== product.identity;
    if (isStale) return;

    const refreshedProduct = result
      ? {
          ...product,
          rawProduct: result.rawProduct,
          source: result.source,
          normalized: normalizeForContext(result.rawProduct, result.source),
        }
      : product;
    lastProductRef.current = refreshedProduct;

    if (
      !hasVerifiableAvailability(refreshedProduct.normalized, selectedSkuId)
    ) {
      offerApiRef.current.withdrawOffer('unverifiable');
      return;
    }
    evaluateBackInStockOffer(refreshedProduct, selectedSkuId);
  }, [evaluateBackInStockOffer]);

  const applyNavigationChange = useCallback(() => {
    const pathname = window.location.pathname;
    if (pathname === lastHandledPathnameRef.current) {
      void reevaluateSelectedSku();
      return false;
    }

    lastHandledPathnameRef.current = pathname;
    fetchGenerationRef.current += 1;
    setHasShownCompactStarters(false);

    recordConversationStarterEvent('nav_clear', 'info', { pathname });

    if (!service) return true;

    service.clearStarters();
    service.setContext('');
    resetStartersState();

    if (isPdpEnabledRef.current || isUnavailableNotifyEnabledRef.current) {
      detectAndFetchPdp();
    }

    return true;
  }, [detectAndFetchPdp, reevaluateSelectedSku, resetStartersState, service]);

  const scheduleNavigationHandling = useCallback(() => {
    clearTimeout(navigationDebounceRef.current);
    clearTimeout(navigationRetryRef.current);

    navigationDebounceRef.current = setTimeout(() => {
      applyNavigationChange();

      navigationRetryRef.current = setTimeout(() => {
        applyNavigationChange();
      }, NAVIGATION_URL_SETTLE_MS);
    }, NAVIGATION_DEBOUNCE_MS);
  }, [applyNavigationChange]);

  const removeQuestionFromList = useCallback((question) => {
    setQuestions((prev) => {
      const idx = prev.findIndex((q) => q === question);
      if (idx === -1) return prev;
      return prev.filter((_, i) => i !== idx);
    });
  }, []);

  const handleWhatsappOffersClick = useCallback(() => {
    setIsOptInBalloonVisible(false);

    if (isChatOpen) {
      openWhatsappOffersPage(couponPercentRef.current);
      setIsWhatsappOffersOptIn(false);
    } else {
      pendingWhatsappOffersRef.current = true;
      setIsChatOpen(true);
    }
  }, [isChatOpen, openWhatsappOffersPage, setIsChatOpen]);

  const dismissWhatsappOffersBalloon = useCallback(() => {
    setIsOptInBalloonVisible(false);
    setIsWhatsappOffersOptIn(false);
    setCouponPercent(null);
    pendingWhatsappOffersRef.current = false;
  }, []);

  const handleFullStarterClick = useCallback(
    (question) => {
      clearMobileTimer();
      removeQuestionFromList(question);
      setIsInChatStartersDismissed(true);
      recordConversationStarterEvent('click', 'info', {
        from: 'full',
        questionLength: question?.length,
      });
      void sendVtexUtm(service, UTM_SOURCES.CONV_STARTER, { silent: true });
      if (isChatOpen) {
        sendMessage(question, {
          skipUtm: true,
          fromConversationStarter: true,
        });
      } else {
        pendingStarterRef.current = question;
        setIsChatOpen(true);
      }
    },
    [
      isChatOpen,
      sendMessage,
      service,
      setIsChatOpen,
      clearMobileTimer,
      removeQuestionFromList,
    ],
  );

  const handleCompactStarterClick = useCallback(
    (question) => {
      clearMobileTimer();
      if (isChatOpen) {
        handleFullStarterClick(question);
        return;
      }
      removeQuestionFromList(question);
      setIsInChatStartersDismissed(true);
      recordConversationStarterEvent('click', 'info', {
        from: 'compact',
        questionLength: question?.length,
      });
      pendingStarterRef.current = question;
      setIsChatOpen(true);
    },
    [
      isChatOpen,
      handleFullStarterClick,
      setIsChatOpen,
      clearMobileTimer,
      removeQuestionFromList,
    ],
  );

  const clearStarters = useCallback(() => {
    resetStartersState();
    if (service) {
      service.clearStarters();
      service.setContext('');
    }
  }, [resetStartersState, service]);

  useEffect(() => {
    if (!isChatOpen) return;

    // Without the assistant the chat only hosts the legacy form opened by
    // WebChat.simulateBackInStockPage; the live offer uses the panel instead.
    if (
      isBackInStockOnlyModeRef.current &&
      currentPage?.view !== 'back-in-stock-notify'
    ) {
      setIsChatOpen(false);
      return;
    }

    if (pendingWhatsappOffersRef.current) {
      pendingWhatsappOffersRef.current = false;
      openWhatsappOffersPage(couponPercentRef.current);
      setIsWhatsappOffersOptIn(false);
      return;
    }

    if (!pendingStarterRef.current) return;

    if (isConnected) {
      void sendVtexUtm(service, UTM_SOURCES.CONV_STARTER, { silent: true });
      sendMessage(pendingStarterRef.current, {
        skipUtm: true,
        fromConversationStarter: true,
      });
      pendingStarterRef.current = null;
    }
  }, [
    isChatOpen,
    isConnected,
    sendMessage,
    service,
    openWhatsappOffersPage,
    currentPage,
    setIsChatOpen,
  ]);

  useEffect(() => {
    const wasOpen = prevIsChatOpenRef.current;
    prevIsChatOpenRef.current = isChatOpen;

    if (wasOpen && !isChatOpen && questions.length > 0) {
      setIsCompactVisible(true);
      setIsHiding(false);
      startMobileAutoHide();
    }

    if (wasOpen && !isChatOpen && isWhatsappOffersOptIn) {
      setIsOptInBalloonVisible(true);
    }
  }, [
    isChatOpen,
    questions.length,
    startMobileAutoHide,
    isWhatsappOffersOptIn,
  ]);

  useEffect(() => {
    if (!service) return;

    const handleStartersReceived = (data) => {
      const hasValidFingerprint = currentFingerprintRef.current;
      const isPdpSource = sourceRef.current === 'pdp';
      const shouldAccept = !isPdpSource || hasValidFingerprint;

      if (shouldAccept) {
        setIsWhatsappOffersOptIn(false);
        setIsOptInBalloonVisible(false);
        setCouponPercent(null);
        const nextQuestions = data.questions?.slice(0, 3) || [];
        recordConversationStarterEvent('ws_success', 'info', {
          questionCount: nextQuestions.length,
          status: data.status,
          fingerprint: currentFingerprintRef.current,
        });
        setQuestions(nextQuestions);
        setIsCompactVisible(true);
        setIsInChatStartersDismissed(false);
        setIsLoading(false);
        if (nextQuestions.length > 0) {
          setHasShownCompactStarters(true);
        }
        startMobileAutoHide();
      } else {
        recordConversationStarterEvent('ws_discarded', 'warn', {
          reason: 'invalid_fingerprint',
          questionCount: data.questions?.length,
        });
      }
    };

    const handleStartersError = (data) => {
      const code = data?.data?.code || data?.code;
      recordConversationStarterEvent('ws_error', 'error', {
        error: data?.error,
        code,
        account: data?.data?.account,
        linkText: data?.data?.linkText,
        productPath: data?.data?.productPath,
        durationMs: data?.data?.duration_ms,
      });
      if (code === 'STARTERS_IN_FLIGHT') return;
      setIsLoading(false);
    };

    const handleStartersDiscarded = (payload) => {
      recordConversationStarterEvent('ws_discarded', 'warn', {
        reason: payload?.reason || 'stale_fingerprint',
        questionCount: payload?.data?.questions?.length,
      });
    };

    const handleConnected = () => {
      if (isBackInStockOnlyModeRef.current) return;
      if (deferredProductDataRef.current) {
        const productData = deferredProductDataRef.current;
        deferredProductDataRef.current = null;
        recordConversationStarterEvent('ws_request_flushed', 'info', {
          account: productData?.account,
          linkText: productData?.linkText,
          productPath: productData?.productPath,
        });
        try {
          service.getStarters(productData);
        } catch (error) {
          recordConversationStarterEvent('ws_request_error', 'error', {
            message: error?.message || 'getStarters_failed',
          });
          setIsLoading(false);
        }
      }
    };

    const handleManualStarters = (manualQuestions) => {
      notifySkuIdRef.current = '';
      notifySellerRef.current = '';
      setIsWhatsappOffersOptIn(false);
      setIsOptInBalloonVisible(false);
      setCouponPercent(null);
      const nextQuestions = manualQuestions.slice(0, 3);
      setQuestions(nextQuestions);
      setSource('manual');
      setFingerprint(null);
      setIsCompactVisible(true);
      setIsInChatStartersDismissed(false);
      setIsLoading(false);
      currentFingerprintRef.current = null;
      if (nextQuestions.length > 0) {
        setHasShownCompactStarters(true);
      }
      startMobileAutoHide();
    };

    const handleSimulateUnavailable = (payload = {}) => {
      const name =
        typeof payload?.productName === 'string' && payload.productName.trim()
          ? payload.productName.trim()
          : 'Sample Product';
      setSource('manual');
      setFingerprint(null);
      currentFingerprintRef.current = null;
      offerApiRef.current.presentOffer({
        skuId: '',
        seller: '',
        productName: name,
        preview: { productName: name, variationLabel: null, imageUrl: null },
        source: 'manual',
      });
    };

    const handleSimulateBackInStockPage = (payload = {}) => {
      const name =
        typeof payload?.productName === 'string' && payload.productName.trim()
          ? payload.productName.trim()
          : 'Sample Product';
      notifySkuIdRef.current =
        typeof payload?.skuId === 'string' ? payload.skuId : '';
      notifySellerRef.current =
        typeof payload?.seller === 'string' ? payload.seller : '';
      productNameRef.current = name;
      openBackInStockPage(name);
    };

    const handleSimulateWhatsappOffers = (payload = {}) => {
      if (!isWhatsappOffersNotifyEnabledRef.current) return;

      setSource('manual');
      setFingerprint(null);
      currentFingerprintRef.current = null;
      showWhatsappOffersOptIn(parseCouponPercent(payload?.couponPercent));
    };

    const handleStartersClear = () => {
      resetStartersState();
      service.clearStarters();
      service.setContext('');
    };

    service.on('starters:received', handleStartersReceived);
    service.on('starters:error', handleStartersError);
    service.on('starters:discarded', handleStartersDiscarded);
    service.on('connected', handleConnected);
    service.on('starters:set-manual', handleManualStarters);
    service.on('starters:simulate-unavailable', handleSimulateUnavailable);
    service.on(
      'starters:simulate-back-in-stock-page',
      handleSimulateBackInStockPage,
    );
    service.on(
      'starters:simulate-whatsapp-offers',
      handleSimulateWhatsappOffers,
    );
    service.on('starters:clear', handleStartersClear);

    if (isConnected) {
      handleConnected();
    }

    return () => {
      service.off('starters:received', handleStartersReceived);
      service.off('starters:error', handleStartersError);
      service.off('starters:discarded', handleStartersDiscarded);
      service.off('connected', handleConnected);
      service.off('starters:set-manual', handleManualStarters);
      service.off('starters:simulate-unavailable', handleSimulateUnavailable);
      service.off(
        'starters:simulate-back-in-stock-page',
        handleSimulateBackInStockPage,
      );
      service.off(
        'starters:simulate-whatsapp-offers',
        handleSimulateWhatsappOffers,
      );
      service.off('starters:clear', handleStartersClear);
    };
  }, [
    service,
    isConnected,
    startMobileAutoHide,
    showWhatsappOffersOptIn,
    openBackInStockPage,
    resetStartersState,
  ]);

  useEffect(() => {
    if (!service) return;

    lastHandledPathnameRef.current = window.location.pathname;
    recordConversationStarterEvent('init', 'info', {
      pdpEnabled: isPdpEnabledRef.current,
      unavailableProductNotify: isUnavailableNotifyEnabledRef.current,
      pathname: window.location.pathname,
      account: getVtexAccount(),
      isConnected: isConnectedRef.current,
      connectOn: config?.connectOn,
      shoppingAssistantDisabled: config?.shoppingAssistantDisabled === true,
    });
    detectAndFetchPdp();

    const monitor = createNavigationMonitor(scheduleNavigationHandling);

    monitor.start();

    return () => {
      monitor.stop();
      clearTimeout(navigationDebounceRef.current);
      clearTimeout(navigationRetryRef.current);
      clearMobileTimer();
    };
  }, [
    service,
    detectAndFetchPdp,
    scheduleNavigationHandling,
    clearMobileTimer,
  ]);

  useEffect(() => {
    const accountArrivedAfterMount =
      isInsideVTEXStore && !wasInsideVTEXStoreRef.current;
    wasInsideVTEXStoreRef.current = isInsideVTEXStore;

    if (accountArrivedAfterMount && service) {
      detectAndFetchPdp();
    }
  }, [isInsideVTEXStore, service, detectAndFetchPdp]);

  return {
    questions,
    source,
    fingerprint,
    isLoading,
    isCompactVisible,
    isHiding,
    isInChatStartersDismissed,
    hasShownCompactStarters,
    isWhatsappOffersOptIn,
    isOptInBalloonVisible,
    couponPercent,
    handleCompactStarterClick,
    handleFullStarterClick,
    handleWhatsappOffersClick,
    dismissWhatsappOffersBalloon,
    clearStarters,
  };
}

export default useConversationStartersCore;
