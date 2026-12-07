<script setup>
import { getDemandIcon } from '@/utils/demandToIcon';
import { useAuthStore } from '@/stores/authStore';
import { useDirectory } from '@/queries/users';

const authStore = useAuthStore();
const { getUser } = useDirectory();
const props = defineProps({
  demand: { type: Object, required: true },
  text: { type: String },

  order: { type: Number, required: true },
});

const acceptedAsPoster = computed(() => {
  return props.demand.status === 'accepted' && props.demand.posterId === authStore.userData.userId;
});

const accepterUser = computed(() => {
  return getUser(props.demand.accepterId);
});
</script>

<template>
  <div
    :style="`z-index: ${props.order}; transform: translateY(${(props.order - 1) * -5}px); box-shadow: 0 2px 1px 0px rgba(0,0,0, 0.2);`"
    class="clip d-flex align-center justify-center bg-primary rounded-lg pa-1 position-absolute bottom-0 right-0"
  >
    <v-icon size="14px" color="onPrimary">
      {{ getDemandIcon(props.demand, authStore.userData.userId) }}
    </v-icon>
    <div v-if="acceptedAsPoster" class="d-flex align-center justify-center">
      <UserAvatar
        :size="16"
        :user="accepterUser ?? null"
        :letter-count="2"
        :initials="accepterUser ? undefined : '?'"
        :ring="false"
      />
    </div>
  </div>
</template>

<style scoped>
.chip {
  width: 20px;
  height: 20px;
}
</style>
