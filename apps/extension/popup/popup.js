// Intentionally minimal — the popup is informational only for this MVP. It shows its text in
// the language last seen on an Angkop listing page, and in English until then.
function renderPopup(locale) {
  document.documentElement.lang = locale
  document.getElementById('popup-before-demo').textContent = angkopTranslate(locale, 'popupBeforeDemo')
  document.getElementById('popup-after-demo').textContent = angkopTranslate(locale, 'popupAfterDemo')
}

renderPopup(angkopResolveLocale(undefined))
chrome.storage?.local
  .get(ANGKOP_LOCALE_STORAGE_KEY)
  .then((stored) => renderPopup(angkopResolveLocale(stored[ANGKOP_LOCALE_STORAGE_KEY])))
  .catch(() => {
    // keep the English text already rendered
  })
