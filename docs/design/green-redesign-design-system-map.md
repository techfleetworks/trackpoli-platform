# Green redesign → TrackPoli design-system conformance map

Purpose: guarantee the public, responsive web app is **visually and structurally consistent** — every screen
built from the same shared elements and the one colour home, never re-invented per screen. This maps the
green redesign (the prototype + Figma frames) to the design system, so the screens in issues #97/#98 are
*implemented* on shared primitives and tokens rather than reproducing the prototype's bespoke CSS.

## The one mechanical guarantee (already in place)

For any screen **implemented as code**, consistency is enforced automatically by `check:design-system`
(`scripts/check-design-system.mjs`, a required gate). On changed feature code (outside `src/components/ui/`)
it blocks: **raw HTML controls** (use the primitives), **new per-screen CSS Modules**, and **any colour
literal outside `src/styles/tokens.css`**. So implemented code *cannot* drift into bespoke styling or
off-palette colour without failing CI. The honest limit: the **prototype** (`public/prototypes/…`) is not in
`src/`, so it is not gated — it is a visual spec only, and its hand-rolled CSS must be dropped when the screen
is built for real.

## The shared vocabulary (source of truth)

- **Colour / type / shape:** `src/styles/tokens.css` only. Bold Pines palette primitives are the sole hex
  values; everything else reads semantic roles (`bg-background`, `text-foreground`, `bg-primary`,
  `text-primary-foreground`, `bg-secondary`, `text-muted-foreground`, `border-input`, `ring`, `--scrim`) and
  the type scale (`--text-*`, `--md-*`; Mulish headings / Figtree body). Dark mode is a value swap via `.dark`.
- **Primitives:** `src/components/ui/` — `button`, `input`, `label`, `card`, `tabs`, `sheet`, `dialog`,
  `select`, `checkbox`, `switch`, `status-tag`, `table`, `dropdown-menu`, `hover-card`, `alert`, `snackbar`,
  `toast`, `states` (Empty/Loading/Error), `form-field`, `password-field`, `otp-field`, `confirm-dialog`,
  `error-boundary`, `Icon`. Public-app chrome: `src/features/public/BottomNav.tsx`.

## Screen-by-screen map

| Green screen | Reuse these design-system elements | Net-new work on the SHARED library (not per-screen) |
|---|---|---|
| **Party Directory** (shipped) | `Button`, `Input`, `BottomNav`, semantic tokens | — already on the system. One drift to fix: see §Drift #1 |
| **Filter & sort sheet** | `Sheet` (+ overlay/`--scrim`), `Select` (state/level), `Checkbox`/radio group (registration), `Button` (Apply/Reset) | **`Sheet` needs a `side="bottom"` variant** — today it only supports `left`/`right` (nav drawer). Add it once, to the primitive. |
| **Filtered results** | same as Directory (`PartyCard` rows, result count) | — |
| **Party Profile — Overview / Leadership / Record** | `Tabs` (Radix; role=tablist/tab/tabpanel, roving focus), `Card` (sections), `StatusTag`, `Table` (record), `Icon` | Extend `StatusTag` with the public party/record statuses: see §Drift #2 |
| **Statements — See all** | `Card` (statement rows), `StatusTag` (source state), `Button` | same `StatusTag` extension |
| **Compare — pick a party** | `Input`/search, `PartyCard` or a list row, `Button` | — |
| **Compare — side by side** | `Table` or a two-column `Card` layout, `StatusTag` | — reuse; do not hand-roll a comparison grid with raw CSS |

## Drift to resolve for consistency

1. **Party chips are bespoke, not `StatusTag`.** The shipped `PartyCard.tsx` renders its "Registered" /
   "INEC verified" / "Update pending" chips as inline `<span>`s with ad-hoc classes, while the admin app uses
   the shared `StatusTag` primitive. For one consistent chip across the app, **extend `StatusTag`** with the
   public party/registration + source-status variants (its own code already anticipates this: *"the Phase 2
   record/workflow statuses extend this component when their screens land"*) and switch `PartyCard` to it.
   This is the single consistency fix in already-shipped code.
2. **`Sheet` is side-only.** Add `side="bottom"` to the shared `Sheet` so the Filter & sort sheet is the same
   primitive as the nav drawer (focus trap, Escape/overlay dismiss, `--scrim`), not a new bottom-sheet.
3. **Prototype palette ≠ tokens.** The prototype's custom CSS variables and colours must be dropped; the
   implementation reads only `tokens.css` semantic roles (the gate enforces this).

## The rule for #97/#98 (build contract)

Each green screen is implemented by **composing the primitives above + tokens**; any genuinely new UI element
is added to `src/components/ui/` (shared, tested, gated) **once**, never as per-screen CSS. New primitives
needed by the full redesign are small and known: a **bottom `Sheet`** and the **`StatusTag` status extension**.
Everything else already exists. `check:design-system` + the a11y gate then prove conformance on every PR.
