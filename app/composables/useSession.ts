/**
 * The Session's state: its Transcript, prompt and history. What a typed line
 * means is `app/utils/shell.ts`'s to say. See
 * docs/adr/0004-the-site-is-a-terminal-session.md.
 */
import type { SessionOutput } from '~/utils/shell'
import { complete, interpret, rolePath, tour } from '~/utils/shell'

export interface SessionEntry {
  id: number
  cmd: string
  /** null while the machine is still thinking. */
  output: SessionOutput | null
  roleName: string
  /** Run by hand, so it prints a line at a time. Seeded entries do not. */
  animate: boolean
}

/**
 * A terminal's scrollback is finite and so is this one. Without a cap the DOM
 * grows without bound as a visitor works through the commands.
 */
const SCROLLBACK = 14

export function useSession(roleSlugs: string[]) {
  let nextId = 0

  function seed(): SessionEntry[] {
    return tour.map(({ cmd, output }) => ({
      id: nextId++,
      cmd,
      output,
      roleName: '',
      animate: false,
    }))
  }

  const entries = ref<SessionEntry[]>(seed())
  const trimmed = ref(0)

  const input = ref('')
  const history = ref<string[]>([])
  const historyIndex = ref(-1)

  const enquiry = useEnquiry()
  const theme = useTheme()
  const i18n = useNuxtApp().$i18n

  function read(line: string) {
    return interpret(line, { roleSlugs, localeCodes: i18n.localeCodes.value })
  }

  function nextLocale() {
    const codes = i18n.localeCodes.value
    return codes[(codes.indexOf(i18n.locale.value) + 1) % codes.length]!
  }

  /**
   * Follow the output to the foot of the document. The print cascade animates
   * opacity and transform only, so a block occupies its full height the moment
   * it renders — one scroll lands correctly and there is nothing to chase.
   */
  function scrollToEnd() {
    window.scrollTo({
      top: document.body.scrollHeight,
      behavior: scrollBehavior(),
    })
  }

  /**
   * Follow a block that has just printed: to the foot of the page, unless the
   * block is taller than the window, when the foot would leave the Visitor at
   * its end and they would have to scroll back up to find where it starts.
   * Found by the `data-entry` Terminal stamps on each block; with none
   * rendered, there is only the foot to go to.
   */
  function scrollToPrinted(id: number) {
    const block = document.querySelector(`[data-entry="${id}"]`)
    const foot = document.body.scrollHeight - window.innerHeight
    if (block && window.scrollY + block.getBoundingClientRect().top < foot) {
      block.scrollIntoView({
        block: 'start',
        behavior: scrollBehavior(),
      })
      return
    }
    scrollToEnd()
  }

  /** Back to the transcript as it loaded. A reset is not an animation. */
  function reset() {
    entries.value = seed()
    trimmed.value = 0
    history.value = []
    historyIndex.value = -1
    input.value = ''
    enquiry.clear()

    nextTick(() => window.scrollTo({ top: 0, behavior: 'auto' }))
  }

  function clear() {
    entries.value = []
    trimmed.value = 0

    nextTick(() => window.scrollTo({ top: 0, behavior: 'auto' }))
  }

  function exec(raw: string) {
    const typed = raw.trim()
    if (!typed)
      return

    const reading = read(typed)

    // A reset leaves no trace of itself, or ↑ would recall the word "reset"
    // into a prompt that is supposed to look untouched.
    if (reading.kind === 'reset') {
      reset()
      return
    }

    history.value.unshift(typed)
    historyIndex.value = -1
    input.value = ''

    if (reading.kind === 'clear') {
      clear()
      return
    }

    if (reading.kind === 'theme') {
      if (reading.choice === 'toggle')
        theme.toggle()
      else
        theme.set(reading.choice)
      return
    }

    if (reading.kind === 'lang') {
      i18n.setLocale(reading.locale === 'next'
        ? nextLocale()
        : reading.locale)
      return
    }

    const { output, roleName, think } = reading

    // The Enquiry form is a singleton. A second copy would be a second form
    // bound to the same state, so typing into one would fill the other.
    if (output === 'contact') {
      entries.value = entries.value.filter(
        existing => existing.output !== 'contact',
      )
      enquiry.open()
    }

    // The echo is instant — the visitor typed it, the machine did not produce it.
    const id = nextId++
    entries.value.push({
      id,
      cmd: typed,
      output: null,
      roleName,
      animate: true,
    })

    const overflow = entries.value.length - SCROLLBACK
    if (overflow > 0) {
      entries.value.splice(0, overflow)
      trimmed.value += overflow
    }

    // Twice: once so the blinking cursor is visible while the machine works,
    // and once when the block itself has landed.
    nextTick(scrollToEnd)

    window.setTimeout(
      () => {
        // Mutate through the array, never through the object that was pushed:
        // a ref hands the template a reactive proxy of each entry, and writing
        // to the raw object behind it notifies nothing.
        const target = entries.value.find(existing => existing.id === id)
        if (!target)
          return

        target.output = output
        nextTick(() => scrollToPrinted(id))
      },
      prefersReducedMotion()
        ? 0
        : think,
    )
  }

  function openRole(slug: string) {
    exec(rolePath(slug))
  }

  /** A Role path naming no Role is not recognised: its answer is that there is no such Role. */
  function recognises(line: string) {
    const reading = read(line)
    return reading.kind !== 'print' || reading.found
  }

  const completion = computed(() => complete(input.value, { roleSlugs }))

  function recall(offset: number) {
    const next = historyIndex.value + offset
    if (next < -1 || next >= history.value.length)
      return

    historyIndex.value = next
    input.value = next === -1
      ? ''
      : history.value[next]!
  }

  return {
    entries,
    trimmed,
    scrollback: SCROLLBACK,
    input,
    exec,
    openRole,
    recognises,
    completion,
    recall,
    enquiry,
  }
}
