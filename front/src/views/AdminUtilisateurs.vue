<template>
  <main class="form-panel">
    <h1>Utilisateurs enregistrés</h1>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-else-if="!users.length">Aucun utilisateur enregistré.</p>

    <table v-else class="accounts-table">
      <thead>
        <tr>
          <th scope="col">Login</th>
          <th scope="col">Action</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="user in users" :key="user.id">
          <th scope="row">{{ user.login }}</th>
          <td>
            <button type="button" :aria-label="'Supprimer ' + user.login" @click="remove(user)">
              Supprimer
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </main>
</template>

<script setup>
import { ref } from 'vue'
import { deleteUser, listUsers } from '@/services/authService.js'
import { useAuthStore } from '@/stores/auth.js'

const auth = useAuthStore()
const users = ref([])
const error = ref('')

function chargerUtilisateurs() {
  error.value = ''
  try {
    users.value = listUsers(auth.session)
  } catch (cause) {
    error.value = cause.message
  }
}

function remove(user) {
  if (window.confirm(`Supprimer le compte ${user.login} ?`)) {
    try {
      deleteUser(user.id, auth.session)
      chargerUtilisateurs()
    } catch (cause) {
      error.value = cause.message
    }
  }
}

chargerUtilisateurs()
</script>
