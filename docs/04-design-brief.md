# 04 — Design Brief Doc

## 1. Direction
CLI only. Output is a colored-emoji verdict line (🟢/🟡/🔴), a reasons list, and a notes list, plus a
standing "not financial advice" footer.

## 2. Tokens — where they live
N/A (no visual design system). Verdict icons mapped in `src/cli.ts`.

## 3. Components
Verdict block: level + address; "Reasons:" bullets; "Notes:" bullets (e.g. honeypot not checked).

## 4. Layout
Plain terminal text.

## 5. Accessibility (measured)
Emoji is paired with the word (SAFE/CAUTION/DANGER) — not color-only.

## 6. Copy voice
Blunt, honest: "heuristic risk signals — not financial advice".

## 7. Known debt and where it should go
No web UI yet; no full honeypot simulation; selector scan is a heuristic. All noted in the README.

## 8. Links
`03-app-flow.md`, `01-product-requirement.md`
