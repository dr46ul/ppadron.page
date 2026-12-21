import type { Scheme, ThemeChoice } from '#shared/theme'
import { SCHEMES, THEME_STORAGE_KEY, THEMES } from '#shared/theme'

/**
 * What the Visitor chose to have the Session printed in, and the one way to
 * change it. The head script has already painted a saved choice, so mounting
 * only learns which one it was. See docs/adr/0011-a-terminal-and-a-teletype.md.
 */
export function useTheme() {
  const choice = useState<ThemeChoice>('theme', () => 'system')

  // Not before mount: the prerendered HTML cannot know the choice, and
  // hydration has to match it.
  onMounted(() => {
    choice.value = applied() ?? 'system'
  })

  function set(next: ThemeChoice) {
    choice.value = next

    if (next === 'system') {
      delete html().dataset.theme
      forget()
      return
    }

    html().dataset.theme = THEMES[next]
    keep(next)
  }

  // Asked of the page each time: a remembered scheme goes stale when the
  // system changes under an open page.
  function toggle() {
    const showing = applied() ?? systemScheme()

    set(showing === 'dark'
      ? 'light'
      : 'dark')
  }

  return {
    choice: readonly(choice),
    set,
    toggle,
  }
}

function html() {
  return document.documentElement
}

/** The theme the page was told to print in, or nothing when it follows the system. */
function applied(): Scheme | undefined {
  return SCHEMES.find(scheme => THEMES[scheme] === html().dataset.theme)
}

function systemScheme(): Scheme {
  return window.matchMedia('(prefers-color-scheme: light)').matches
    ? 'light'
    : 'dark'
}

// A Visitor whose storage is blocked still gets the theme for this visit.
function keep(scheme: Scheme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, THEMES[scheme])
  }
  catch {}
}

function forget() {
  try {
    localStorage.removeItem(THEME_STORAGE_KEY)
  }
  catch {}
}
