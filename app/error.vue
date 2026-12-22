<script setup lang="ts">
import type { NuxtError } from '#app'

interface Props {
  /** Nuxt adds the address asked for to an error the server renders, and leaves it out of the type. */
  error: NuxtError & { url?: string }
}
const props = defineProps<Props>()

// The server renders this page at an address of its own, so the one asked for
// is read from the error. An error thrown in the browser has none, and there
// the address bar is right.
const asked = props.error.url ?? useRequestURL().pathname
const path = asked.replace(/[?#].*$/, '')

/** A malformed address, `/%FF`, cannot be decoded, and throwing here leaves a blank page. */
function readable(address: string) {
  try {
    return decodeURI(address)
  }
  catch {
    return address
  }
}

// The first segment names the Locale. It is read from the address rather than
// the translator, whose failure may be what brought the Visitor here.
const { code } = contentFor(path.split('/')[1]!)
// The default Locale has no prefix: `strategy` in nuxt.config.ts.
const home = code === 'en'
  ? '/'
  : `/${code}`

// Repeats en.json, for when the translator that reads it has failed.
const english = {
  language: 'en',
  missing: 'no such page',
  broken: 'something broke on my side, not yours',
  home: 'Go back home',
}

/** The Messages in the address's Locale, or `undefined` when any of them cannot be had. */
async function translated() {
  try {
    const { loadLocaleMessages, localeCodes, t, te } = useI18n()
    const locale = localeCodes.value.find(known => known === code)
    if (!locale)
      return undefined

    const complete = () => ['error.missing', 'error.broken', 'error.home'].every(key => te(key, locale))
    // The server has only English here, because the address it renders at names
    // no Locale. In a browser that has them, a fetch would hold up the way home.
    if (!complete())
      await loadLocaleMessages(locale)
    if (!complete())
      return undefined

    return {
      language: locale,
      missing: t('error.missing', {}, { locale }),
      broken: t('error.broken', {}, { locale }),
      home: t('error.home', {}, { locale }),
    }
  }
  catch {
    return undefined
  }
}

const messages = await translated() ?? english
const { profile } = contentFor(messages.language)
const byline = `— ${profile.name}, ${profile.headline}`
const failure = `${props.error.status}: ${props.error.status === 404
  ? messages.missing
  : messages.broken}`
const homeCommand = `cd ~ # ${messages.home}`

useHead({
  htmlAttrs: { lang: messages.language },
  title: `${props.error.status} — ${profile.name}`,
})
</script>

<template>
  <div class="bg-base-100 text-base-content min-h-screen antialiased">
    <main class="text-machine session-gutter py-10">
      <SessionBanner>
        <!-- One line: Vue drops whitespace that holds a line break between
             two elements, and the space before the byline would go with it. -->
        <p>
          <span class="font-semibold">ppadron.page</span> <span class="text-subtle">{{ byline }}</span>
        </p>
      </SessionBanner>

      <SessionEcho :cmd="`cd ${readable(path)}`" />
      <h1 class="text-error mt-5">
        {{ failure }}
      </h1>

      <!-- Not a NuxtLink: a full page load leaves behind the app that just broke. -->
      <p class="mt-[4.5rem] flex flex-wrap items-baseline gap-x-2">
        <span aria-hidden="true" class="text-accent select-none">$</span>
        <a :href="home" class="link link-accent">{{ homeCommand }}</a>
        <span aria-hidden="true" class="caret" />
      </p>
    </main>
  </div>
</template>
