declare module '*.scss';

declare module 'react' {
  export type ReactNode =
    | ReactElement
    | string
    | number
    | boolean
    | null
    | undefined
    | Iterable<ReactNode>;

  export interface ReactElement<P = Record<string, unknown>> {
    type: unknown;
    props: P;
    key: string | null;
  }

  export type CSSProperties = Record<string, string | number | undefined>;

  export interface MutableRefObject<T> {
    current: T;
  }

  export type Dispatch<A> = (value: A) => void;
  export type SetStateAction<S> = S | ((prevState: S) => S);

  export function useState<S>(
    initialState: S | (() => S),
  ): [S, Dispatch<SetStateAction<S>>];
  export function useEffect(
    effect: () => void | (() => void) | undefined,
    deps?: readonly unknown[],
  ): void;
  export function useMemo<T>(factory: () => T, deps: readonly unknown[]): T;
  export function useCallback<T extends (...args: never[]) => unknown>(
    callback: T,
    deps: readonly unknown[],
  ): T;
  export function useRef<T>(initialValue: T): MutableRefObject<T>;
  export function useReducer<S, A>(
    reducer: (state: S, action: A) => S,
    initialState: S,
  ): [S, Dispatch<A>];
  export function useLayoutEffect(
    effect: () => void | (() => void) | undefined,
    deps?: readonly unknown[],
  ): void;

  export interface SyntheticEvent<T = Element> {
    currentTarget: T;
    target: EventTarget & T;
    preventDefault(): void;
    stopPropagation(): void;
  }
  export type ChangeEvent<T = Element> = SyntheticEvent<T>;
  export type FormEvent<T = Element> = SyntheticEvent<T>;
  export interface AnimationEvent<T = Element> extends SyntheticEvent<T> {
    animationName: string;
  }

  export interface Context<T> {
    Provider: (props: { value: T; children?: ReactNode }) => ReactElement;
  }
  export function createContext<T>(defaultValue: T): Context<T>;
  export function useContext<T>(context: Context<T>): T;

  export function Fragment(props: { children?: ReactNode }): ReactElement;

  export namespace JSX {
    export type Element = ReactElement;

    export interface HTMLAttributes {
      key?: string | number | null;
      id?: string;
      className?: string;
      style?: CSSProperties;
      role?: string;
      tabIndex?: number;
      'aria-hidden'?: boolean | 'true' | 'false';
      'aria-live'?: 'off' | 'polite' | 'assertive';
      'aria-atomic'?: boolean | 'true' | 'false';
      'aria-label'?: string;
      'aria-labelledby'?: string;
      'aria-describedby'?: string;
      'aria-invalid'?: boolean;
      'aria-required'?: boolean | 'true' | 'false';
      'data-testid'?: string;
      ref?: MutableRefObject<unknown>;
      onAnimationEnd?: (event: AnimationEvent<HTMLElement>) => void;
      children?: ReactNode;
    }

    export interface TimeHTMLAttributes extends HTMLAttributes {
      dateTime?: string;
    }

    export interface ImgHTMLAttributes extends HTMLAttributes {
      src?: string;
      alt?: string;
      loading?: 'lazy' | 'eager';
    }

    export interface FormHTMLAttributes extends HTMLAttributes {
      noValidate?: boolean;
      onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
    }

    export interface InputHTMLAttributes extends HTMLAttributes {
      type?: string;
      name?: string;
      value?: string;
      placeholder?: string;
      autoComplete?: string;
      inputMode?: 'text' | 'tel' | 'numeric';
      disabled?: boolean;
      onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
    }

    export interface IntrinsicElements {
      div: HTMLAttributes;
      span: HTMLAttributes;
      section: HTMLAttributes;
      header: HTMLAttributes;
      footer: HTMLAttributes;
      h2: HTMLAttributes;
      p: HTMLAttributes;
      label: HTMLAttributes;
      img: ImgHTMLAttributes;
      form: FormHTMLAttributes;
      input: InputHTMLAttributes;
      time: TimeHTMLAttributes;
    }
  }
}

declare module 'react/jsx-runtime' {
  import type { JSX, ReactElement, ReactNode } from 'react';
  export { JSX };
  export function Fragment(props: { children?: ReactNode }): ReactElement;
  export function jsx(
    type: unknown,
    props: Record<string, unknown>,
    key?: string | number,
  ): ReactElement;
  export function jsxs(
    type: unknown,
    props: Record<string, unknown>,
    key?: string | number,
  ): ReactElement;
}

declare module 'react-i18next' {
  import type { TranslateFn } from '@/utils/componentStreaming';
  export function useTranslation(): {
    t: TranslateFn;
    i18n: { language: string };
  };
}

declare module '@/components/common/Icon' {
  import type { ReactElement } from 'react';
  export interface IconProps {
    name: string;
    size?: 'small' | 'medium' | 'large';
    color?: string;
    filled?: boolean;
    className?: string;
    'aria-hidden'?: boolean | 'true' | 'false';
  }
  export function Icon(props: IconProps): ReactElement;
  export default Icon;
}

declare module '@/components/common/FSBadge' {
  import type { ReactElement, ReactNode } from 'react';
  export interface FSBadgeProps {
    children: ReactNode;
    type: 'success' | 'neutral';
    className?: string;
  }
  export function FSBadge(props: FSBadgeProps): ReactElement;
}

declare module '@/contexts/ChatContext' {
  import type {
    StorefrontEventErrorPayload,
    TrackStorefrontEventInput,
  } from '@/types/storefrontEvents';

  export interface BackInStockServiceRef {
    trackStorefrontEvent?: (input: TrackStorefrontEventInput) => void;
    getSessionId?: () => unknown;
    on?: (
      event: 'storefrontEvent:error',
      callback: (payload: StorefrontEventErrorPayload) => void,
    ) => void;
    off?: (
      event: 'storefrontEvent:error',
      callback: (payload: StorefrontEventErrorPayload) => void,
    ) => void;
  }

  export interface BackInStockContactVerdict {
    isValid?: boolean;
    errors?: { name?: string; phone?: string };
  }

  export interface BackInStockSubscribeInput {
    name: string;
    phone: string;
    skuId: string;
    seller: string;
    salesChannel: string | null;
    storeLocales: string[];
    language: string;
    visitMode?: import('@/types/storefrontEvents').VisitMode;
    offerFormat?: import('@/types/storefrontEvents').OfferFormat;
  }

  export interface BackInStockServiceRef {
    validateBackInStockContact?: (input: {
      name: string;
      phone: string;
    }) => BackInStockContactVerdict;
    subscribeBackInStock?: (
      input: BackInStockSubscribeInput,
    ) => Promise<unknown>;
  }

  export function useChatContext(): {
    service?: BackInStockServiceRef;
    config?: { embedded?: boolean; position?: string };
    isBackInStockOnlyMode?: boolean;
    isChatOpen?: boolean;
  };
}

declare module '@/utils/phoneCountry' {
  export interface PhoneCountry {
    alpha2: string | null;
    ddi: string;
  }
  export function readInitialPhoneCountry(): PhoneCountry;
  export function loadStoreCountryAlpha3(): Promise<string | null>;
  export function phoneCountryFromAlpha3(alpha3: string | null): PhoneCountry;
  export function callingCodeForAlpha2(alpha2: string | null): string | null;
  export function callingCodeDigits(value: string): string;
  export function nationalDigits(value: string, ddi: string): string;
  export function formatNationalNumber(value: string, alpha2: string): string;
  export function internationalDigits(ddi: string, national: string): string;
}

declare module '@/utils/availabilityNotify' {
  export function getSalesChannel(): string | null;
  export function getStoreLocaleCandidates(): string[];
}

declare module '@/components/common/FSButton' {
  import type { ReactElement, ReactNode } from 'react';
  export interface FSButtonProps {
    children: ReactNode;
    className?: string;
    variant?: 'primary' | 'secondary' | 'tertiary';
    size?: 'small' | 'medium' | 'large';
    icon?: string;
    isLoading?: boolean;
    disabled?: boolean;
    type?: 'button' | 'submit';
    onClick?: () => void;
    'aria-label'?: string;
  }
  export function FSButton(props: FSButtonProps): ReactElement;
}

declare module '@/components/common/Button' {
  import type { ReactElement, ReactNode } from 'react';
  export interface ButtonProps {
    children?: ReactNode;
    className?: string;
    variant?: 'primary' | 'secondary' | 'tertiary';
    size?: 'small' | 'medium' | 'large';
    icon?: string;
    iconColor?: string;
    onClick?: () => void;
    'aria-label'?: string;
  }
  export function Button(props: ButtonProps): ReactElement;
  export default Button;
}

declare module '@/utils/conversationStartersLog' {
  export function recordConversationStarterEvent(
    phase: string,
    level?: 'info' | 'warn' | 'error',
    detail?: Record<string, unknown>,
  ): void;
}

declare module '@/hooks/useStreamingBuffer' {
  export function useStreamingBuffer(params: {
    text?: string;
    isStreaming: boolean;
  }): {
    displayedText: string;
    isBuffering: boolean;
  };
}

declare module '@/hooks/useWeniChat' {
  export interface WeniServiceRef {
    config?: { channelUuid?: string };
    getSession?: () => { sessionId?: string } | null | undefined;
    getState?: () => {
      messages?: unknown[];
      isThinking?: boolean;
      isTyping?: boolean;
      features?: { humanSupportStatus?: boolean };
      humanSupport?: { active: boolean };
      typingAuthor?: { type: 'human_agent'; name?: string } | null;
      connection?: Record<string, unknown>;
    };
    emit?: (event: string, ...args: unknown[]) => void;
    simulateMessageReceived?: (payload: unknown) => void;
  }

  export function useWeniChat(): {
    service?: WeniServiceRef;
    sendMessage: (text: string, options?: Record<string, unknown>) => void;
    isHumanSupportFeatureEnabled?: boolean;
    isHumanSupportActive?: boolean;
    typingAuthor?: { type: 'human_agent'; name?: string } | null;
  };
}

declare module '@/components/Messages/MessageContainer' {
  import type { ReactElement, ReactNode } from 'react';
  export interface MessageContainerProps {
    direction: 'incoming' | 'outgoing';
    type: string;
    className?: string;
    authorName?: string;
    children: ReactNode;
  }
  export function MessageContainer(props: MessageContainerProps): ReactElement;
  export default MessageContainer;
}

declare module '@/components/Messages/TypingIndicator' {
  import type { ReactElement } from 'react';
  export interface TypingIndicatorProps {
    label?: string;
  }
  export function TypingIndicator(props: TypingIndicatorProps): ReactElement;
  export default TypingIndicator;
}

declare module '@/components/Messages/MessageText' {
  import type { ReactElement, ReactNode } from 'react';
  import type { StreamedMessage } from '@/utils/componentStreaming';
  export interface MessageTextProps {
    message: StreamedMessage;
    componentsEnabled?: boolean;
    displayedText?: string;
    isBuffering?: boolean;
    renderListSlot?: ReactNode;
    renderCtaSlot?: ReactNode;
  }
  export function MessageText(props: MessageTextProps): ReactElement;
  export default MessageText;
}

declare module '@/components/Messages/TextComponents/QuickReplies' {
  import type { ReactElement } from 'react';
  import type { QuickReplyItem } from '@/utils/componentStreaming';
  export interface QuickRepliesProps {
    quickReplies: QuickReplyItem[];
    disabled?: boolean;
    animate?: boolean;
    staggerOffset?: number;
    staggerMs?: number;
    durationMs?: number;
  }
  export function QuickReplies(props: QuickRepliesProps): ReactElement;
}

declare module '@/components/Messages/TextComponents/ListMessage' {
  import type { ReactElement } from 'react';
  import type { ListItem } from '@/utils/componentStreaming';
  export interface ListMessageProps {
    buttonText?: string;
    items: ListItem[];
    disabled?: boolean;
    animate?: boolean;
    staggerOffset?: number;
    staggerMs?: number;
    durationMs?: number;
  }
  export function ListMessage(props: ListMessageProps): ReactElement;
}

declare module '@/components/Messages/TextComponents/CallToAction' {
  import type { ReactElement } from 'react';
  export interface CallToActionProps {
    buttonText: string;
    url: string;
    disabled?: boolean;
    animate?: boolean;
    staggerOffset?: number;
    staggerMs?: number;
    durationMs?: number;
  }
  export function CallToAction(props: CallToActionProps): ReactElement | null;
}
