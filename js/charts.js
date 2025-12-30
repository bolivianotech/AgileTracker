/**
 * AGILETRACKER - CHARTS
 * Gráficas con Chart.js
 */

let burndownChart = null;
let velocityChart = null;
let severityChart = null;
let statusChart = null;

/**
 * Inicializa todas las gráficas
 */
async function initCharts() {
  await loadGeneralStats();
  await loadVelocityChart();
  await loadSeverityChart();
  await loadStatusChart();
  await loadSprintSelector();
}

/**
 * Carga estadísticas generales
 */
async function loadGeneralStats() {
  const ecosistema = document.getElementById('ecosystemFilter').value;
  const result = await fetchMetrics(ecosistema);
  
  if (!result.success) return;
  
  const stats = result.data;
  const container = document.getElementById('generalStats');
  
  container.innerHTML = `
    <div class="stat-item">
      <div class="stat-value">${stats.totalTickets}</div>
      <div class="stat-label">Total Tickets</div>
    </div>
    <div class="stat-item">
      <div class="stat-value">${stats.wip}</div>
      <div class="stat-label">WIP Actual</div>
    </div>
    <div class="stat-item">
      <div class="stat-value">${stats.blocked}</div>
      <div class="stat-label">Bloqueados</div>
    </div>
    <div class="stat-item">
      <div class="stat-value">${stats.storyPoints?.completed || 0}</div>
      <div class="stat-label">Puntos Completados</div>
    </div>
  `;
}

/**
 * Carga el selector de sprints
 */
async function loadSprintSelector() {
  const result = await fetchSprints();
  if (!result.success) return;
  
  const select = document.getElementById('burndownSprint');
  select.innerHTML = '<option value="">Seleccionar Sprint</option>';
  
  result.data.forEach(sprint => {
    const option = document.createElement('option');
    option.value = sprint.id;
    option.textContent = `${sprint.nombre} (${sprint.ecosistema})`;
    select.appendChild(option);
  });
}

/**
 * Carga el Burn-down Chart
 */
async function loadBurndownChart() {
  const sprintId = document.getElementById('burndownSprint').value;
  if (!sprintId) return;
  
  const result = await fetchBurndown(sprintId);
  if (!result.success) return;
  
  const ctx = document.getElementById('burndownChart').getContext('2d');
  
  if (burndownChart) {
    burndownChart.destroy();
  }
  
  const data = result.data || generateMockBurndownData();
  
  burndownChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: data.map(d => d.fecha || `Día ${d.dia}`),
      datasets: [
        {
          label: 'Ideal',
          data: data.map(d => d.ideal),
          borderColor: '#6366f1',
          borderDash: [5, 5],
          fill: false,
          tension: 0.1
        },
        {
          label: 'Real',
          data: data.map(d => d.real || d.restante),
          borderColor: '#22c55e',
          fill: false,
          tension: 0.1
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: '#94a3b8' }
        }
      },
      scales: {
        x: {
          ticks: { color: '#64748b' },
          grid: { color: '#334155' }
        },
        y: {
          ticks: { color: '#64748b' },
          grid: { color: '#334155' },
          beginAtZero: true
        }
      }
    }
  });
}

/**
 * Carga el Velocity Chart
 */
async function loadVelocityChart() {
  const ecosistema = document.getElementById('ecosystemFilter').value;
  const result = await fetchVelocity(ecosistema);
  
  const ctx = document.getElementById('velocityChart').getContext('2d');
  
  if (velocityChart) {
    velocityChart.destroy();
  }
  
  const data = result.success && result.data ? result.data : generateMockVelocityData();
  
  velocityChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: data.map(d => d.sprint),
      datasets: [{
        label: 'Story Points Completados',
        data: data.map(d => d.velocidad),
        backgroundColor: 'rgba(99, 102, 241, 0.7)',
        borderColor: '#6366f1',
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: '#94a3b8' }
        }
      },
      scales: {
        x: {
          ticks: { color: '#64748b' },
          grid: { color: '#334155' }
        },
        y: {
          ticks: { color: '#64748b' },
          grid: { color: '#334155' },
          beginAtZero: true
        }
      }
    }
  });
}

/**
 * Carga el gráfico de severidad
 */
async function loadSeverityChart() {
  const result = await fetchMetrics();
  
  const ctx = document.getElementById('severityChart').getContext('2d');
  
  if (severityChart) {
    severityChart.destroy();
  }
  
  const data = result.success && result.data?.bySeverity ? result.data.bySeverity : {
    'Urgente': 2, 'Alta': 5, 'Media': 8, 'Baja': 3
  };
  
  severityChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: Object.keys(data),
      datasets: [{
        data: Object.values(data),
        backgroundColor: ['#ef4444', '#f97316', '#eab308', '#22c55e'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#94a3b8' }
        }
      }
    }
  });
}

/**
 * Carga el gráfico de estados
 */
async function loadStatusChart() {
  const result = await fetchMetrics();
  
  const ctx = document.getElementById('statusChart').getContext('2d');
  
  if (statusChart) {
    statusChart.destroy();
  }
  
  const data = result.success && result.data?.byStatus ? result.data.byStatus : {
    'Backlog': 3, 'In Progress': 4, 'Testing': 2, 'Completado': 5
  };
  
  statusChart = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: Object.keys(data),
      datasets: [{
        data: Object.values(data),
        backgroundColor: [
          '#6b7280', '#8b5cf6', '#3b82f6', '#ef4444', 
          '#f59e0b', '#06b6d4', '#8b5cf6', '#22c55e', '#9ca3af'
        ],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#94a3b8', font: { size: 10 } }
        }
      }
    }
  });
}

/**
 * Genera datos mock para Burn-down
 */
function generateMockBurndownData() {
  const totalPoints = 50;
  const days = 14;
  const data = [];
  let remaining = totalPoints;
  
  for (let i = 0; i <= days; i++) {
    const ideal = totalPoints - (totalPoints / days * i);
    // Simulación realista
    if (i > 0 && i < days) {
      remaining -= Math.floor(Math.random() * 5) + 1;
      if (remaining < 0) remaining = 0;
    }
    data.push({
      dia: i,
      ideal: Math.round(ideal),
      real: i === 0 ? totalPoints : remaining
    });
  }
  
  return data;
}

/**
 * Genera datos mock para Velocity
 */
function generateMockVelocityData() {
  return [
    { sprint: 'Sprint 1', velocidad: 28 },
    { sprint: 'Sprint 2', velocidad: 32 },
    { sprint: 'Sprint 3', velocidad: 25 },
    { sprint: 'Sprint 4', velocidad: 35 },
    { sprint: 'Sprint 5', velocidad: 30 },
    { sprint: 'Sprint 6', velocidad: 38 }
  ];
}
