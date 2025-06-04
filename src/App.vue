<script setup lang="ts">
import { SearchEvent } from "./types/search"
import TheWelcome from "./components/TheWelcome.vue"

const handleMessage = (e: MessageEvent) => {
  let req = JSON.parse(e.data as string) as SearchEvent
  console.log(req)
}

onMounted(() => {
  window.addEventListener("message", handleMessage)
})

onUnmounted(() => {
  window.removeEventListener("message", handleMessage)
})
</script>

<template>
  <div>
    <TheWelcome class="mx-auto w-4/5" />
  </div>
</template>

<style scoped>
header {
  line-height: 1.5;
  max-height: 100vh;
}
</style>
