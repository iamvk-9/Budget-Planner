<template>
  <div class="auth-container">
    <h1>Create Account</h1>
    <form @submit.prevent="register">
      <input type="email" placeholder="Email" v-model="email" required />
      <input type="password" placeholder="Password" v-model="password" required />
      <button type="submit">Register</button>
    </form>
    <p v-if="errMsg" class="error">{{ errMsg }}</p>
    <p>Already have an account? <router-link to="/login">Login</router-link></p>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase'; // Import auth from your firebase.js
import { useRouter } from 'vue-router';

const email = ref('');
const password = ref('');
const errMsg = ref('');
const router = useRouter();

const register = async () => {
  try {
    await createUserWithEmailAndPassword(auth, email.value, password.value);
    console.log("Successfully registered!");
    router.push('/'); // Redirect to Dashboard
  } catch (error) {
    console.log(error.code);
    switch (error.code) {
      case 'auth/email-already-in-use':
        errMsg.value = 'Email already in use';
        break;
      case 'auth/invalid-email':
        errMsg.value = 'Invalid email';
        break;
      case 'auth/weak-password':
        errMsg.value = 'Password should be at least 6 characters';
        break;
      default:
        errMsg.value = 'Something went wrong';
        break;
    }
  }
};
</script>

<style scoped>
/* Basic styling */
.auth-container { max-width: 300px; margin: 50px auto; padding: 20px; text-align: center; }
input { display: block; width: 100%; margin: 10px 0; padding: 8px; }
button { width: 100%; padding: 10px; background-color: #42b883; color: white; border: none; cursor: pointer; }
.error { color: red; font-size: 0.8rem; }
</style>