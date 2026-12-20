// The extension has no build step, so its strings live here as plain objects. The content scripts
// follow the <html lang> of the Angkop listing page they run on, and remember it for the popup.
const ANGKOP_DEFAULT_LOCALE = 'en'
const ANGKOP_LOCALE_STORAGE_KEY = 'angkopLocale'

const ANGKOP_MESSAGES = {
  en: {
    overlayTitle: 'Angkop Match Score',
    strongMatch: 'Strong Match',
    partialMatch: 'Partial Match',
    weakMatch: 'Weak Match',
    saveJob: 'Save Job',
    dismissJob: 'Dismiss Job',
    popupBeforeDemo: 'Visit a supported job listing page, or the local demo listing at',
    popupAfterDemo: ', to see your match score overlay.'
  },
  fil: {
    overlayTitle: 'Match Score ng Angkop',
    strongMatch: 'Malakas na Match',
    partialMatch: 'Bahagyang Match',
    weakMatch: 'Mahinang Match',
    saveJob: 'I-save ang Trabaho',
    dismissJob: 'I-dismiss ang Trabaho',
    popupBeforeDemo: 'Pumunta sa isang suportadong job listing, o sa lokal na demo listing sa',
    popupAfterDemo: ', para makita ang overlay ng match score mo.'
  }
}

function angkopResolveLocale(value) {
  const language = typeof value === 'string' ? value.toLowerCase().split('-')[0] : ''
  return Object.hasOwn(ANGKOP_MESSAGES, language) ? language : ANGKOP_DEFAULT_LOCALE
}

// A key missing from a translation falls back to English, and never shows the raw key.
function angkopTranslate(locale, key) {
  const messages = ANGKOP_MESSAGES[angkopResolveLocale(locale)]
  if (Object.hasOwn(messages, key)) return messages[key]
  return ANGKOP_MESSAGES[ANGKOP_DEFAULT_LOCALE][key] ?? ''
}

globalThis.ANGKOP_LOCALE_STORAGE_KEY = ANGKOP_LOCALE_STORAGE_KEY
globalThis.angkopResolveLocale = angkopResolveLocale
globalThis.angkopTranslate = angkopTranslate
