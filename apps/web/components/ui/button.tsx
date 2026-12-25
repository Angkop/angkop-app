import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'relative inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-semibold transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:opacity-80',
        outline: 'border border-primary bg-transparent text-primary hover:bg-accent',
        secondary: 'bg-secondary text-secondary-foreground hover:opacity-80',
        ghost: 'text-foreground hover:bg-muted',
        destructive: 'bg-destructive text-white hover:opacity-80',
        // A pill that toggles: pass aria-pressed to mark it selected.
        chip: 'rounded-full border border-border bg-transparent font-medium text-muted-foreground hover:border-foreground/30 hover:text-foreground aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:text-primary-foreground'
      },
      size: {
        default: 'h-9 px-[25px] py-2',
        sm: 'touch-target h-8 px-4 text-xs',
        lg: 'h-[42px] px-[25px] text-md',
        chip: 'touch-target h-7 px-2.5 py-1 text-xs',
        icon: 'touch-target h-9 w-9',
        'icon-sm': 'touch-target h-7 w-7'
      }
    },
    defaultVariants: {
      variant: 'default',
      size: 'default'
    }
  }
)

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    ref?: React.Ref<HTMLButtonElement>
    // While true the button is disabled and a spinner replaces its label, so a pressed
    // action can't be fired twice. The label stays laid out (transparent, so it keeps the width and the accessible name).
    isLoading?: boolean
  }

// `ref` is destructured as a plain prop (React 19 no longer needs forwardRef for this) so
// Radix's TooltipTrigger/DialogTrigger `asChild` can attach its own ref to the real <button>.
export function Button({ className, variant, size, ref, isLoading = false, disabled, children, ...props }: ButtonProps) {
  return (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...props}
    >
      {isLoading ? (
        <>
          <span className="inline-flex items-center gap-2 opacity-0">{children}</span>
          <span className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          </span>
        </>
      ) : (
        children
      )}
    </button>
  )
}
