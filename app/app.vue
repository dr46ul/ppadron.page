<script lang="ts" setup>
// The module sets no `<html lang>` or `og:*` tags of its own; the head is read
// from it here, and the title and description come from Messages.
const { locale, t } = useI18n()
const head = useLocaleHead({ seo: true })
const title = () => t('head.title')
const description = () => t('head.description')
const { baseUrl } = useRuntimeConfig().public.i18n
const image = () => `${baseUrl}/og-${locale.value}.png`
function imageAlt() {
  const { name, headline, tagline } = contentFor(locale.value).profile
  return `${name}, ${headline}. ${tagline}`
}
useHead({
  htmlAttrs: {
    lang: () => head.value.htmlAttrs?.lang,
  },
  link: () => head.value.link,
  meta: () => head.value.meta,
})
useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  // The wide one first, for a site that reads only one. `pnpm og` draws them.
  ogImage: () => [
    {
      url: image(),
      type: 'image/png',
      width: 1200,
      height: 630,
      alt: imageAlt(),
    },
    {
      url: `${baseUrl}/og-square.png`,
      type: 'image/png',
      width: 630,
      height: 630,
      alt: 'ppadron.page',
    },
  ],
  twitterCard: 'summary_large_image',
  twitterImage: image,
})
</script>

<template>
  <div class="bg-base-100 text-base-content min-h-screen antialiased">
    <NuxtRouteAnnouncer />
    <NuxtPage />
  </div>
</template>
