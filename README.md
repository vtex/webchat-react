# Weni WebChat React

React UI for Weni Webchat - A beautiful, customizable chat widget built on top of [`@weni/webchat-service`](https://github.com/weni-ai/webchat-service/).

## Standalone setup (script tag)

Use the hosted UMD:

```html
<div id="weni-webchat"></div>

<script src="https://cdn.cloud.weni.ai/v3/webchat-latest.umd.js"></script>
<script>
  window.WebChat.init({
    selector: '#weni-webchat',
    socketUrl: 'https://websocket.weni.ai',
    host: 'https://flows.weni.ai',
    channelUuid: 'YOUR-CHANNEL-UUID',

    // Optional behavior
    connectOn: 'demand', // 'mount' | 'manual' | 'demand'
    storage: 'local', // 'local' | 'session'
    title: 'John Doe',

    // Optional UI hints
    displayUnreadCount: true,
    tooltipMessage: 'Hi! Need help?',
    tooltipDelay: 800,

    // Visual customization via params (mapped to CSS vars)
    mainColor: '#00A49F',
    launcherColor: '#00A49F',
    widgetHeight: '65vh',
    widgetWidth: '360px',
    titleColor: '#ffffff',
    headerBackgroundColor: '#00A49F'
  });

  // Later, to destroy:
  // window.WebChat.destroy();
  // Manage context:
  // window.WebChat.default.setContext({ userId: 'abc' });
</script>
```

Or, self-host the bundle:

Build the standalone bundle:

```bash
npm run build:standalone
```

Serve the generated file `dist-standalone/webchat.umd.js` from your server or CDN, then include and initialize it:

```html
<div id="weni-webchat"></div>

<script src="/dist-standalone/webchat.umd.js"></script>
<script>
  window.WebChat.init({
    selector: '#weni-webchat',
    socketUrl: 'https://websocket.weni.ai',
    host: 'https://flows.weni.ai',
    channelUuid: 'YOUR-CHANNEL-UUID'
  });
</script>
```

## Parameters

All chat behavior, transport and state are handled by [`@weni/webchat-service`](https://github.com/weni-ai/webchat-service/). For the complete and authoritative list of configuration options, refer to the service documentation:

- Service configuration: [:link: weni-ai/webchat-service](https://github.com/weni-ai/webchat-service/)

The standalone initializer accepts:

| Attribute | Values accepted | Default | Description |
| --- | --- | --- | --- |
| `*selector` | string (CSS selector) | — | Container element to mount the widget. |
| `*socketUrl` | string (URL) | — | WebSocket/HTTP endpoint of the webchat service. |
| `*host` | string (URL) | — | Weni Flows host. |
| `*channelUuid` | string (UUID) | — | Weni channel UUID. |
| `connectOn` | 'mount' \| 'manual' \| 'demand' | 'mount' | When to establish the connection. |
| `storage` | 'local' \| 'session' | 'local' | Store data in LocalStorage or SessionStorage. |
| `initPayload` | string | — | Message sent as a user message automatically behind the scenes if this is a new session when the chat is opened for the first time. |
| `sessionId` | string | — | Custom session identifier. |
| `sessionToken` | string | — | Custom session token. |
| `customData` | object | — | Arbitrary metadata to associate with the session. |
| `autoClearCache` | boolean | false | Clear cached session automatically. |
| `contactTimeout` | number (ms) | 0 | Timeout for contact/session handling. |
| `title` | string | — | Title displayed in the header. |
| `subtitle` | string | — | Subtitle displayed in the header. |
| `inputTextFieldHint` | string | 'Type a message' | Placeholder text for the input. |
| `position` | `'bottom-right'` \| `'bottom-left'` | `'bottom-right'` | Corner where the floating widget is anchored. |
| `embedded` | boolean | false | Embedded mode; forces fullscreen and hides close/fullscreen buttons. |
| `showCloseButton` | boolean | true | Show close button (disabled when `embedded` is true). |
| `showFullScreenButton` | boolean | false | Show fullscreen toggle (disabled when `embedded` is true). |
| `startFullScreen` | boolean | false | Start opened and fullscreen (forced true when `embedded` is true). |
| `displayUnreadCount` | boolean | false | Show the unread message indicator (dot) in the launcher if the chat is closed. The count is in the DOM (`.weni-badge__count`) but hidden with `display: none`; override CSS to show it. |
| `showMessageDate` | boolean \| function | false | Show date on messages; can be a formatter function. |
| `showHeaderAvatar` | boolean | true | Show avatar in the header. |
| `profileAvatar` | string (URL) | — | Avatar image used on the launcher/header. |
| `openLauncherImage` | string (URL) | — | Custom image for launcher (open state). |
| `closeImage` | string (URL) | — | Custom image for close icon. |
| `headerImage` | string (URL) | — | Header background or logo image. |
| `tooltipMessage` | string | — | First message displayed as a tooltip in a new session. |
| `tooltipDelay` | number (ms) | 500 | Delay before showing the tooltip message. |
| `disableTooltips` | boolean | false | Disable automatic tooltips on new messages. |
| `renderPercentage` | number (0–100) | 100 | Percentage of sessions that render the shopping assistant. At `0` or `100` the decision is deterministic. With `unavailableProductNotify: true`, sampled-out sessions still show the back-in-stock offer on an unavailable SKU (notify-only mode; no WebSocket). |
| `showVoiceRecordingButton` | boolean | true | Show audio recorder button in the input bar. |
| `showCameraButton` | boolean | true | Show camera recorder button in the input bar. |
| `showFileUploaderButton` | boolean | true | Show file upload button in the input bar. |
| `navigateIfSameDomain` | boolean | false | Experimental flag: auto-navigate when an incoming message contains a link to the same domain. |
| `addToCart` | boolean | false | When true, shows the VTEX add-to-cart control in product quantity controls when order form and SKU context are available. |
| `unavailableProductNotify` | boolean | false | Shows the back-in-stock offer on an unavailable SKU. Works without `conversationStarters.pdp` and is shown even when `renderPercentage` excludes the session from the assistant sample. |
| `conversationStarters.pdp` | boolean | false | Controls PDP conversation starters only. |
| `onSocketEvent` | { [event]: function } | — | Handlers for low-level socket/service events. |
| `onWidgetEvent` | { onChatOpen, onChatClose, onChatHidden } | — | UI lifecycle callbacks. |
| `handleNewUserMessage` | function | — | Custom handler for new user messages. |
| `customMessageDelay` | function | — | Compute delay before rendering bot messages. |

### Back-in-stock offer

With `unavailableProductNotify: true`, a product page whose selected SKU is unavailable shows the back-in-stock **pill** in the launcher corner, in place of the launcher. It does this in both modes, with or without the shopping assistant.

- The pill uses `mainColor` (or `launcherColor`) and `position`. It enters, pulses 3 times and stops. It is static under `prefers-reduced-motion`, and when it comes back after the panel is closed.
- Tapping it opens the back-in-stock panel: the product preview, the name and WhatsApp fields, and the submit button. The typed text is kept when the panel is closed with X, until the shopper leaves the product.
- The pill follows the selected variation. A VTEX IO `?skuId=` change or a FastStore variant of the same product keeps the panel open with what was typed.
- With the shopping assistant visible, the launcher stays hidden on that page until the shopper subscribes. The confirmation offers "Show me similar products", which opens the chat.
- Without the shopping assistant, the confirmation closes itself after 5 seconds.
- `WebChat.simulateUnavailableProduct()` shows the pill. `WebChat.simulateBackInStockPage()` still opens the legacy in-chat form, for debugging.

### Back-in-stock offer measurement

With `unavailableProductNotify: true`, the widget measures its back-in-stock offer through `@weni/webchat-service` `trackStorefrontEvent`. It needs no configuration.

- `back_in_stock_offer_shown` is sent once per visit to an unavailable product page, the first time the offer is on screen. Switching variations, the offer leaving and coming back, and reopening the chat do not send it again. Leaving the product and coming back starts a new visit.
- `back_in_stock_panel_opened` is sent once per appearance, the first time the shopper opens the back-in-stock form.
- Both events carry only `visitMode` (`with_shopping_assistant` or `without_shopping_assistant`) and `offerFormat` (`pill`). They never carry the shopper's name or phone, the SKU, the URL or a session identifier.
- The pill subscription also carries `visitMode` and `offerFormat: 'pill'`, so created subscriptions can be counted server-side. The legacy in-chat form opened by `simulateBackInStockPage` does not send those fields.
- Simulated offers (`simulateUnavailableProduct`, `simulateBackInStockPage`) and `embedded` mode send nothing.
- Until the pinned `@weni/webchat-service` exposes `trackStorefrontEvent`, the measurement does nothing. Each decision is still visible in `WebChat.getConversationStartersLog()` (`back_in_stock_offer_shown` and `back_in_stock_panel_opened` entries, with `counted: true` when the event was sent).

### Experimental flags

Experimental features can be enabled either via the `init` params or via LocalStorage. The following feature is currently available:

- `navigateIfSameDomain` (default: `false`): when enabled, if an incoming message contains a link to the same domain, the page will automatically navigate to that link.
- `addToCart` (default: `false`): when enabled, product quantity controls use the VTEX add-to-cart button when the store exposes order form and product SKU/seller data; when disabled, only the +/- counter is shown.

Enable via init params:

```html
<script>
  window.WebChat.init({
    selector: '#weni-webchat',
    socketUrl: 'https://websocket.weni.ai',
    host: 'https://flows.weni.ai',
    channelUuid: 'YOUR-CHANNEL-UUID',
    navigateIfSameDomain: true
  });
</script>
```

Enable via LocalStorage (takes precedence when set):

```js
localStorage.setItem(
  'WeniWebChatExperimental',
  JSON.stringify({ navigateIfSameDomain: true })
);
```

## Standalone API

The following methods are available via `window.WebChat`:

- `init(params)` – Mounts the widget into `params.selector`. Accepts all parameters listed above, plus visual customization keys (see Customization).
- `destroy()` – Unmounts and cleans up the widget instance.
- `async setContext(context)` – Sets contextual data in the underlying service.
- `async getContext()` – Returns the current context from the underlying service.
- `async setCustomField(field, value)` – Sets a custom contact/session field in the underlying service.
- `async open()` – Opens the chat window.
- `async close()` – Closes the chat window.
- `async toggle()` – Toggles the chat window.
- `async isOpen()` – Checks if the chat window is open.
- `async clear()` – Clears the chat history, closes any open product/catalog views, and clears the widget cart.
- `async clearPageHistory()` – Closes any open product/catalog views and returns to the chat.
- `async clearCart()` – Clears the shopping cart state.
- `async send(message, options)` – Sends a message to the chat.
- `setSessionId(id)` - Updates the contact's session id, reloading the session if already started.

Experimental / not yet implemented (no-ops for now):
- `isVisible()`

## Customization

You can customize the look-and-feel in two ways:

1) Pass visual params to `init()` (mapped to CSS custom properties at runtime):

- Header: `titleColor`, `subtitleColor`, `headerBackgroundColor`
- Chat: `chatBackgroundColor`
- Launcher: `launcherColor`, `mainColor`, `launcherHeight`, `launcherWidth`
- Input: `inputBackgroundColor`, `inputFontColor`, `inputPlaceholderColor`
- Messages: `userMessageBubbleColor`, `userMessageTextColor`, `botMessageBubbleColor`, `botMessageTextColor`, `fullScreenBotMessageBubbleColor`
- Quick replies: `quickRepliesFontColor`, `quickRepliesBackgroundColor`, `quickRepliesBorderColor`, `quickRepliesBorderWidth`
- Suggestions: `suggestionsBackgroundColor`, `suggestionsSeparatorColor`, `suggestionsFontColor`, `suggestionsHoverFontColor`
- Dimensions: `widgetHeight`, `widgetWidth`

Example:

```html
<script>
  window.WebChat.init({
    selector: '#weni-webchat',
    socketUrl: 'https://websocket.weni.ai',
    channelUuid: 'YOUR-CHANNEL-UUID',
    host: 'https://flows.weni.ai',
    mainColor: '#0A6564',
    userMessageBubbleColor: '#0A6564',
    userMessageTextColor: '#ffffff',
    widgetWidth: '380px',
    widgetHeight: '70vh'
  });
</script>
```

2) Override CSS variables in your page (global or scoped):

```css
:root {
  --weni-main-color: #00A49F;
  --weni-launcher-color: #00A49F;
  --weni-widget-height: 65vh;
  --weni-widget-width: 360px;
  --weni-title-color: #ffffff;
  --weni-header-bg-color: #00A49F;
  /* See the complete list below */
}
```

Core variables consumed by the widget (defaults in `src/styles/variables.scss`):

- Header: `--weni-title-color`, `--weni-subtitle-color`, `--weni-header-bg-color`
- Chat container: `--weni-chat-bg-color`, `--weni-widget-height`, `--weni-widget-width`
- Launcher: `--weni-launcher-color`, `--weni-launcher-height`, `--weni-launcher-width`
- Input: `--weni-input-bg-color`, `--weni-input-font-color`, `--weni-input-placeholder-color`
- User messages: `--weni-user-message-bubble-color`, `--weni-user-message-text-color`
- Bot messages: `--weni-bot-message-bubble-color`, `--weni-bot-message-text-color`, `--weni-fullscreen-bot-message-bubble-color`
- Quick replies: `--weni-quick-replies-font-color`, `--weni-quick-replies-bg-color`, `--weni-quick-replies-border-color`, `--weni-quick-replies-border-width`
- Suggestions: `--weni-suggestions-bg-color`, `--weni-suggestions-separator-color`, `--weni-suggestions-font-color`, `--weni-suggestions-hover-font-color`

For backward compatibility, legacy variables like `--titleColor`, `--widgetHeight`, `--launcherColor`, etc. are also kept in sync.

3) Send messages programmatically

You can send messages programmatically using the `send` method, the `options` object is optional and can contain the following properties:
- `id`: message ID
- `timestamp`: message timestamp
- `status`: message status (pending, sent, delivered, read, error)
- `metadata`: message metadata
- `hidden`: hide the message from the UI

The `id` property is optional and will be generated automatically if not provided.
The `timestamp` property is optional and will be generated automatically if not provided.
The `status` property is optional and will be set to `pending` if not provided.
The `metadata` property is optional and will be set to an empty object if not provided.
The `hidden` property is optional and will be set to `false` if not provided.

Example:
```js
await window.WebChat.send('Hello!', {
  id: '123', // Optional: message ID
  timestamp: Date.now(), // Optional: message timestamp
  status: 'pending', // Optional: message status (pending, sent, delivered, read, error)
  metadata: { custom: 'data' }, // Optional: message metadata
  hidden: true // Optional: hide the message from the UI
});
```

## Development

```bash
# Start local dev (useful for iterating the UI)
npm run dev

# Build the standalone bundle (for script-tag usage)
npm run build:standalone
```
