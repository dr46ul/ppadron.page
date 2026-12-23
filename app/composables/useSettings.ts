import type { SettingChange } from '~/utils/shell'

/**
 * What the Visitor can change about the page itself, its theme and its Locale:
 * written directly by the Command palette, and through `change` by a typed line.
 */
export function useSettings() {
  const { choice, set, toggle } = useTheme()
  const i18n = useNuxtApp().$i18n

  const theme = computed({
    get: () => choice.value,
    set,
  })

  /** Choosing a Locale goes to its URL, so the page a Visitor shares is the language they read. */
  const locale = computed({
    get: () => i18n.locale.value,
    set: i18n.setLocale,
  })

  const localeCodes = i18n.localeCodes.value

  function nextLocale() {
    return localeCodes[(localeCodes.indexOf(locale.value) + 1) % localeCodes.length]!
  }

  function change(setting: SettingChange<typeof locale.value>) {
    if (setting.kind === 'lang') {
      locale.value = setting.locale === 'next'
        ? nextLocale()
        : setting.locale
      return
    }

    if (setting.choice === 'toggle')
      toggle()
    else
      set(setting.choice)
  }

  return {
    theme,
    locale,
    localeCodes,
    change,
  }
}
