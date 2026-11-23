<script setup lang="ts">
import { useAuthStore } from '@/entities/auth'
import { ClientProfilePage } from '@/pages/client-profile'
import { VerificationStatusPage } from '@/pages/verification-status'

const auth = useAuthStore()
</script>

<template>
  <ClientProfilePage v-if="auth.role === 'CLIENT'" />
  <VerificationStatusPage v-else />
</template>