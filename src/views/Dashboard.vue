<template>
  <div class="dashboard-container">
    <header>
      <div class="header-left">
        <h1>Budget Planner</h1>
        <span class="user-email" v-if="userEmail">{{ userEmail }}</span>
      </div>
      <button @click="handleSignOut" class="logout-btn">Sign Out</button>
    </header>

    <!-- Loading State -->
    <div v-if="loading" class="loading">
      <div class="spinner"></div>
      <p>Loading your finances...</p>
    </div>

    <div v-else class="main-content">
      
      <!-- 1. Summary Cards Section -->
      <section class="summary">
        <!-- Balance -->
        <div class="card balance">
          <h3>Total Balance</h3>
          <p>${{ totalBalance }}</p>
        </div>
        
        <!-- Income -->
        <div class="card income">
          <h3>Income</h3>
          <p>+${{ totalIncome }}</p>
        </div>
        
        <!-- Expense -->
        <div class="card expense">
          <h3>Expenses</h3>
          <p>-${{ totalExpense }}</p>
        </div>

        <!-- NEW: Savings Goal Card -->
        <div class="card goal">
          <h3>Savings Goal</h3>
          <div v-if="savingsGoal > 0">
            <div class="goal-header">
              <span class="goal-amount">${{ savingsGoal }}</span>
              <span class="goal-percent">{{ progressPercentage }}%</span>
            </div>
            <div class="progress-bar-bg">
              <div class="progress-bar-fill" :style="{ width: progressPercentage + '%' }"></div>
            </div>
            <button @click="editGoal" class="edit-link">Edit Goal</button>
          </div>
          <div v-else class="no-goal">
            <p>No goal set</p>
            <button @click="editGoal" class="set-goal-btn">Set Target</button>
          </div>
        </div>
      </section>

      <div class="grid-layout">
        <!-- 2. Left Column: Input Form & History -->
        <div class="column">
          
          <!-- Add Transaction Form -->
          <section class="add-transaction">
            <h3>Add New Transaction</h3>
            <form @submit.prevent="addTransaction">
              <div class="form-group">
                <input type="text" v-model="description" placeholder="Description (e.g. Rent, Salary)" required />
              </div>
              
              <div class="form-row">
                <input type="number" v-model="amount" placeholder="Amount" required />
                <select v-model="type" required>
                  <option value="expense">Expense (-)</option>
                  <option value="income">Income (+)</option>
                </select>
              </div>

              <!-- Conditional Category Dropdown -->
              <div class="form-group" v-if="type === 'expense'">
                <select v-model="category" required>
                  <option value="" disabled>Select Category</option>
                  <option>Food</option>
                  <option>Rent</option>
                  <option>Utilities</option>
                  <option>Entertainment</option>
                  <option>Transport</option>
                  <option>Health</option>
                  <option>Shopping</option>
                  <option>Other</option>
                </select>
              </div>

              <button type="submit" class="add-btn">Add Transaction</button>
            </form>
          </section>

          <!-- History List -->
          <section class="transaction-list">
            <h3>History</h3>
            <ul v-if="transactions.length > 0">
              <li v-for="t in transactions" :key="t.id" :class="t.type">
                <div class="transaction-info">
                  <span class="description">{{ t.description }}</span>
                  <span class="category-tag" v-if="t.category">{{ t.category }}</span>
                  <span class="date" v-if="t.createdAt">
                    {{ t.createdAt.toDate ? new Date(t.createdAt.toDate()).toLocaleDateString() : 'Just now' }}
                  </span>
                </div>
                <div class="transaction-actions">
                  <span class="amount">{{ t.type === 'income' ? '+' : '-' }} ${{ Math.abs(t.amount) }}</span>
                  <button @click="deleteTransaction(t.id)" class="delete-btn" title="Delete">&times;</button>
                </div>
              </li>
            </ul>
            <p v-else class="empty-state">No transactions yet.</p>
          </section>
        </div>

        <!-- 3. Right Column: Charts -->
        <div class="column">
          <section class="chart-section">
            <h3>Expense Breakdown</h3>
            <ExpenseChart :transactions="transactions" />
          </section>
        </div>
      </div>

    </div>

    <!-- Savings Goal Modal -->
    <div v-if="showGoalModal" class="modal-overlay">
      <div class="modal">
        <h3>Set Savings Goal</h3>
        <p class="modal-subtitle">Enter your target savings amount</p>
        <input type="number" v-model="tempGoal" placeholder="e.g. 5000" class="modal-input" />
        <div class="modal-actions">
          <button @click="saveGoal" class="save-btn">Save Goal</button>
          <button @click="showGoalModal = false" class="cancel-btn">Cancel</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { getAuth, signOut, onAuthStateChanged } from 'firebase/auth';
import { 
  getFirestore, collection, addDoc, query, where, onSnapshot, 
  deleteDoc, doc, orderBy, serverTimestamp, setDoc, getDoc 
} from 'firebase/firestore';
import ExpenseChart from '../components/ExpenseChart.vue';

const router = useRouter();
const auth = getAuth();
const db = getFirestore();

// --- STATE ---
const userEmail = ref('');
const description = ref('');
const amount = ref('');
const type = ref('expense');
const category = ref('');
const transactions = ref([]);
const loading = ref(true);
let unsubscribe = null;

// Savings Goal State
const savingsGoal = ref(0);
const showGoalModal = ref(false);
const tempGoal = ref('');

// --- COMPUTED PROPERTIES ---
const totalIncome = computed(() => {
  return transactions.value
    .filter(t => t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0).toFixed(2);
});

const totalExpense = computed(() => {
  return transactions.value
    .filter(t => t.type === 'expense')
    .reduce((acc, t) => acc + t.amount, 0).toFixed(2);
});

const totalBalance = computed(() => {
  return (totalIncome.value - totalExpense.value).toFixed(2);
});

const progressPercentage = computed(() => {
  if (savingsGoal.value <= 0) return 0;
  const percent = (totalBalance.value / savingsGoal.value) * 100;
  // Clamp between 0 and 100 for visual bar, but allow text to go higher
  return Math.min(Math.max(percent, 0), 100).toFixed(0);
});

// --- ACTIONS ---

const addTransaction = async () => {
  if (!auth.currentUser) return;
  try {
    await addDoc(collection(db, "transactions"), {
      userId: auth.currentUser.uid,
      description: description.value,
      amount: parseFloat(amount.value),
      type: type.value,
      category: type.value === 'expense' ? category.value : 'Income',
      createdAt: serverTimestamp()
    });
    // Reset Form
    description.value = '';
    amount.value = '';
    category.value = '';
  } catch (e) {
    console.error("Error adding document: ", e);
  }
};

const deleteTransaction = async (id) => {
  try {
    await deleteDoc(doc(db, "transactions", id));
  } catch (e) {
    console.error("Error deleting document: ", e);
  }
};

const handleSignOut = () => {
  signOut(auth).then(() => {
    router.push('/login');
  });
};

// --- GOAL MANAGEMENT ---
const editGoal = () => {
  tempGoal.value = savingsGoal.value;
  showGoalModal.value = true;
};

const saveGoal = async () => {
  if (!auth.currentUser) return;
  try {
    // We store user settings in a separate collection 'user_settings'
    // using the user's UID as the document ID
    await setDoc(doc(db, "user_settings", auth.currentUser.uid), {
      savingsGoal: parseFloat(tempGoal.value)
    }, { merge: true }); // merge: true prevents overwriting other settings if we add them later
    
    savingsGoal.value = parseFloat(tempGoal.value);
    showGoalModal.value = false;
  } catch (e) {
    console.error("Error saving goal: ", e);
  }
};

// --- INITIALIZATION ---
onMounted(() => {
  onAuthStateChanged(auth, async (user) => {
    if (user) {
      userEmail.value = user.email;

      // 1. Transaction Listener
      const q = query(
        collection(db, "transactions"), 
        where("userId", "==", user.uid),
        orderBy("createdAt", "desc")
      );

      unsubscribe = onSnapshot(q, (snapshot) => {
        transactions.value = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        loading.value = false;
      }, (error) => {
        console.error("Snapshot error:", error);
        loading.value = false;
      });

      // 2. Fetch User Goal (One-time fetch is usually enough, or use onSnapshot for real-time)
      try {
        const docRef = doc(db, "user_settings", user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          savingsGoal.value = docSnap.data().savingsGoal || 0;
        }
      } catch (e) {
        console.error("Error fetching settings:", e);
      }

    } else {
      router.push('/login');
    }
  });
});

onUnmounted(() => {
  if (unsubscribe) unsubscribe();
});
</script>

<style scoped>
/* --- Layout & Typography --- */
.dashboard-container { max-width: 1100px; margin: 0 auto; padding: 20px; font-family: 'Segoe UI', sans-serif; color: #333; }
header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; border-bottom: 2px solid #f0f0f0; padding-bottom: 15px; }
.header-left h1 { margin: 0; font-size: 1.8rem; color: #2c3e50; }
.user-email { color: #7f8c8d; font-size: 0.9rem; }
.logout-btn { background: #e74c3c; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer; transition: background 0.2s; }
.logout-btn:hover { background: #c0392b; }

/* --- Loading --- */
.loading { text-align: center; margin-top: 50px; color: #7f8c8d; }
.spinner { border: 4px solid #f3f3f3; border-top: 4px solid #3498db; border-radius: 50%; width: 30px; height: 30px; animation: spin 1s linear infinite; margin: 0 auto 10px; }
@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }

/* --- Summary Cards --- */
.summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 30px; }
.card { background: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); text-align: center; border-top: 5px solid #ccc; transition: transform 0.2s; }
.card:hover { transform: translateY(-2px); }
.card h3 { margin: 0 0 10px 0; font-size: 0.85rem; text-transform: uppercase; color: #95a5a6; letter-spacing: 1px; }
.card p { font-size: 1.8rem; font-weight: 700; margin: 0; }

.balance { border-color: #34495e; } .balance p { color: #2c3e50; }
.income { border-color: #2ecc71; } .income p { color: #2ecc71; }
.expense { border-color: #e74c3c; } .expense p { color: #e74c3c; }

/* Goal Card Specifics */
.goal { border-color: #3498db; display: flex; flex-direction: column; justify-content: center; }
.goal-header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 5px; }
.goal-amount { font-size: 1.2rem; font-weight: bold; color: #3498db; }
.goal-percent { font-size: 0.9rem; color: #7f8c8d; }
.progress-bar-bg { background: #ecf0f1; border-radius: 10px; height: 8px; width: 100%; overflow: hidden; margin-bottom: 10px; }
.progress-bar-fill { background: linear-gradient(90deg, #3498db, #2980b9); height: 100%; border-radius: 10px; transition: width 0.6s ease-out; }
.edit-link { background: none; border: none; color: #bdc3c7; font-size: 0.75rem; text-decoration: underline; cursor: pointer; align-self: center; }
.edit-link:hover { color: #3498db; }
.set-goal-btn { background: #3498db; color: white; border: none; padding: 6px 12px; border-radius: 4px; cursor: pointer; font-size: 0.9rem; margin-top: 5px; }

/* --- Grid Layout --- */
.grid-layout { display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 30px; }
@media (max-width: 800px) { .grid-layout { grid-template-columns: 1fr; } }

/* --- Forms --- */
.add-transaction { background: white; padding: 25px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); margin-bottom: 25px; }
.add-transaction h3 { margin-top: 0; color: #2c3e50; }
.form-group { margin-bottom: 15px; }
.form-row { display: flex; gap: 15px; margin-bottom: 15px; }
input, select { width: 100%; padding: 12px; border: 1px solid #dfe6e9; border-radius: 6px; font-size: 1rem; transition: border 0.2s; background: #fafafa; }
input:focus, select:focus { border-color: #3498db; outline: none; background: white; }
.add-btn { width: 100%; padding: 12px; background: #2ecc71; color: white; border: none; border-radius: 6px; font-size: 1rem; font-weight: bold; cursor: pointer; transition: background 0.2s; }
.add-btn:hover { background: #27ae60; }

/* --- History List --- */
.transaction-list h3 { color: #2c3e50; border-bottom: 2px solid #f0f0f0; padding-bottom: 10px; margin-bottom: 15px; }
ul { list-style: none; padding: 0; }
li { background: white; padding: 15px; margin-bottom: 10px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 2px 4px rgba(0,0,0,0.03); border-left: 5px solid transparent; transition: transform 0.1s; }
li:hover { transform: translateX(2px); }
li.income { border-left-color: #2ecc71; }
li.expense { border-left-color: #e74c3c; }

.transaction-info { display: flex; flex-direction: column; }
.description { font-weight: 600; color: #34495e; }
.category-tag { font-size: 0.75rem; background: #ecf0f1; color: #7f8c8d; padding: 2px 8px; border-radius: 12px; display: inline-block; margin-top: 4px; width: fit-content; }
.date { font-size: 0.75rem; color: #bdc3c7; margin-top: 2px; }

.transaction-actions { display: flex; align-items: center; gap: 15px; }
.amount { font-weight: 700; font-size: 1.1rem; }
li.income .amount { color: #2ecc71; }
li.expense .amount { color: #e74c3c; }
.delete-btn { background: none; border: none; color: #e0e0e0; font-size: 1.4rem; cursor: pointer; line-height: 1; padding: 0 5px; }
.delete-btn:hover { color: #e74c3c; }
.empty-state { text-align: center; color: #bdc3c7; font-style: italic; margin-top: 20px; }

/* --- Chart Section --- */
.chart-section { background: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); }
.chart-section h3 { text-align: center; margin-bottom: 20px; color: #2c3e50; }

/* --- Modal --- */
.modal-overlay { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; justify-content: center; align-items: center; z-index: 1000; }
.modal { background: white; padding: 30px; border-radius: 12px; width: 90%; max-width: 400px; box-shadow: 0 10px 25px rgba(0,0,0,0.2); text-align: center; }
.modal h3 { margin-top: 0; color: #2c3e50; }
.modal-subtitle { color: #7f8c8d; font-size: 0.9rem; margin-bottom: 20px; }
.modal-input { font-size: 1.5rem; text-align: center; margin-bottom: 25px; border-color: #3498db; }
.modal-actions { display: flex; gap: 15px; justify-content: center; }
.save-btn { background: #3498db; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; font-weight: bold; }
.cancel-btn { background: #ecf0f1; color: #7f8c8d; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; }
.cancel-btn:hover { background: #dfe6e9; }
</style>