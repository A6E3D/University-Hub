import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// University Hub status pills (docs/team-plan.md §6): DM Mono, uppercase,
// 1.5px ink border. The colour variants carry meaning - use them
// consistently: mint = live / low / success, pink = upcoming / events,
// orange = incidents, yellow = selected / medium, red = high, lavender = info.
const badgeVariants = cva(
  "group/badge inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border-[1.5px] border-foreground px-2.5 font-mono text-[11px] whitespace-nowrap uppercase transition-all focus-visible:ring-[3px] focus-visible:ring-ring has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-card text-foreground [a]:hover:bg-accent",
        secondary: "bg-foreground text-background [a]:hover:bg-foreground/85",
        destructive: "bg-destructive text-cream [a]:hover:bg-destructive/85",
        outline: "bg-transparent text-foreground [a]:hover:bg-accent",
        ghost: "border-transparent hover:bg-accent",
        link: "border-transparent text-foreground underline underline-offset-2 hover:text-brand-magenta",
        mint: "bg-brand-mint text-ink",
        pink: "bg-brand-pink text-ink",
        orange: "bg-brand-orange text-ink",
        yellow: "bg-brand-yellow text-ink",
        red: "bg-brand-red text-ink",
        lavender: "bg-brand-lavender text-ink",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
