<template>
  <div class="d-flex flex-column ga-4">
    <v-text-field
      v-for="field in fields"
      :key="field.label"
      v-model="field.model.value"
      :rules="field.rules"
      :label="field.label"
      type="password"
      autocomplete="new-password"
      variant="solo-filled"
      flat
      color="primary"
      rounded="xl"
      bg-color="surface"
      hide-details="auto"
    />
  </div>
</template>

<script setup>
import { MIN_PASSWORD_LENGTH } from '@/config/limits';

// Un nouveau mot de passe et sa confirmation, à placer dans un `v-form` (c'est lui qui dit si la saisie est valide)
const password = defineModel('password', { type: String, default: '' });
const confirmation = defineModel('confirmation', { type: String, default: '' });

const fields = [
  {
    model: password,
    label: 'Nouveau mot de passe',
    rules: [
      (value) => !!value || 'Le mot de passe est requis',
      (value) =>
        value.length >= MIN_PASSWORD_LENGTH ||
        `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères`,
    ],
  },
  {
    model: confirmation,
    label: 'Confirmer le mot de passe',
    rules: [
      (value) => !!value || 'La confirmation du mot de passe est requise',
      (value) => value === password.value || 'Les mots de passe ne correspondent pas',
    ],
  },
];
</script>
