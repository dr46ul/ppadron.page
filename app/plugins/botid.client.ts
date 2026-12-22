import { initBotId } from 'botid/client/core'

export default defineNuxtPlugin({
  name: 'botid',
  // BotID replaces the global `fetch`, so it goes before anything that could
  // keep a reference to the one it replaces.
  enforce: 'pre',
  setup() {
    initBotId({
      protect: [
        { path: '/api/contact', method: 'POST' },
      ],
    })
  },
})
