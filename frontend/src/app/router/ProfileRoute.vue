<script setup lang="ts">
import { useAuthStore } from '@/entities/auth'
import { ClientProfilePage } from '@/pages/client-profile'
import { LawyerProfilePage } from '@/pages/lawyer-profile'
import { VerificationStatusPage } from '@/pages/verification-status'

const auth = useAuthStore()
</script>

<template>
  <ClientProfilePage v-if="auth.role === 'CLIENT'" />
  <LawyerProfilePage v-else-if="auth.role === 'PRIVATE_LAWYER' || auth.role === 'FIRM_LAWYER'" />
  <VerificationStatusPage v-else />
</template>