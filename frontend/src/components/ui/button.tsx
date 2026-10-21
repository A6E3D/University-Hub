import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// University Hub buttons (docs/team-plan.md §6): ink border, 4px radius.
// default/outline/secondary/destructive are CTAs (DM Mono, uppercase);
// ghost/link are for nav and inline actions (Archivo, sentence case).
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-sm border-2 border-foreground whitespace-nowrap transition-[background-color,color,box-shadow,transform] outline-none select-none focus-visible:ring-3 focus-visible:ring-ring active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary font-mono text-[13px] tracking-wide text-primary-foreground uppercase hover:bg-primary/85",
        outline:
          "bg-card font-mono text-[13px] tracking-wide text-foreground uppercase hover:bg-brand-yellow hover:text-ink aria-expanded:bg-brand-yellow aria-expanded:text-ink",
        secondary:
          "bg-brand-yellow font-mono text-[13px] tracking-wide text-ink uppercase hover:bg-brand-yellow/80",
        ghost:
          "border-transparent font-sans text-[15px] font-medium hover:bg-accent hover:text-accent-foreground aria-expanded:bg-accent aria-expanded:text-accent-foreground",
        destructive:
          "bg-destructive font-mono text-[13px] tracking-wide text-cream uppercase hover:bg-destructive/85 focus-visible:ring-destructive/30",
        link: "border-transparent font-sans text-[15px] text-foreground underline underline-offset-2 hover:text-brand-magenta",
      },
      size: {
        default:
          "h-10 gap-2 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "h-6 gap-1 px-2 text-[11px] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 px-3 text-xs has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        lg: "h-12 gap-2 px-5 has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4",
        icon: "size-10",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
