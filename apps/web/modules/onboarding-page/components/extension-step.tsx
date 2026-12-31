import { InstallExtensionLink } from '@/components/install-extension-link'
import { Card } from '@/components/ui/card'
import { StepSection } from './step-section'

// The refresh matters: Chrome doesn't run a new extension in tabs that were already open, so it
// can't pick up the user's sign-in until an Angkop page loads again. This is the first step so
// that refreshing loses nothing.
const INSTALL_STEPS = [
  'Open the Chrome Web Store with the button below.',
  'Select Add to Chrome, then Add extension.',
  'Come back to this tab and refresh it before filling in your profile. This connects the extension to your account.'
]

export function ExtensionStep() {
  return (
    <StepSection
      title="Get the Chrome extension"
      description="Optional. See your match score on job pages at Greenhouse, Lever, Ashby and Workable, and save those jobs to your Applications."
    >
      <Card className="hidden flex-col items-start gap-5 p-5 md:flex">
        <ol className="flex flex-col gap-3">
          {INSTALL_STEPS.map((instruction, index) => (
            <li key={instruction} className="flex items-start gap-3 text-sm text-foreground">
              <span
                aria-hidden="true"
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary"
              >
                {index + 1}
              </span>
              <span className="pt-0.5">{instruction}</span>
            </li>
          ))}
        </ol>
        <InstallExtensionLink />
      </Card>

      <Card className="p-5 text-sm text-foreground md:hidden">
        The extension works in Chrome on a computer. You can continue setting up your profile here.
      </Card>

      <p className="text-sm text-muted-foreground">
        Not now? Select Continue. Angkop works without the extension.
      </p>
    </StepSection>
  )
}
