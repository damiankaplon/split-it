# Building with SplitIt!

SplitIt! is a shared-expense and personal-expense app. Its look ("Lumen"): a frost-blue page, lit white surfaces, one Ion-blue primary action, generous rounding.

## Setup

No provider or theme wrapper is needed. Load `components/bundle.css` and `components/bundle.js`, then take components from `window.SplitIt`. The page background, base text size (14px) and font come from the stylesheet's `body` rule. A dark palette exists under `data-theme="dark"`, but it is a draft the app does not ship: design light unless asked.

## Styling

Style your own layout with Tailwind utility classes that use role names, never hex values or Tailwind palette colours. Only classes already in `components/bundle.css` exist.

| Need | Classes |
|---|---|
| Surfaces | `bg-background`, `bg-card`, `bg-surface-2`, `bg-muted`, `bg-accent` |
| Text | `text-foreground`, `text-muted-foreground`, `text-accent-foreground`, `text-destructive` |
| Money | `text-owe` (you owe: orange, never red), `text-owed` (owed to you: blue) |
| Dark balance hero | `hero-panel` with `text-hero-foreground`, `text-hero-muted`, `text-hero-credit`, `text-hero-debt` |
| Lines | `border`, `divide-y`, `border-line-strong` |
| Type | `font-sans` (Geist, default), `font-display` (Sora: headings and big amounts), `font-mono` (amounts in lists), `tabular-nums` |
| Shape and depth | `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-2xl`, `rounded-full`, `shadow-card`, `shadow-pop` |
| Layout | `flex`, `grid`, `gap-3`, `p-6`, `max-w-md`, with `sm:` and `md:` variants |

In your own CSS use the variables, for example `var(--primary)` or `var(--radius)`.

## Rules

- One `Button variant="default"` per view. `variant="ai"` is only for AI features.
- Compose compound components from their parts (`CardHeader`, `DialogContent`, `TabsList` and so on); they are all on `window.SplitIt`.
- Amounts carry their currency, and different currencies are never summed.
- Use `LogoMark` and `Wordmark` for the brand. Do not redraw them.

## Where to look

`components/bundle.css` and `tokens.json` for styles, `components/<Name>/README.md` for each component's parts, `components/index.d.ts` for props.

## Example

```jsx
const {Card, CardHeader, CardTitle, CardDescription, CardContent, Button} = window.SplitIt

<Card className="max-w-sm">
  <CardHeader>
    <CardTitle>Lisbon trip</CardTitle>
    <CardDescription>4 members · EUR</CardDescription>
  </CardHeader>
  <CardContent className="flex flex-col gap-3">
    <span className="font-display text-3xl font-semibold text-owed tabular-nums">€128.40</span>
    <Button>Add expense</Button>
  </CardContent>
</Card>
```
