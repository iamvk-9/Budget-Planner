<template>
  <div class="auth-container">
    <h1>Login</h1>
    <form @submit.prevent="login">
      <input type="email" placeholder="Email" v-model="email" required />
      <input type="password" placeholder="Password" v-model="password" required />
      <button type="submit">Login</button>
    </form>
    <p v-if="errMsg" class="error">{{ errMsg }}</p>
    <p>No account? <router-link to="/register">Register</router-link></p>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';
import { useRouter } from 'vue-router';

const email = ref('');
const password = ref('');
const errMsg = ref('');
const router = useRouter();

const login = async () => {
  try {
    await signInWithEmailAndPassword(auth, email.value, password.value);
    console.log("Successfully logged in!");
    router.push('/'); // Redirect to Dashboard
  } catch (error) {
    console.log(error.code);
    switch (error.code) {
      case 'auth/invalid-email':
        errMsg.value = 'Invalid email';
        break;
      case 'auth/user-not-found':
        errMsg.value = 'No account with that email was found';
        break;
      case 'auth/wrong-password':
        errMsg.value = 'Incorrect password';
        break;
      default:
        errMsg.value = 'Email or password was incorrect';
        break;
    }
  }
};
</script>

<style scoped>
.auth-container { max-width: 300px; margin: 50px auto; padding: 20px; text-align: center; }
input { display: block; width: 100%; margin: 10px 0; padding: 8px; }
button { width: 100%; padding: 10px; background-color: #42b883; color: white; border: none; cursor: pointer; }
.error { color: red; font-size: 0.8rem; }
</style>