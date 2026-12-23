<script lang="ts" setup>
import type { Profile } from '#data/profile'

interface Props {
  profile: Profile
  /** The Session under the banner. The error page has none, so it prints only whose site it is. */
  session?: {
    /** Already in the Session's Locale and the Visitor's time zone. */
    lastLogin: string
    transcriptEmpty: boolean
  }
}
const props = defineProps<Props>()

/** The terminal the Visitor logged in on: an identifier, so no Locale touches it. */
const tty = 'ttys002'

// Not a Message: it holds no words of the site's own, and the error page
// prints this banner when the translator may be what failed.
const byline = computed(() => `— ${props.profile.name}, ${props.profile.headline}`)
</script>

<template>
  <div
    data-banner
    class="border-base-300 mb-[4.5rem] flex flex-col items-start gap-4 border-b pb-6 sm:flex-row sm:items-center"
  >
    <SiteMark class="size-14 shrink-0 sm:size-20" />
    <div class="min-w-0">
      <p v-if="session" class="text-subtle mb-3">
        {{ $t('banner.lastLogin', { date: session.lastLogin, tty }) }}
      </p>
      <!-- One line: Vue drops whitespace that holds a line break between
           two elements, and the space before the byline would go with it. -->
      <p>
        <span class="font-semibold">ppadron.page</span> <span class="text-subtle">{{ byline }}</span>
      </p>
      <!-- Whether Pavel is open is the Profile's to say, and so is how it is
           worded; `open` decides only whether the line is accented. -->
      <p v-if="session" class="mt-1">
        <span
          data-availability
          :class="profile.availability.open ? 'text-accent' : 'text-subtle'"
        >{{ profile.availability.label }}</span>
        <!-- The label is the Profile's, and may or may not end in a full
             stop, so the separator is this component's to supply. -->
        <span class="text-subtle">
          · {{ session.transcriptEmpty ? $t('banner.empty') : $t('banner.printed') }}
        </span>
      </p>
    </div>
  </div>
</template>
