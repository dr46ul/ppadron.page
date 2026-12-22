<script lang="ts" setup>
interface Props {
  cmd: string
}
defineProps<Props>()
</script>

<template>
  <div class="flex items-baseline gap-3">
    <!-- Ruled across like a section header, because on a page read top to
         bottom that is what each command is. -->
    <p class="flex min-w-0 gap-2">
      <span aria-hidden="true" class="text-accent select-none">$</span>
      <span data-echo class="min-w-0 font-medium break-all">{{ cmd }}</span>
    </p>
    <span aria-hidden="true" class="bg-base-300 h-px min-w-6 flex-1 self-center max-sm:hidden" />
    <slot />
  </div>
</template>
