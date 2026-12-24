export function TagDot({color}: {color: string | null | undefined}) {
  return (
    <span
      aria-hidden
      className="size-2 shrink-0 rounded-full"
      style={{backgroundColor: color ?? 'var(--muted-foreground)'}}
    />
  )
}
