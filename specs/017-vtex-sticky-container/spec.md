# Engineering Specification: VTEX sticky container stacking

**Repository**: webchat-react — frontend

**Feature Branch**: `017-vtex-sticky-container`

**Created**: 2026-12-17

**Status**: Draft

## Origin Without Product Spec

- Product Spec: none
- Problem: On mount, `Widget` injects one style rule that sets `z-index: 997` on a fixed list of VTEX sticky-header selectors so those headers stay under the widget (`z-index` 998 in `src/components/Widget/Widget.scss`). Storefronts whose sticky header is the unmodified `vtex-sticky-layout` container (class `vtex-sticky-layout-0-x-container`, with none of the modifier classes already in that list) never match the rule, so the header paints above the launcher and the chat.
- Acceptance criteria:
  - After `Widget` mounts in a browser document, `document.head` contains exactly one `style` element with id `vtex-cx-webchat-vtex-header-style`. Its text is the existing `VTEX_HEADER_SELECTORS` joined by `", "`, plus `.vtex-sticky-layout-0-x-container`, followed by ` { z-index: 997; }`.
  - Every selector already in `VTEX_HEADER_SELECTORS` remains in that same rule, with the same declaration.
  - If an element with id `vtex-cx-webchat-vtex-header-style` is already in the document, mounting `Widget` does not append a second one.
  - Unmounting `Widget` removes that style element.

## Scope in This Repository

**This repository implements**: one additional selector, `.vtex-sticky-layout-0-x-container`, on the style element `Widget` already injects. The element id, the `z-index: 997` declaration, the existing selectors, the mount guard, and the unmount cleanup stay as they are.

**Out of scope here**:

- VTEX IO apps and store theme CSS. This repository does not change `vtex.sticky-layout` or any store's `interfaces.json`.
- The widget's own stacking value in `src/components/Widget/Widget.scss` (`z-index: var(--fs-z-index-high, 998)`).
- A config flag, account allowlist, or host-supplied selector list. The new class is a constant, same as the selectors already in the array.
- `@weni/webchat-service`, translations, and any other component.

**Depends on**: nothing outside this repository. The host page is expected to use the VTEX CSS handle `vtex-sticky-layout-0-x-container` when that sticky block is the one covering the widget. Pages that do not render that class are unaffected: the rule matches nothing there.

## Current State

- `src/components/Widget/Widget.jsx` — `VTEX_HEADER_SELECTORS` (lines 19–29) lists eight VTEX header selectors, several of them modifier classes on `vtex-sticky-layout-0-x-container` (`--header-mobile`, `--SiteHeader`, `--desktop__sticky--header`, `--header__principal`, `--mobile__header--sticky`, `--desktop__header--sticky`) plus an attribute selector for `--sticky-header` and `.vtex-store-header-2-x-headerStickyRow--main-header`. It does not include the base class `.vtex-sticky-layout-0-x-container`.
- The same file, `Widget` (lines 142–161), on mount: returns immediately when `document` is undefined; returns immediately when `#vtex-cx-webchat-vtex-header-style` already exists; otherwise creates a `style` element with that id, sets `textContent` to `VTEX_HEADER_SELECTORS.join(', ') + ' { z-index: 997; }'`, appends it to `document.head`, and removes it by id on cleanup. A comment above the effect calls this a temporary fix for the `bravtexgrocerystore` account; the list is already a set of store-specific handles, and this change only appends one more.
- `src/components/Widget/Widget.scss` — `.weni-widget` uses `z-index: var(--fs-z-index-high, 998)`, one level above the injected `997`.
- `src/components/Widget/Widget.test.jsx` — renders `Widget` with Testing Library and asserts widget classes and back-in-stock visibility. It does not assert the injected style element. `postcss-prefix-selector` scopes widget CSS under `.weni-widget`, so a rule for a host class cannot live in `Widget.scss` and still match the storefront header.

## Technical Approach

### Components Affected

| Component | Change | Why |
|-----------|--------|-----|
| `src/components/Widget/Widget.jsx` | modified | Append `.vtex-sticky-layout-0-x-container` to `VTEX_HEADER_SELECTORS` so the existing injection includes it. |
| `src/components/Widget/Widget.test.jsx` | modified | Assert the injected rule's text, that a pre-existing element blocks a second append, and that unmount removes the element. |

### Flow

1. A storefront loads the widget and mounts `Widget`.
2. The effect finds no `#vtex-cx-webchat-vtex-header-style`.
3. It writes one `style` element whose selector list is the current eight selectors plus `.vtex-sticky-layout-0-x-container`, and whose declaration is `z-index: 997`.
4. A host element that has class `vtex-sticky-layout-0-x-container` matches that rule and stacks under `.weni-widget` (998), including when the element has no modifier class from the existing list.
5. On unmount, the effect removes the element by id.
6. A later mount in the same document, while the element is still present, leaves it in place and does not append another.

### Rejected Alternatives

- Putting the rule in `Widget.scss`: `postcss-prefix-selector` would prefix it with `.weni-widget`, and the host header is outside that block, so the rule would never match.
- An attribute selector such as `[class*="vtex-sticky-layout-0-x-container"]`: the request is the class selector `.vtex-sticky-layout-0-x-container`. The list already has a narrower attribute selector for the `--sticky-header` modifier; replacing or widening that one would change matches the current rule already makes.
- A new style element or a different `z-index`: the header has to stay under the widget's 998, and the document already has one owner for this rule (`VTEX_HEADER_STYLE_ID`).
- An `init` option listing host selectors: one concrete class was requested. A configuration surface would be a second source for the same decision.

## Contracts

| Interface | Change | Version impact | Backward compatible |
|-----------|--------|----------------|---------------------|
| `@weni/webchat-template-react` exports, `window.WebChat` init options, documented CSS custom properties, `weni-` class names | none | none | yes |
| Injected style `#vtex-cx-webchat-vtex-header-style` | selector list gains `.vtex-sticky-layout-0-x-container`; id, declaration, and cleanup unchanged | patch | yes — existing selectors still apply `z-index: 997`; no public option is removed |

**Consumers affected**: VTEX IO storefronts that render an element with class `vtex-sticky-layout-0-x-container`. Those elements receive `z-index: 997` from this rule when no higher-specificity host rule overrides it. Storefronts that do not render that class keep today's stacking. No integrator action and no deprecation notice: the public package and `window.WebChat` contracts do not change.

## Data Model and Migrations

The feature persists nothing. No schema, storage key, cache, or migration. The previous bundle still works on the same storefront; rollback is loading that bundle again.

## Non-Functional Requirements

### Peak Load

One write to `document.head` per `Widget` mount, in the shopper's browser, once per page view. At a seasonal sales peak many shoppers load the storefront at once; each browser still performs that single write. The change adds no request, socket message, or shared backend work on top of today's mount.

### Observability

No new log. The effect does not read host content, cart, or shopper data, and it does not call `console.log`, `console.warn`, or `console.error`. There is no correlation id to attach: the rule is a constant string, not a request.

### Failure Handling

No network call, timeout, or retry. `typeof document === 'undefined'` still returns before touching the DOM, so a server render does not throw. When the style id is already present, the effect returns without appending. A selector that matches no element is valid CSS and does not throw. Cleanup removes the element by id; a missing element on cleanup is a no-op (`?.remove()`). The operation is idempotent: repeating mount while the element exists leaves a single element with the same rule.

### Security and Authorization

The selector list and the declaration are constants in `Widget.jsx`. They are assigned with `textContent`, not `innerHTML`, and they are not taken from `config`, the host page, or a message. No secret is required. Nothing is authorized server-side: the widget does not gain a new capability on the host beyond the stacking rule it already injects. Host CSS that out-specifies this single class still wins in the cascade; this rule is not an access check.

## Test Strategy

| Success / acceptance criterion | How this repository proves it |
|--------------------------------|-------------------------------|
| Mount inserts one style element whose rule includes `.vtex-sticky-layout-0-x-container` and `z-index: 997` | `src/components/Widget/Widget.test.jsx` renders `Widget` with `baseConfig`, reads `#vtex-cx-webchat-vtex-header-style` from `document.head`, and asserts there is one element and that `textContent` contains `.vtex-sticky-layout-0-x-container` and ends with ` { z-index: 997; }` |
| Existing selectors stay on that same rule | The same assertion expects `textContent` to equal the joined list of the current eight selectors plus `.vtex-sticky-layout-0-x-container`, then ` { z-index: 997; }` |
| A pre-existing element blocks a second append | The test inserts a style element with that id before render and asserts `document.querySelectorAll('#vtex-cx-webchat-vtex-header-style')` has length 1 and that its `textContent` was not replaced |
| Unmount removes the element | The mount test unmounts and asserts the element is gone |

**Flow coverage**: render `Widget` → style element present in `document.head` with the new selector and the previous selectors → unmount → element removed.

**Failure paths covered**: element already in the document (no second node, existing text kept). The `document === undefined` branch stays in source and is not rendered in Jest, because jsdom always provides `document`; the test does not stub `document` away to force that branch.

**Stubbed at the boundary**: the existing `Widget` suite stubs `@weni/webchat-service` and `ConversationStartersContext`. The new assertions read the real `document.head` the component writes. They do not stub `document.createElement`, `appendChild`, or the style element.

## Rollout and Rollback

Ships in the npm package and the standalone UMD bundle with the next release. No feature flag. Storefronts pick it up when they load the updated bundle. Rollback is reverting the commit and releasing the previous bundle. The previous bundle does not depend on the new selector, and this change writes no stored state, so rollback does not leave a schema or a flag behind. A document that already has the style element from the new bundle keeps that element until the widget unmounts; a full page load of the previous bundle writes the previous selector list.

## Constitution Alignment

| Principle | How this spec complies | Exception + justification |
|-----------|------------------------|---------------------------|
| IV. Versioned Contracts | No change to package exports, `window.WebChat`, CSS custom properties, or `weni-` classes. The injected host rule is additive and keeps `z-index: 997`. | none |
| V. Specification Traceability | Opens with Origin Without Product Spec. Nothing is inherited, so there is no divergence. | none |
| VIII. Type Safety | `Widget.jsx` stays JSX. The edit is one string in an existing array. Props stay on `prop-types`. | none — Principle XVIII forbids folding a TypeScript migration into this change |
| XIII. Styling, BEM & Design Tokens | Widget styles stay in `Widget.scss` under `.weni-widget`. | The new selector is global and is not prefixed with `.weni-widget`. The constitution forbids new global selectors that bypass `postcss-prefix-selector`. This one must: the match target is a VTEX class on the host page, outside `.weni-widget`. Prefixing it would make it match nothing. The rule stays a constant on the existing style element, which is removed on unmount. It does not introduce a `weni-` class or a token exception. |
| XVII. Proportional Design | The class is appended to the array that already owns the rule. No option, hook, or second style element. | none |
| XVIII. Contained Changes | Files touched are `Widget.jsx` and `Widget.test.jsx`. The comment, the z-index, and the other selectors stay. | none |
| XIX. Verification Integrity | The new test asserts the style element the component writes to `document.head`. It does not mock `createElement` or the style node. | none |
| XX. Client Trust Boundary | The CSS string is a constant assigned via `textContent`. Host data and `config` do not enter the sink. | none |
| III. Observability | No new log and no personal data. | none |
| Quality Standards > Testing | Colocated behavior test in `Widget.test.jsx` covers the injected rule, the duplicate-id path, and unmount cleanup. | none |
| Quality Standards > Performance | The effect still removes the style element on unmount. No new listener, timer, or dependency. | none |

## Implementation Decisions

- **Exact class selector**: `.vtex-sticky-layout-0-x-container` is appended as a class selector, matching the request. It matches an element that has that class whether or not a modifier class is also present. Modifier-only elements that do not carry the base class keep matching only through the selectors already in the list.
- **Same declaration and owner**: `z-index: 997` and `#vtex-cx-webchat-vtex-header-style` stay the single source of this host-header rule. 997 remains one level under `.weni-widget`'s default 998.
- **Duplicate mount keeps the existing element**: today's early return stays. A second mount does not rewrite `textContent`, so a node already in the page is left intact.
- **Comment left in place**: the "temporary fix" comment is not rewritten. The change does not retarget the mechanism, it adds one handle to the list that comment already sits on.
