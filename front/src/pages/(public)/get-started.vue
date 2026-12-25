<template>
  <v-container class="fill-height d-flex align-center">
    <v-row justify="center">
      <v-col cols="12" md="6">
        <Transition name="fade">
          <div v-if="showContent">
            <div>
              <h1 class="animate-title">Bienvenue !</h1>
              <p class="subtitle animate-subtitle">Comment souhaitez-vous commencer ?</p>
            </div>
            <div class="options-container">
              <Transition name="slide-up" appear>
                <LineBurst block constrain>
                  <div class="option-card ga-4 pa-6" @click="handleExistingAccount">
                    <span class="text-title-large font-weight-bold">Compte Remplacer</span>
                    <span class="text-body-medium text-medium-emphasis"
                      >Je possède déjà un compte REMPLACER.OVH et je souhaite le récupérer</span
                    >
                  </div>
                </LineBurst>
              </Transition>
              <Transition name="slide-up" appear>
                <RadarBurst block constrain :opacity="0.9">
                  <div class="option-card ga-4 pa-6" @click="handleNewAccount">
                    <span class="text-title-large font-weight-bold">Nouveau compte</span>
                    <span class="text-body-medium text-medium-emphasis">Je souhaite créer un nouveau compte</span>
                  </div>
                </RadarBurst>
              </Transition>
            </div>
          </div>
        </Transition>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup>
const router = useRouter();
const showContent = ref(false);

onMounted(() => {
  setTimeout(() => {
    showContent.value = true;
  }, 500);
});

const handleNewAccount = () => {
  router.push('/creation');
};

const handleExistingAccount = () => {
  router.push('/account-recovery');
};
</script>

<style scoped>
h1 {
  font-size: 2.5rem;

  margin-bottom: 1rem;
}

.subtitle {
  font-size: 1.2rem;

  margin-bottom: 3rem;
}

.options-container {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 2rem;
  margin-top: 2rem;
}

.option-card {
  background: rgba(var(--v-theme-surfaceContainer), 1);
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  align-items: start;
  justify-content: center;

  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.005);
  cursor: pointer;
  transition:
    transform 0.2s,
    box-shadow 0.4s;
}

@media (hover: hover) {
  .option-card:hover {
    box-shadow: 0 6px 12px rgba(0, 0, 0, 0.2);
  }
}

.option-card h2 {
  color: rgba(var(--v-theme-onSurface), 1);
  margin-bottom: 1rem;
}

.option-card p {
  color: rgba(var(--v-theme-onSurface), 0.7);
  line-height: 1.5;
}

/* Animations */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.5s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.slide-up-enter-active {
  transition: all 0.5s ease-out;
}

.slide-up-enter-from {
  opacity: 0;
  transform: translateY(30px);
}

.animate-title {
  animation: fadeInDown 0.8s ease-out;
}

.animate-subtitle {
  animation: fadeInDown 0.8s ease-out 0.2s backwards;
}

@keyframes fadeInDown {
  from {
    opacity: 0;
    transform: translateY(-20px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
