/**
 * The Transcript, the prompt and its history. What a typed line means is
 * `app/utils/shell.ts`'s to say. See
 * docs/adr/0004-the-site-is-a-terminal-session.md.
 */
import type { Following } from '~/composables/useFollowing'
import type { SessionOutput, SettingChange } from '~/utils/shell'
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

export interface SessionOptions<Locale extends string> {
  roleSlugs: readonly string[]
  localeCodes: readonly Locale[]
  /** Takes a line that changes how the Session is shown, not the Transcript. */
  changeSetting: (setting: SettingChange<Locale>) => void
  following: Following
}

export function useSession<Locale extends string>(
  { roleSlugs, localeCodes, changeSetting, following }: SessionOptions<Locale>,
) {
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

  function read(line: string) {
    return interpret(line, { roleSlugs, localeCodes })
  }

  /** Back to the transcript as it loaded. */
  function reset() {
    entries.value = seed()
    trimmed.value = 0
    history.value = []
    historyIndex.value = -1
    input.value = ''
    enquiry.clear()

    following.toTop()
  }

  function clear() {
    entries.value = []
    trimmed.value = 0

    following.toTop()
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

    if (reading.kind !== 'print') {
      changeSetting(reading)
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
    following.toFoot()

    window.setTimeout(
      () => {
        // Mutate through the array, never through the object that was pushed:
        // a ref hands the template a reactive proxy of each entry, and writing
        // to the raw object behind it notifies nothing.
        const target = entries.value.find(existing => existing.id === id)
        if (!target)
          return

        target.output = output
        following.toPrinted(id)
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
