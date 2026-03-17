<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AppNav from './components/AppNav.vue'
const route = useRoute()

const showNav = computed<boolean>(() => !route.meta?.hideNav)
</script>

<template>
  <div class="app">
    <AppNav v-if="showNav" />
    <router-view />
  </div>
</template>

<style scoped>
.app {
  min-height: 100vh;
}
</style>
