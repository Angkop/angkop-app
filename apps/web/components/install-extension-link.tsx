import { ExternalLink } from 'lucide-react'
import { buttonVariants, type ButtonProps } from '@/components/ui/button'
import { EXTENSION_STORE_URL } from '@/constants/site'

export function InstallExtensionLink({
  variant = 'outline',
  className
}: {
  variant?: ButtonProps['variant']
  className?: string
}) {
  return (
    <a
      href={EXTENSION_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonVariants({ variant, className })}
    >
      Install Extension
      <ExternalLink className="size-4" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}
