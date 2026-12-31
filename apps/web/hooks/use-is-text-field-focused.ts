import { useEffect, useState } from 'react'

const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'image',
  'radio',
  'range',
  'reset',
  'submit'
])

function isTextField(target: EventTarget | null): boolean {
  if (target instanceof HTMLTextAreaElement) return !target.readOnly
  if (target instanceof HTMLInputElement) return !target.readOnly && !NON_TEXT_INPUT_TYPES.has(target.type)
  return target instanceof HTMLElement && target.isContentEditable
}

// True while the user is typing somewhere on the page, when a phone's keyboard is up.
export function useIsTextFieldFocused(): boolean {
  const [isFocused, setIsFocused] = useState(false)

  useEffect(() => {
    const handleFocusIn = (event: FocusEvent) => setIsFocused(isTextField(event.target))
    const handleFocusOut = (event: FocusEvent) => setIsFocused(isTextField(event.relatedTarget))

    document.addEventListener('focusin', handleFocusIn)
    document.addEventListener('focusout', handleFocusOut)
    return () => {
      document.removeEventListener('focusin', handleFocusIn)
      document.removeEventListener('focusout', handleFocusOut)
    }
  }, [])

  return isFocused
}
