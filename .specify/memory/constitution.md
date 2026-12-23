<!--
  SYNC IMPACT REPORT
  ==================
  Version change: 3.0.0 → 3.1.0 (MINOR — four principles added, guidance
  expanded; no principle removed or redefined)

  Added principles (appended to keep I–XVI numbering stable, because specs
  under `specs/` cite principles by number):
    - XVII. Proportional Design (root base). The existing Quality Standards
      sections "Defensive Programming" and "Maintainability" stay (specs cite
      them by name) and now instantiate this principle for the project.
    - XVIII. Contained Changes (root base)
    - XIX. Verification Integrity (root base)
    - XX. Client Trust Boundary (frontend base)

  Modified principles:
    - III. Observability — adds the root rule that caught errors MUST NOT be
      silently swallowed.
    - VII. Code as Documentation — aligned with root "Code Clarity and
      Language": comments MUST NOT restate the "what", and dead branches and
      commented-out code MUST NOT be committed.
    - VIII. Type Safety — TypeScript toolchain is now configured
      (`tsconfig.json` strict, `@babel/preset-typescript`, Jest `ts`/`tsx`,
      `npm run lint` with `.ts,.tsx`, `npm run typecheck`); the transitional
      "toolchain not configured" paragraph is replaced.
    - XV. Async State Correctness — adds the frontend base rule that
      superseded or concurrent requests MUST be cancelled or ignored.
    - Quality Standards > Testing — adds adapters to the tested units and
      requires tests to assert rendered async states, accessibility
      semantics, and normalized service boundaries.
    - Quality Standards > Performance — adds the frontend base rules on large
      dynamic lists (capped/virtualized, stable keys) and cleanup of
      subscriptions, timers, observers, and global listeners on unmount.
    - Quality Standards > Defensive Programming / Maintainability — reworded
      as project instantiations of Principle XVII (no rule removed).
    - Development Workflow > Local Quality Gate — adds `npm run typecheck`.

  Removed sections: none

  Templates requiring updates:
    - .specify/presets/vtex-cx-engineering/templates/spec-template.md ✅
      provided by preset vtex-cx-engineering (release 1.2.0)
    - .specify/templates/plan-template.md ✅ no changes needed (Constitution
      Check reads this file)
    - .specify/templates/tasks-template.md ✅ no changes needed
    - AGENTS.md ✅ localization-lock block already matches the
      Internationalization article

  Follow-up TODOs:
    - TODO(CHANGELOG): create `CHANGELOG.md` in Keep a Changelog format; the
      package is published to npm and currently relies only on generated
      GitHub release notes (Development Workflow > Changelog Maintenance).
    - TODO(PRE_COMMIT_HOOKS): `.githooks/pre-commit` runs only the
      localization lock; Prettier, ESLint, typecheck, and Jest from the local
      quality gate are still enforced by convention and CI only.
    - TODO(BRANCH_PROTECTION): confirm GitHub branch protection on `main`
      requires one approval plus green `Linting on Push` and
      `Run tests and upload coverage` checks (Principle I).
    - TODO(TYPECHECK_CI): no workflow runs `npm run typecheck`; add it to
      `Linting on Push` so Principle VIII strict mode is enforced in CI.
    - TODO(MESSAGE_ORIGIN_ALLOWLIST): audit cross-window message handling
      against the Client Trust Boundary principle (Principle XX).
    - TODO(SPEC_INHERITANCE): specs 001–005 under `specs/` predate Principle V
      and open with neither the inheritance nor the origin section; new specs
      MUST open with one of them.

  Resolved TODOs:
    - TODO(TYPESCRIPT_TOOLCHAIN): resolved — strict `tsconfig.json`, Babel and
      Jest TypeScript support, and `.ts`/`.tsx` lint coverage are in place.

  Provenance:
    - Source: weni-ai/vtex-cx-engineering-constitutions (main, fetched
      2026-12-01; preset and extension from release 1.2.0)
    - Bases: base-constitution.md, frontend/base-constitution.md
    - Domains: frontend
    - Project layer: preserved and adapted from constitution 3.0.0
-->

# Weni AI Webchat React Constitution

## Core Principles

### I. Version Control and Review

All code MUST enter `main` through a pull request. A merge MUST require at least
one approved review from a code owner listed in `.github/CODEOWNERS` and a green
CI run of `Linting on Push` (`npm run lint`) and `Run tests and upload coverage`
(Jest with the coverage gate). Direct pushes to `main` MUST be blocked through
GitHub branch protection.

**Rationale:** the policy is only real when the platform enforces it, not when
it depends on trust. Peer review and a protected `main` keep history auditable
and stop unreviewed changes from reaching the CDN bundle and the npm package.

### II. Security and Secrets

Secrets MUST never be committed. CI credentials (AWS, Codecov, Jira) MUST come
from GitHub Actions secrets and be injected at runtime; `.npmrc` MUST NOT hold
registry tokens. Access MUST follow least privilege. Dependencies MUST come only
from the npm registry or trusted sources and MUST be checked for known
vulnerabilities (`npm audit`) before release. Client-side rules for HTML
sanitization (`src/utils/sanitizeHtml.js`, DOMPurify), message origins,
redirects, and browser storage are defined in Principle XX.

**Rationale:** the widget runs inside third-party storefronts, so leaked
credentials, compromised dependencies, or unsanitized HTML expose every host page
at once. Prevention is far cheaper than remediation.

### III. Observability

Logs MUST be structured and MUST never contain secrets or sensitive personal data
(phone numbers, emails, addresses, cart or order contents). Debug statements
(`console.log`) MUST NOT ship in production code; intentional error reporting
MUST use `console.error` or `console.warn` with a stable, searchable message.
Errors MUST be traceable across components by including the identifiers already
available in the session context (for example, the channel UUID or session ID
from `@weni/webchat-service`). Errors MUST NOT be silently swallowed: a `catch`
block or rejected promise MUST either handle the failure as part of expected
control flow or report it with `console.error`/`console.warn` and structured
context. Empty `catch` blocks MUST NOT be committed unless the ignored failure is
expected and the reason is stated in a comment.

**Rationale:** the widget's console output appears inside customer storefronts.
Structured, privacy-safe logs make incidents diagnosable without leaking end-user
data into third-party pages. Forbidding silent catch-all handlers prevents
failures from disappearing without a trace.

### IV. Versioned Contracts

The public interface of this project MUST follow SemVer. It includes the
`@weni/webchat-template-react` package exports, the `window.WebChat` API and
`init` options of the standalone UMD bundle, documented CSS custom properties,
and the `weni-` class names that host pages may override. Changes MUST be
backward compatible or ship with an announced deprecation path. Silent breaking
changes MUST NOT be introduced. Updating the pinned `@weni/webchat-service`
peer dependency MUST be treated as a contract change.

**Rationale:** storefronts load `v3/webchat-latest.umd.js` directly, so a breaking
change reaches every customer the moment it is released. Explicit versioning and
deprecations give consumers a predictable way to adapt without outages.

### V. Specification Traceability & No Silent Divergence

An engineering spec under `specs/<feature>/` either derives from a product spec
or originates in engineering (a hotfix, a fix, technical debt). Both are regular
paths; neither requires a justification, and either may follow the full or the
lite cycle.

When the change has a product spec, the engineering spec MUST derive from
exactly one approved product spec and MUST reference it through an immutable,
pinned version (commit or tag); a mutable URL or ID alone MUST NOT be used. The
product spec MUST exist and be tagged before its engineering spec is created. An
engineering spec MUST NOT redefine the "what" it inherits: problem, scope,
success criteria, and binding decisions belong to the product spec. A technical
architecture document SHOULD be produced for non-trivial features; when it
exists it MUST be linked from the engineering spec and pinned by commit or tag,
but its absence MUST NOT block the engineering spec.

An engineering spec derived from a product spec MUST open with an inheritance
section in exactly this format:

```
## Inheritance from Product Spec
- Product Spec: <title> — <URL>
- Pinned version: <commit/tag>
- Architecture doc: <none | URL + commit/tag>
- Inherited binding decisions: <short list>
- Scope of this spec: <slice implemented by this repo>
- Divergences: <none | link to amendment>
```

An engineering spec without a product spec states its own "what" and MUST open
with an origin section in exactly this format:

```
## Origin Without Product Spec
- Product Spec: none
- Problem: <what is wrong or missing, in one or two sentences>
- Acceptance criteria: <observable outcomes that prove the change is done>
```

For derived specs, when a technical need contradicts scope, success criteria, or
a binding decision inherited from the product spec, the divergence MUST NOT be
implemented silently. It MUST be raised as an amendment in the product
repository and recorded in the `Divergences` field with a link to that
amendment. Once the amendment is approved and tagged, `Pinned version` MUST be
updated to the new tag. A technical choice that contradicts nothing inherited is
an implementation decision and MUST be recorded in the engineering spec. A spec
without a product spec inherits nothing it could diverge from.

**Rationale:** pinning the product spec ensures every team implements the same
version of a feature, and routing divergences through amendments keeps intent
and implementation aligned with an audit trail. When a change is born in
engineering, its own problem and acceptance criteria are what it is verified
against. A fixed opening format for each path keeps the origin machine-checkable
across repositories.

### VI. Commit Messages

Commits MUST follow Conventional Commits in the form `<type>: <description>`.
Allowed types are `feat`, `fix`, `docs`, `refactor`, `test`, and `chore`; version
bumps use `chore` (for example, `chore: bump version to 2.14.0`). The description
MUST be imperative, specific, and no longer than 50 characters. Commits MUST be
atomic, with one logical change per commit.

**Rationale:** conventional commits enable automated changelogs and semantic
versioning. Atomic commits simplify bisecting, reverting, and reviewing.

### VII. Code as Documentation

All code MUST be written in English, including identifiers, comments, and
documentation. Domain terms or acronyms that only make sense in the original
language MAY stay untranslated. Code MUST favor clarity over brevity or
cleverness, with self-descriptive names that fit their context, so that what
happens is evident where it is written. Code MUST be organized in reading order:
the relevant actions first, then their dependencies and definitions.
Non-obvious decisions MUST be documented with concise comments that explain the
"why" (the constraint, trade-off, or host-page quirk behind it). Comments MUST
NOT restate what the code already expresses; code that needs a comment to
explain what it does SHOULD be rewritten to say it directly. Dead branches and
commented-out code MUST NOT be committed.

**Rationale:** a globally readable codebase allows cross-team and open-source
contribution. Self-explanatory code reduces onboarding cost, and comments about
reasoning protect invariants that the code cannot show, whereas narrative
comments and dead code drift out of sync and mislead readers.

### VIII. Type Safety

All new files MUST be written in TypeScript, and TypeScript strict mode MUST be
enabled. Existing `.js`/`.jsx` files SHOULD only be modified for bug fixes or
small changes; substantial modifications SHOULD include migration to TypeScript.
Type definitions MUST be explicit. `any` MUST NOT be used; at untyped
external-library boundaries use `unknown` with type guards or a local type
declaration. Until a component is migrated, its props MUST stay declared with
`prop-types`.

The toolchain is configured: `tsconfig.json` enables `strict`, Babel compiles
TypeScript through `@babel/preset-typescript`, Jest collects `ts`/`tsx` tests and
coverage, `npm run lint` covers `.ts`/`.tsx`, and `npm run typecheck`
(`tsc --noEmit`) MUST pass with zero errors. `strict` MUST NOT be relaxed in
`tsconfig.json`.

**Rationale:** static typing catches errors at compile time, improves tooling,
and documents the code inline. Incremental migration enables adoption without
blocking delivery.

### IX. Single Responsibility

Each file SHOULD contain no more than 350 lines. Each function MUST have one
responsibility. Rendering logic MUST be moved out of JSX into derived variables,
memoized values, or custom hooks under `src/hooks/` so the markup stays
declarative. Complex conditional rendering MUST be expressed through descriptive
boolean variables (for example,
`const shouldShowMediaActions = !isVoiceModeActive && hasNoTextInput`).

**Rationale:** small, focused units are easier to test, review, and refactor.
Readable JSX makes a component's visual structure immediately apparent.

### X. Code Style & Formatting

Formatting MUST be delegated to Prettier, and code quality to ESLint through
`@weni/eslint-config/react16.js` (`eslint.config.mjs`). ESLint MUST NOT define
formatting rules that conflict with Prettier; if they conflict, Prettier wins and
the ESLint rule MUST be removed.

- Files MUST NOT contain trailing whitespace, and empty lines MUST be empty.
- Code MUST use 2-space indentation, semicolons, single quotes (except in JSX
  attributes), spaces inside object braces, parentheses around single arrow
  parameters, and trailing commas in multiline structures.
- Multi-attribute JSX elements MUST place one attribute per line.
- Lines SHOULD stay under 80 characters where practical.
- Unused imports and variables MUST be removed; intentionally unused parameters
  MUST use the `_` prefix (`argsIgnorePattern: '^_'`).
- Object maps MUST replace `switch` statements that map inputs to outputs or
  route to handlers (`const HANDLERS = { key: fn }; HANDLERS[value]?.()`).

**Rationale:** a single opinionated formatter removes style debates from review.
Object maps keep dispatch flat, testable, and easy to extend.

### XI. Naming Conventions

Variables and functions MUST use `camelCase`. Components MUST use `PascalCase`.
Abbreviations MUST be avoided unless universally understood; clarity takes
precedence over brevity.

**Project exception to the frontend base (lowercase file names):** React
component files and their folders MUST use `PascalCase`, matching the component
they export (`src/components/Chat/Chat.jsx`, `Chat.scss`, `Chat.test.jsx`).
Hooks, utilities, services, and contexts MUST use `camelCase` file names matching
their primary export (`useVoiceMode.js`, `vtexCustomFields.js`). Other
directories (`src/hooks`, `src/utils`, `src/services/voice`) MUST be lowercase.
Justification: this is the established React convention throughout the codebase;
renaming would break imports and churn history with no benefit to readers.

**Rationale:** consistent, predictable naming lowers cognitive load and keeps
files searchable by the symbol they contain.

### XII. Component Architecture

Components MUST be named descriptively and reflect their purpose, using scope
prefixes where helpful (for example, `ChatPresentation`, `ConnectionStatusBanner`).
Related components MUST be grouped in a folder under `src/components/`, and
screens MUST live under `src/views/`. Props MUST have descriptive names
(`userName`, `userEmail`). Event props MUST be prefixed with `on`
(`onUserEmailChange`). Handlers that update state SHOULD be prefixed with
`handle` (`handleUserPermissions`). State variables MUST say what they represent
(`isLoadingUser`, `errorStatusUser`).

Existing shared components in `src/components/common/` (`Button`, `Icon`,
`Avatar`, `Dropdown`, `Tooltip`, and others) MUST be used instead of raw elements
(`<button>`, `<i>`) for the same UI pattern. When a shared component does not
fully match a design, it MUST be extended through `className` and SCSS overrides,
not bypassed.

**Rationale:** predictable component structure keeps the codebase navigable.
Shared components carry design-system consistency, accessibility defaults, and
interaction patterns that raw elements would lose.

### XIII. Styling, BEM & Design Tokens

CSS selectors MUST use classes only; IDs are reserved for JavaScript targeting
when no alternative exists. Inline styles MUST NOT be used except for values
computed at runtime (such as theme CSS custom properties). Nested selectors
SHOULD be avoided. Class names MUST follow BEM with the `weni-` block prefix:
blocks are independent components (`.weni-chat-header`), elements use double
underscores (`.weni-chat-header__title`), modifiers use double hyphens
(`.weni-widget--bottom-right`), and elements MUST NOT be nested in names
(`.block__elem`, not `.block__elem1__elem2`). Styles are scoped under
`.weni-widget` by `postcss-prefix-selector`, and new global selectors MUST NOT
bypass that scoping.

The **Unnnic Design System** (https://unnnic.stg.cloud.weni.ai/) is the visual
reference for components, spacing, typography, and color. Because Unnnic ships
Vue components, this React project implements its own components using the
equivalent SCSS tokens in `src/styles/variables.scss`. Raw pixel or color values
MUST NOT be used where a token exists; the only exceptions are decorative values
with no close token (such as `2px` borders or a `9999px` pill radius). For values
between tokens, use SCSS arithmetic (`$spacing-10 + $spacing-1` for 44px).
Missing patterns SHOULD be reported to the design system team.

| Token | Values |
|-------|--------|
| `$spacing-*` | `0`(0), `1`(4px), `2`(8px), `3`(12px), `4`(16px), `5`(20px), `6`(24px), `7`(28px), `8`(32px), `10`(40px) |
| `$border-radius-*` | `0`(0), `1`(4px), `2`(8px), `3`(12px), `4`(16px), `full`(100%) |
| `$icon-size-*` | `2`(8px), `3`(12px), `4`(16px), `5`(20px), `6`(24px), `7`(32px), `10`(40px) |
| `$font-*` | `$font-emphasis`, `$font-body`, etc. |
| Colors | `$gray-*`, `$teal-*`, `$green-*`, `$blue-*`, `$purple-*`, … (`50`–`950`) |

**Rationale:** the widget is embedded in arbitrary host pages, so BEM with a
`weni-` prefix and selector scoping prevent style collisions in both directions.
Tokens are the single source of truth for the visual language and keep the widget
aligned with Unnnic.

### XIV. State Management

Shared state MUST be managed through React Context providers in `src/contexts/`
(`ChatContext`, `ConversationStartersContext`, `MessagesScrollContext`,
`OrderFormContext`). Chat and session state MUST come from `@weni/webchat-service`
through `useWeniChat`, and MUST NOT be mirrored in component state. State MUST NOT
be duplicated across components or contexts. Related state SHOULD be grouped in
cohesive objects or contexts. Local component state SHOULD be preferred when data
does not need to be shared.

**Rationale:** a single owner for each piece of state prevents synchronization
bugs and keeps data flow traceable. Context boundaries that mirror features make
testing simpler.

### XV. Async State Correctness

Async operations (network calls, voice sessions, media capture) MUST track
loading, success, and error states consistently. Silent failures MUST NOT occur;
errors MUST be surfaced to the user or logged according to Principle III.
Contradictory states (for example, loading and error at the same time) MUST be
prevented. Double submissions MUST be guarded against. Superseded or concurrent
requests (for example, product or order-form lookups triggered by PDP navigation
or rapid input) MUST be cancelled or ignored so stale responses cannot overwrite
newer state. State MUST be rolled back when an operation fails after an
optimistic update.

**Rationale:** incorrect async state and out-of-order responses are among the
most common sources of broken UX. Users must always know what is happening and
never see current data overwritten by a stale network reply.

### XVI. API Integration & Data Boundaries

HTTP calls MUST be encapsulated in dedicated service or integration modules
(`src/services/`, or existing integration modules such as `src/utils/vtex.js`,
`src/utils/vtexCustomFields.js`, and `src/utils/availabilityNotify.js`), not in
components. New code MUST NOT call `fetch` directly from components, views, or
contexts. Error handling MUST be explicit; API errors MUST NOT surface as
unhandled exceptions, and loading and error states MUST be reflected in the UI.

Backend contracts MUST stay at the service boundary. Internal code MUST use
`camelCase`; `snake_case` fields from Weni or VTEX APIs MUST be normalized in the
adapter layer and MUST NOT leak into contexts, business logic, or components.
DTOs or raw API types that intentionally represent the backend contract MAY keep
the backend naming.

**Rationale:** isolating integrations enables reuse, simplifies mocking in tests,
and keeps components focused on rendering. Normalizing at the edge decouples the
UI from backend implementation details.

### XVII. Proportional Design

Every change MUST use the simplest design that satisfies the current
specification within the established architecture (contexts, hooks, components,
and integration modules described in Principles XII, XIV, and XVI).
Abstractions, indirection layers, extension points, `init` options, or
experimental flags MUST NOT be introduced for hypothetical future needs when only
one concrete use case exists. Every decision encoded in code or configuration (a
business rule, a shared default, an environment value) MUST have a single source
of truth; incidental duplication MAY remain local when extracting it would create
premature coupling. Root causes MUST be fixed rather than masked with
workarounds, and redundant checks SHOULD NOT repeat invariants already enforced
by types, `prop-types`, or an upstream boundary. The project rules for this
principle are in Quality Standards > Defensive Programming and Maintainability.

**Rationale:** speculative abstractions, pass-through wrappers, and redundant
guards add cognitive and maintenance cost without solving a real problem today.
A single source of truth per decision prevents behavioral drift between the npm
package and the standalone bundle.

### XVIII. Contained Changes

A change MUST be limited to the context it was asked to address. Refactoring,
renaming, reformatting, or behavior adjustments outside that context MUST NOT
ride along; each belongs to its own change. For example, splitting an existing
file above 350 lines (Principle IX) or migrating it to TypeScript (Principle VIII)
is a separate change unless the spec includes it. This principle governs the
scope of a change as a whole; Principle VI governs how it is split into atomic
commits, and a change that stays within scope MAY span several commits.

**Rationale:** a change that reaches beyond its stated scope is a change nobody
reviewed on purpose. It hides the intended fix inside unrelated edits, makes the
diff expensive to read, and turns a revert into a choice between losing the fix
and keeping an unrelated regression.

### XIX. Verification Integrity

Automated checks and tests MUST verify real behavior and MUST fail when the
behavior, contract, or guard they cover regresses. A test MUST NOT mock, stub, or
bypass the subject, permission, filter, or boundary contract it claims to prove;
only collaborators outside the subject (such as `@weni/webchat-service`, network
calls, and browser APIs) MAY be mocked. The Jest suite runs on every change and
MUST be deterministic and hermetic: external networks, Weni and VTEX APIs, and
host-page infrastructure MUST be stubbed at the boundary. Suites that
intentionally exercise real dependencies (integration, end-to-end, contract) MAY
reach them only when labeled as such, run in a stage separate from the
per-change suite, and never target production resources. Failing checks, lint
rules (`eslint-disable`), type checks (`@ts-ignore`, `@ts-expect-error`), skipped
tests (`.skip`, `.only`), or the coverage gate MUST NOT be silenced or skipped
without an explicit justification in the code and the PR description.

**Rationale:** a green suite that mocks away the mechanism under test, passes
through regressions, or disables quality gates creates false confidence where
defects hide. Hermetic boundaries keep the per-change suite fast, reproducible,
and independent of external outages.

### XX. Client Trust Boundary

The widget runs inside host storefronts outside the organization's control.
Client-side flags, hidden controls, and `init` options (for example,
`shoppingAssistantDisabled`) MUST be treated as user-experience affordances,
never as authorization enforcement. Unauthorized or cross-tenant data MUST NOT be
fetched to the client to be filtered in memory. Server secrets and private
credentials MUST NOT be imported into client code or exposed through Vite
build-time environment variables, because they ship inside both the npm package
and the UMD bundle. Untrusted values (message text, captions, product data,
host-page data) MUST NOT reach raw HTML sinks (`dangerouslySetInnerHTML`,
`innerHTML`), dynamic code evaluation, or unvalidated `javascript:` or `data:`
URLs without sanitization through `src/utils/sanitizeHtml.js`. Cross-window
`message` listeners MUST validate `event.origin` against an explicit allowlist.
Navigation driven by message content MUST
be restricted to same-origin targets or an explicit allowlist, following
`src/experimental/navigateIfSameDomain.js`. Sensitive tokens and personal data
MUST NOT be exposed in URLs, browser storage other than the keys owned by
`@weni/webchat-service` or the host platform (such as VTEX `orderform`), or
console output. Cross-window message handling is pending an audit against this
principle (see `TODO(MESSAGE_ORIGIN_ALLOWLIST)`).

**Rationale:** anything shipped to or executed in the browser can be inspected
and tampered with by the user or by any script on the host page. Keeping secrets
and access control on the server, sanitizing DOM sinks, and validating origins
and redirects prevent XSS, credential leakage, and open-redirect
vulnerabilities across every storefront that embeds the widget.

## Quality Standards

### Testing

Every feature MUST include unit tests before code review. Components, contexts,
hooks, and adapters or utilities with business or interaction logic MUST be
tested. New test files MUST be colocated with the code they test as
`<name>.test.{js,jsx,ts,tsx}` siblings; the legacy `test/` tree MAY be maintained
but MUST NOT receive tests for new modules. Tests MUST verify user-observable
behavior, rendered async states, accessibility semantics (roles, labels), and
normalized service boundaries through `@testing-library/react` and
`@testing-library/user-event`, not implementation details. Tests MUST NOT be
added only to raise coverage; a test that would still pass after a regression
MUST be fixed or removed (Principle XIX).

- Coverage MUST stay at or above 80% for statements, branches, functions, and
  lines. CI enforces this through `COVERAGE_THRESHOLD` in `unit-tests.yaml`.
- Unit tests MUST NOT depend on external services. Network calls, the
  `@weni/webchat-service` package (`test/__mocks__/@weni/webchat-service.js`),
  `localStorage`, `IntersectionObserver`, and `ResizeObserver` MUST be mocked.
- Happy paths, error paths, and loading, error, and success states of async
  operations MUST be covered.
- Components using `useTranslation` rely on the centralized
  `test/__mocks__/react-i18next.js` mapped in `jest.config.js`, which resolves
  keys from the English locale. Custom translation overrides MUST use an inline
  `jest.mock('react-i18next', ...)` following `src/views/Cart.test.jsx`.

**Rationale:** colocated, behavior-focused tests survive refactors and catch real
regressions. The coverage gate across all four metrics, including functions,
prevents exported code from shipping untested.

### Accessibility & Semantic HTML

Interactive elements MUST be keyboard accessible and MUST have visible focus
states. Form inputs MUST have associated labels. Color MUST NOT be the only means
of conveying information. Images MUST have meaningful `alt` text or `alt=""` when
decorative. Markup MUST use semantic tags (`header`, `nav`, `main`, `section`,
`article`, `aside`, `footer`, `hgroup`) and keep a correct heading hierarchy
instead of nested `div`s. `<section>` SHOULD replace `<div>` for meaningful
grouped content. Interactive elements such as `<button>` MUST contain only
phrasing content (`<span>`), never `<p>` or `<div>`. Elements SHOULD carry
descriptive BEM classes even when unstyled.

**Rationale:** accessibility is a legal requirement in many jurisdictions and
improves usability for every shopper using the widget.

### Performance

Unused dependencies MUST be removed. Heavy computations triggered by frequent
events (typing, scrolling, streaming, viewport resize) MUST be memoized,
throttled, or debounced. Large dynamic lists (message history, product lists)
MUST be paginated, capped, or virtualized, and MUST be keyed by stable domain
identifiers (message or product IDs) rather than array indices. Subscriptions,
timers, observers (`IntersectionObserver`, `ResizeObserver`), global listeners,
and patched globals (such as `history.pushState` in
`src/utils/navigationMonitor.js`) registered by a component or hook MUST be
cleaned up or restored on unmount. Images, icons, and fonts MUST be optimized; SVG icons
MUST be imported through `vite-plugin-svgr`. The bundle-size impact of a new
dependency SHOULD be evaluated before it is added, because the standalone UMD
bundle (with injected CSS) loads on every host page. Initial load SHOULD
prioritize the launcher and above-the-fold content.

**Rationale:** the widget competes with the host storefront for bandwidth and
main-thread time, and it stays mounted across host-page navigations. A lean
bundle and strict lifecycle cleanup protect the customer's page performance,
memory, and conversion.

### Internationalization

User-facing strings MUST NOT be hardcoded; they MUST use `react-i18next`
(`useTranslation` and `t()`). This applies to visible text and to `aria-label`,
`aria-labelledby`, `title`, and `placeholder`. Every new or changed key MUST be
written in English in the Crowdin source file `src/i18n/locales/en.json`, as
declared by `source` in `crowdin.yml`. Files matching the `translation` pattern
(`pt.json`, `es.json`, `ro.json`, and any future locale) are managed by Crowdin
and MUST NOT be created, modified, or deleted by contributors or agents. Error
messages from service layers MAY keep English strings as internal fallbacks and
MUST be translated at the UI layer using i18n keys with `defaultValue`. Dates,
numbers, and currencies MUST be formatted with the user's locale (see
`src/utils/currency.js` and `src/utils/formatters.js`).

**Project exception to the frontend base (localize before merge, locale
parity):** translations are produced after merge. The `Localization automation`
workflow blocks pull requests that touch translation files and, once a PR is
merged into `main`, dispatches a ticket to the Localization team, who deliver the
translations through Crowdin. Locale parity is therefore the Localization team's
responsibility, and untranslated keys fall back to English until then.
Justification: translation quality and terminology are owned by a dedicated team.
Hand-edited translations in feature PRs would be overwritten by Crowdin and would
bypass review.

**Rationale:** externalized strings make translation possible without code
changes, and a single English source keeps the Crowdin pipeline authoritative.
Locale-aware formatting builds trust with international shoppers.

### Defensive Programming

This section applies Principle XVII to guards. Defensive guards (null checks,
fallback branches, runtime assertions) SHOULD only be added when the invalid
state is realistically reachable. In this project that includes host-page data
such as the VTEX order form, the PDP product data, and `localStorage` values
written by the host platform. Guards MUST follow the patterns already
established in the surrounding code.

**Rationale:** unnecessary guards obscure the real logic, while data coming from
arbitrary storefronts is genuinely untrusted and needs guarding at the point it
enters the widget.

### Maintainability

This section applies Principle XVII to shared decisions. Business rules,
placeholders, and shared defaults MUST live in one place: constants in
`src/utils/constants.js`, or a single integration or domain module (for
example, `src/utils/componentStreaming.ts`). Abstractions SHOULD only be created
when a clear pattern repeats across multiple use cases.

**Rationale:** premature abstraction creates coupling worse than the duplication
it removes. Centralize business rules and tolerate incidental duplication.

## Development Workflow

### Local Quality Gate

Before pushing, contributors MUST run the gate in this order and fix every
failure:

1. `npx prettier --write <changed files>` (format first to avoid lint conflicts)
2. `npm run lint -- --fix`, then `npm run lint` with zero errors
3. `npm run typecheck` with zero errors
4. `npm test -- --coverage`, with all four metrics at or above 80%

`npm install` sets `core.hooksPath` to `.githooks` through the `prepare` script;
the `pre-commit` hook runs the localization lock (`scripts/localization-lock.js`).
Git hooks MUST NOT be bypassed with `--no-verify`, except for an urgent hotfix
approved by a code owner. Steps 1–4 are not yet automated by the hook (see
`TODO(PRE_COMMIT_HOOKS)`), and step 3 is not yet run in CI (see
`TODO(TYPECHECK_CI)`).

**Rationale:** running the CI checks locally keeps pull requests green and review
focused on behavior rather than formatting.

### Changelog Maintenance

Because `@weni/webchat-template-react` is a published library, it MUST maintain
`CHANGELOG.md` in Keep a Changelog format (see `TODO(CHANGELOG)`). Every
user-facing change MUST be listed under the correct category (Added, Changed,
Deprecated, Removed, Fixed, Security). Version bumps MUST follow SemVer through
`npm version` (tags without the `v` prefix, as configured in `.npmrc`), and
the changelog entry MUST be part of the release PR.

**Rationale:** a maintained changelog tells integrators what changed and
complements the generated GitHub release notes. SemVer alignment sets
predictable upgrade expectations.

## Governance

This constitution supersedes all other coding practices in the Weni AI Webchat
React project. All contributors MUST comply. Plans MUST pass the Constitution
Check in `.specify/templates/plan-template.md`, and `/speckit.analyze` treats any
conflict with a `MUST` as CRITICAL. Base articles come from
`weni-ai/vtex-cx-engineering-constitutions`: the root constitution prevails over
the frontend base, and the frontend base prevails over this project layer unless
an article states an explicit, justified exception.

**Amendment Process**:
1. Propose changes through a PR that edits `.specify/memory/constitution.md`.
2. Changes require approval from a code owner.
3. Record the version bump and rationale in the Sync Impact Report.
4. Update dependent Speckit templates when principles change.

**Versioning Policy**:
- MAJOR: backward-incompatible principle changes, redefinitions, or removals
- MINOR: new principles or sections, or materially expanded guidance
- PATCH: clarifications, wording improvements, typo fixes

**Compliance Review**:
- Every PR MUST verify alignment with these principles.
- Code reviews MUST check convention compliance.
- Added complexity MUST be justified in the PR description.

**Version**: 3.1.0 | **Ratified**: 2026-02-13 | **Last Amended**: 2026-12-01
