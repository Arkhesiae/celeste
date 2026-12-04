<template>
  <v-container class="fill-height d-flex align-center flex-wrap">
    <v-row>
      <v-col cols="12" class="d-flex justify-center align-center">
        <!-- `loading-stack` : le fond de l'effet, les bulles passent ainsi derrière le logo -->
        <div class="loading-stack d-flex justify-center align-center flex-column pa-6" style="max-width: 600px">
          <!-- Le logo : la barre annonce le chargement. Largeur et hauteur aux proportions du dessin -->
          <Logo width="94" height="160" />
          <div class="progress-container position-relative mt-8">
            <!-- Effervescence, comme sur la carte des points : les formes naissent juste au-dessus de la barre et s'effacent en montant -->
            <div class="progress-fizz">
              <ShapeFizz :count="22" :min-size="6" :max-size="18" :duration="3800" :opacity="0.8" />
            </div>

            <!-- Barre Material 3 : indicateur et piste séparés par un espace, bouts arrondis -->
            <v-progress-linear
              indeterminate
              variant="split"
              rounded
              rounded-bar
              color="primary"
              height="4"
              aria-label="Chargement en cours"
            />
          </div>

          <p class="text-title-medium text-center opacity-80 mt-6">Une pointe de magie sur vos remplas</p>
        </div>
      </v-col>
    </v-row>
  </v-container>
</template>

<style scoped>
.progress-container {
  width: 100%;
  max-width: 200px;
}

.loading-stack {
  isolation: isolate;
}

/* La zone de l'effet (`ShapeFizz` remplit son parent) : posée sur la barre, de sa largeur */
.progress-fizz {
  position: absolute;
  right: 0;
  bottom: 100%;
  left: 0;
  height: 240px;
  pointer-events: none;
}
</style>
