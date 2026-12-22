<template>
  <div
    data-banner
    class="border-base-300 mb-[4.5rem] flex flex-col items-start gap-4 border-b pb-6 sm:flex-row sm:items-center"
  >
    <SiteMark class="size-14 shrink-0 sm:size-20" />
    <div class="min-w-0">
      <slot />
    </div>
  </div>
</template>
