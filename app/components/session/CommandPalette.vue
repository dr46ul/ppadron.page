<script lang="ts" setup>
/**
 * Every Command and meta command, opened by ⌘K / Ctrl+K or by whoever holds
 * `open`. The Prompt bar shows none of them, so each is printed beside what it
 * does, for a Visitor who does not know `help` exists.
 */
import type { ThemeChoice } from '#shared/theme'
import type { MetaCommand, SessionCommand } from '~/utils/shell'
import { THEME_CHOICES } from '#shared/theme'
import { useCommandLabel } from '~/composables/useCommandLabel'

const props = defineProps<{
  commands: SessionCommand[]
  metaCommands: MetaCommand[]
  /** Whether the session would run what was typed, listed here or not. */
  recognises: (typed: string) => boolean
}>()

const emit = defineEmits<{
  run: [cmd: string]
}>()

const open = defineModel<boolean>('open', { required: true })

const theme = defineModel<ThemeChoice>('theme', { required: true })

const locale = defineModel<string>('locale', { required: true })

const dialog = useTemplateRef<HTMLDialogElement>('dialog')

const id = useId()

const { t, locales } = useI18n()

const labelOf = useCommandLabel()

/** Keyed by the choice, with every Message key written out as a literal. */
const themeLabels = computed(() => ({
  light: t('palette.themeChoice.light'),
  dark: t('palette.themeChoice.dark'),
  system: t('palette.themeChoice.system'),
}) satisfies Record<ThemeChoice, string>)

/** The meta commands' names: identifiers, so no Locale touches them. */
const themeCommand = 'theme' satisfies MetaCommand['cmd']
const languageCommand = 'lang' satisfies MetaCommand['cmd']

const query = ref('')

const highlight = ref(0)

const needle = computed(() => query.value.trim().toLowerCase())

function matching<T extends SessionCommand | MetaCommand>(list: T[]) {
  return list.filter(command => command.cmd.includes(needle.value))
}

/** While what was typed could still be the meta command, or is it with an argument. */
function settingShown(name: string) {
  return name.includes(needle.value) || needle.value.startsWith(name)
}

const typedRuns = computed(() => props.recognises(query.value.trim()))

const groups = computed(() => {
  const commands = matching(props.commands)
  return [
    {
      id: 'commands',
      label: t('palette.groupCommands'),
      commands,
      offset: 0,
    },
    {
      id: 'session',
      label: t('palette.groupSession'),
      commands: matching(props.metaCommands.filter(command =>
        command.cmd !== themeCommand && command.cmd !== languageCommand)),
      offset: commands.length,
    },
  ]
})

const options = computed(() => groups.value.flatMap<SessionCommand | MetaCommand>(group => group.commands))

watch(query, () => highlight.value = 0)

function optionId(index: number) {
  return `${id}-option-${index}`
}

function move(step: 1 | -1) {
  const count = options.value.length
  highlight.value = (highlight.value + step + count) % count
}

function run(cmd: string) {
  emit('run', cmd)
  open.value = false
}

/** The highlighted row first; failing a row, what was typed, if it is a Command. */
function runHighlighted() {
  const command = options.value[highlight.value]
  if (command)
    run(command.cmd)
  else if (typedRuns.value)
    run(query.value.trim())
}

function show() {
  query.value = ''
  highlight.value = 0
  dialog.value!.showModal()
}

watch(open, (isOpen) => {
  if (isOpen)
    show()
  else
    dialog.value!.close()
}, { flush: 'post' })

function openOnShortcut(event: KeyboardEvent) {
  if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey))
    return

  event.preventDefault()
  open.value = true
}

onMounted(() => {
  if (open.value)
    show()
  document.addEventListener('keydown', openOnShortcut)
})
onBeforeUnmount(() => document.removeEventListener('keydown', openOnShortcut))
</script>

<template>
  <dialog
    ref="dialog"
    :aria-label="$t('palette.dialog')"
    class="modal bg-base-100/70 backdrop-blur-[2px]"
    @close="open = false"
  >
    <!-- The modal box caps its width and pads itself; the palette sizes its own
         box and lets each row pad itself so the row highlight runs edge to edge. -->
    <div class="modal-box bg-base-200 text-base-content border-edge max-h-[min(40rem,calc(100dvh-3rem))] w-[min(36rem,calc(100vw-2rem))] max-w-none flex flex-col border p-0 shadow-2xl">
      <div class="border-base-300 flex items-baseline gap-2 border-b px-4 py-3">
        <span aria-hidden="true" class="text-accent shrink-0 select-none">$</span>
        <!-- 16px for the same reason as the prompt: iOS zooms a smaller input. -->
        <input
          v-model="query"
          role="combobox"
          :aria-label="$t('palette.search')"
          aria-autocomplete="list"
          aria-expanded="true"
          :aria-controls="`${id}-list`"
          :aria-activedescendant="options.length ? optionId(highlight) : undefined"
          class="placeholder:text-subtle min-w-0 flex-1 bg-transparent text-base"
          type="text"
          autofocus
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          :placeholder="$t('palette.searchPlaceholder')"
          @keydown.down.prevent="move(1)"
          @keydown.up.prevent="move(-1)"
          @keydown.enter.prevent="runHighlighted"
        >
        <!-- The library's kbd sets its own colour, so the cap needs its own hover. -->
        <button
          type="button"
          :aria-label="$t('palette.close')"
          class="group text-muted hover:text-accent shrink-0 self-center"
          @click="open = false"
        >
          <SessionKeyCap class="group-hover:text-accent">
            esc
          </SessionKeyCap>
        </button>
      </div>

      <div
        :id="`${id}-list`"
        role="listbox"
        :aria-label="$t('palette.list')"
        class="min-h-0 flex-1 overflow-y-auto py-2"
      >
        <template v-for="group in groups" :key="group.id">
          <div
            v-if="group.commands.length"
            role="group"
            :aria-labelledby="`${id}-${group.id}`"
          >
            <p
              :id="`${id}-${group.id}`"
              class="text-subtle text-label px-4 pt-2 pb-1 tracking-[0.2em] uppercase"
            >
              {{ group.label }}
            </p>
            <div
              v-for="(command, index) in group.commands"
              :id="optionId(group.offset + index)"
              :key="command.cmd"
              role="option"
              :aria-selected="highlight === group.offset + index"
              class="flex cursor-pointer items-baseline gap-3 px-4 py-1.5"
              :class="highlight === group.offset + index ? 'bg-base-300' : 'hover:bg-base-300/60'"
              @click="run(command.cmd)"
            >
              <span
                data-cmd
                class="shrink-0 whitespace-nowrap"
                :class="highlight === group.offset + index && 'text-accent'"
              >{{ command.cmd }}</span>
              <span aria-hidden="true" class="bg-base-300 h-px min-w-3 flex-1 self-center" />
              <span data-label class="text-subtle text-meta truncate">{{ labelOf(command) }}</span>
            </div>
          </div>
        </template>

        <p v-if="!options.length" data-none class="text-subtle text-meta px-4 py-2">
          <template v-if="typedRuns">
            <i18n-t keypath="palette.runTyped" scope="global">
              <template #typed>
                <span class="text-accent">{{ query.trim() }}</span>
              </template>
            </i18n-t>
          </template>
          <template v-else>
            {{ $t('palette.nothing') }}
          </template>
        </p>
      </div>

      <!-- Outside the list: a setting changed in place rather than a command
         run, so picking one leaves the palette open on the choice it shows. -->
      <div
        v-if="settingShown(themeCommand)"
        role="group"
        :aria-label="$t('palette.theme')"
        class="border-base-300 text-meta flex items-baseline gap-3 border-t px-4 py-2.5"
      >
        <span class="text-machine shrink-0">{{ themeCommand }}</span>
        <span aria-hidden="true" class="bg-base-300 h-px min-w-3 flex-1 self-center" />
        <span class="flex shrink-0 items-baseline gap-0.5">
          <template v-for="(choice, index) in THEME_CHOICES" :key="choice">
            <span v-if="index > 0" aria-hidden="true" class="text-subtle">/</span>
            <button
              type="button"
              class="min-h-8 px-1"
              :class="theme === choice ? 'text-accent' : 'text-muted hover:text-base-content'"
              :aria-pressed="theme === choice"
              @click="theme = choice"
            >
              {{ themeLabels[choice] }}
            </button>
          </template>
        </span>
      </div>

      <div
        v-if="settingShown(languageCommand)"
        role="group"
        :aria-label="$t('palette.language')"
        class="border-base-300 text-meta flex items-baseline gap-3 border-t px-4 py-2.5"
      >
        <span class="text-machine shrink-0">{{ languageCommand }}</span>
        <span aria-hidden="true" class="bg-base-300 h-px min-w-3 flex-1 self-center" />
        <span class="flex shrink-0 items-baseline gap-0.5">
          <template v-for="(option, index) in locales" :key="option.code">
            <span v-if="index > 0" aria-hidden="true" class="text-subtle">/</span>
            <button
              type="button"
              class="min-h-8 px-1"
              :class="locale === option.code ? 'text-accent' : 'text-muted hover:text-base-content'"
              :lang="option.language"
              :aria-pressed="locale === option.code"
              @click="locale = option.code"
            >
              {{ option.name }}
            </button>
          </template>
        </span>
      </div>

      <p
        data-keys
        aria-hidden="true"
        class="border-base-300 text-subtle text-label flex items-center gap-1.5 border-t px-4 py-2 pointer-coarse:hidden"
      >
        <SessionKeyCap glyph="up" />
        <SessionKeyCap glyph="down" />
        <span class="ml-1">{{ $t('palette.keyMove') }}</span>
        <span class="mx-1">·</span>
        <SessionKeyCap glyph="enter" />
        <span class="ml-1">{{ $t('palette.keyRun') }}</span>
        <span class="mx-1">·</span>
        <SessionKeyCap>esc</SessionKeyCap>
        <span class="ml-1">{{ $t('palette.keyClose') }}</span>
      </p>
    </div>

    <!-- Escape and the Close button already serve the keyboard and the screen
         reader, so this click target stays out of both. -->
    <form method="dialog" class="modal-backdrop">
      <button tabindex="-1" aria-hidden="true">
        {{ $t('palette.backdropClose') }}
      </button>
    </form>
  </dialog>
</template>
