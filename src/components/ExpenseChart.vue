<template>
  <div class="chart-container">
    <Doughnut v-if="hasExpenses" :data="chartData" :options="chartOptions" />
    <div v-else class="no-data">
      <p>No expenses to display yet.</p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Doughnut } from 'vue-chartjs';

ChartJS.register(ArcElement, Tooltip, Legend);

const props = defineProps({
  transactions: {
    type: Array,
    default: () => []
  }
});

// Check if we actually have expense data
const hasExpenses = computed(() => {
  return props.transactions.some(t => t.type === 'expense');
});

const chartData = computed(() => {
  const expenses = props.transactions.filter(t => t.type === 'expense');
  
  // Aggregate by Category
  const categoryTotals = {};
  expenses.forEach(t => {
    const cat = t.category || 'Other';
    if (!categoryTotals[cat]) categoryTotals[cat] = 0;
    categoryTotals[cat] += t.amount;
  });

  return {
    labels: Object.keys(categoryTotals),
    datasets: [
      {
        backgroundColor: [
          '#e74c3c', // Red
          '#3498db', // Blue
          '#f1c40f', // Yellow
          '#9b59b6', // Purple
          '#2ecc71', // Green
          '#34495e', // Dark Blue
          '#e67e22', // Orange
          '#95a5a6'  // Grey
        ],
        data: Object.values(categoryTotals),
        borderWidth: 0,
        hoverOffset: 4
      }
    ]
  };
});

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'bottom',
      labels: { boxWidth: 15, padding: 15, font: { size: 11 } }
    }
  }
};
</script>

<style scoped>
.chart-container {
  position: relative;
  height: 300px;
  width: 100%;
}
.no-data {
  height: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  color: #bdc3c7;
  font-style: italic;
  border: 2px dashed #f0f0f0;
  border-radius: 50%;
}
</style>