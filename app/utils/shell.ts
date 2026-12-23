import type { ThemeChoice } from '#shared/theme'

export interface SessionCommand {
  /** The canonical spelling, as it is echoed and as the palette lists it. */
  cmd: string
  output: CommandOutput
  /**
   * How long the machine appears to spend on it. A constant delay is the tell
   * that there is no machine behind the prompt: a built-in answers instantly,
   * and opening a mail client takes longer than reading a file.
   */
  think: number
}

interface Spelled {
  cmd: string
  /** What a Visitor is likely to type instead of the canonical spelling. */
  aliases: readonly string[]
}

interface CommandRow extends Spelled {
  output: string
  think: number
  /** Whether the Transcript holds it when the page loads. */
  tour: boolean
}

/** Holds each row to the Output it is filed under, which a plain `satisfies` cannot do. */
function commandTable<const Table extends { [Output in keyof Table]: CommandRow & { output: Output } }>(table: Table) {
  return table
}

/** In the order Help, the Command palette and the tour print them. */
export const COMMANDS = commandTable({
  whoami: {
    output: 'whoami',
    cmd: 'whoami',
    aliases: ['me'],
    think: 260,
    tour: true,
  },
  background: {
    output: 'background',
    cmd: 'cat ~/about',
    aliases: ['about'],
    think: 440,
    tour: false,
  },
  experience: {
    output: 'experience',
    cmd: 'ls ~/experience',
    aliases: ['experience', 'work', 'ls'],
    think: 380,
    tour: true,
  },
  recommendations: {
    output: 'recommendations',
    cmd: 'cat ~/recommendations',
    aliases: ['recommendations', 'rec'],
    think: 540,
    tour: true,
  },
  contact: {
    output: 'contact',
    cmd: 'mail pavel',
    aliases: ['contact', 'mail', 'email'],
    think: 660,
    tour: true,
  },
  colophon: {
    output: 'colophon',
    cmd: 'cat ~/colophon',
    aliases: ['colophon', 'source'],
    think: 480,
    tour: true,
  },
  help: {
    output: 'help',
    cmd: 'help',
    aliases: ['?', 'man'],
    think: 180,
    tour: false,
  },
})

/** What a listed Command prints. Role detail and Unknown are not run by name. */
export type CommandOutput = keyof typeof COMMANDS

export type SessionOutput = CommandOutput | 'role-detail' | 'unknown'

export type Alias = typeof COMMANDS[CommandOutput]['aliases'][number]

export const commands: SessionCommand[] = Object.values(COMMANDS)

export const tour: SessionCommand[] = Object.values(COMMANDS).filter(command => command.tour)

export interface MetaCommand {
  cmd: 'reset' | 'clear' | 'theme' | 'lang'
}

export const metaCommands: (MetaCommand & Spelled)[] = [
  {
    cmd: 'reset',
    aliases: ['restart'],
  },
  { cmd: 'clear', aliases: [] },
  { cmd: 'theme', aliases: [] },
  { cmd: 'lang', aliases: [] },
]

/**
 * A Map, as `THEME_SPELLINGS` is, because a plain object answers to
 * `constructor` and `__proto__`, which a Visitor can type.
 */
const CANONICAL = new Map([
  ...Object.values(COMMANDS),
  ...metaCommands,
]
  .flatMap(({ cmd, aliases }: Spelled) => aliases.map(alias => [alias, cmd] as const)))

/**
 * `theme` on its own toggles; with a flag it sets that choice. Without the
 * flag, `theme dark` and `dark` read the way a Visitor would say them.
 */
const THEME_SPELLINGS = new Map<string, ThemeChoice | 'toggle'>([
  ['theme', 'toggle'],
  ['theme --light', 'light'],
  ['theme --dark', 'dark'],
  ['theme --system', 'system'],
  ['theme dark', 'dark'],
  ['theme light', 'light'],
  ['dark', 'dark'],
  ['light', 'light'],
])

const ROLE_DIRECTORY = 'cat ~/experience/'

const THINK_ROLE = 480

/** A command that does not exist still has to be looked for. */
const THINK_UNKNOWN = 300

/** @example rolePath('kiln-and-ash') // 'cat ~/experience/kiln-and-ash' */
export function rolePath(slug: string) {
  return ROLE_DIRECTORY + slug
}

export type SettingChange<Locale extends string>
  = | { kind: 'theme', choice: ThemeChoice | 'toggle' }
    | { kind: 'lang', locale: Locale | 'next' }

export type Interpretation<Locale extends string>
  = | { kind: 'reset' }
    | { kind: 'clear' }
    | SettingChange<Locale>
    | {
      kind: 'print'
      output: SessionOutput
      /**
       * The Role a `role-detail` line asked for: its slug, or, where no Role has
       * that slug, the name as typed so Role detail can say what it could not
       * find. Empty for every other Output.
       */
      roleName: string
      think: number
      /** False when the answer is that there is no such Command, or no such Role. */
      found: boolean
    }

/** @example interpret('dark', { roleSlugs: [], localeCodes: [] }) // { kind: 'theme', choice: 'dark' } */
export function interpret<Locale extends string>(
  line: string,
  { roleSlugs, localeCodes }: { roleSlugs: readonly string[], localeCodes: readonly Locale[] },
): Interpretation<Locale> {
  const typed = line.trim()
  const lowered = typed.toLowerCase()
  const normalised = CANONICAL.get(lowered) ?? lowered

  if (normalised === 'reset' || normalised === 'clear')
    return { kind: normalised }

  const choice = THEME_SPELLINGS.get(normalised)
  if (choice)
    return { kind: 'theme', choice }

  if (normalised === 'lang')
    return { kind: 'lang', locale: 'next' }
  const locale = localeCodes.find(code => normalised === `lang ${code}`)
  if (locale)
    return { kind: 'lang', locale }

  // A right Command with a wrong name gets Role detail's answer, not `unknown`:
  // the Visitor needs a different name, not a different Command.
  if (normalised.startsWith(ROLE_DIRECTORY)) {
    const slug = roleSlugs.find(slug => normalised === rolePath(slug))
    return {
      kind: 'print',
      output: 'role-detail',
      roleName: slug ?? typed.slice(ROLE_DIRECTORY.length),
      think: THINK_ROLE,
      found: slug !== undefined,
    }
  }

  const command = commands.find(({ cmd }) => cmd === normalised)
  return {
    kind: 'print',
    output: command?.output ?? 'unknown',
    roleName: '',
    think: command?.think ?? THINK_UNKNOWN,
    found: command !== undefined,
  }
}

/**
 * Undefined when Tab would change nothing, so the key can be handed back to
 * the browser.
 *
 * @example complete('reco', { roleSlugs: [] }) // 'recommendations'
 */
export function complete(input: string, { roleSlugs }: { roleSlugs: readonly string[] }) {
  const typed = input.trim().toLowerCase()
  if (!typed)
    return undefined

  // Canonical spellings first, so a completion teaches them over a shortcut.
  const pool = [
    ...commands.map(({ cmd }) => cmd),
    ...roleSlugs.map(rolePath),
    ...metaCommands.map(({ cmd }) => cmd),
    ...CANONICAL.keys(),
    ...[
      ...THEME_SPELLINGS.keys(),
    ].filter(spelling => !spelling.includes(' ')),
  ]

  const hit = pool.find(spelling => spelling.startsWith(typed))
  return hit === input
    ? undefined
    : hit
}
