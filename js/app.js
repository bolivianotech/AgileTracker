/**
 * AGILETRACKER - MAIN APP
 * Lógica principal de la aplicación
 */

// Estado global
let currentUser = null;
let currentTicketId = null;
let usersCache = [];
let sprintsCache = [];
let attachmentsList = [];

// ============================================
// INICIALIZACIÓN
// ============================================

document.addEventListener('DOMContentLoaded', () => {
  // Verificar sesión guardada
  const savedUser = localStorage.getItem('agiletracker_user');
  if (savedUser) {
    currentUser = JSON.parse(savedUser);
    showMainApp();
  }
  
  // Event listeners
  document.getElementById('loginForm').addEventListener('submit', handleLogin);
  initNavigation();
});

/**
 * Inicializa la navegación del sidebar
 */
function initNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const view = item.dataset.view;
      switchView(view);
      
      // Actualizar estado activo
      navItems.forEach(i => i.classList.remove('active'));
      item.classList.add('active');
    });
  });
}

/**
 * Cambia entre vistas
 */
function switchView(view) {
  const views = document.querySelectorAll('.view');
  views.forEach(v => v.classList.add('hidden'));
  
  const viewTitles = {
    'kanban': 'Tablero Kanban',
    'backlog': 'Backlog General',
    'metrics': 'Métricas y Reportes',
    'activity': 'Log de Actividades',
    'users': 'Gestión de Usuarios'
  };
  
  document.getElementById('viewTitle').textContent = viewTitles[view] || 'Tablero Kanban';
  
  const targetView = document.getElementById(`${view}View`);
  if (targetView) {
    targetView.classList.remove('hidden');
    
    // Cargar datos según la vista
    switch(view) {
      case 'kanban':
        initKanbanBoard();
        break;
      case 'backlog':
        loadBacklog();
        break;
      case 'metrics':
        initCharts();
        break;
      case 'activity':
        loadActivityLog();
        break;
      case 'users':
        loadUsers();
        break;
      case 'timeline':
        loadTimeline();
        break;
    }
  }
}

// ============================================
// AUTENTICACIÓN
// ============================================

async function handleLogin(e) {
  e.preventDefault();
  
  const email = document.getElementById('loginEmail').value;
  const errorElement = document.getElementById('loginError');
  const submitBtn = e.target.querySelector('button[type="submit"]');
  
  // Show loading
  submitBtn.disabled = true;
  submitBtn.querySelector('span').textContent = 'Iniciando...';
  
  const result = await loginAPI(email);
  
  submitBtn.disabled = false;
  submitBtn.querySelector('span').textContent = 'Iniciar Sesión';
  
  if (result.success) {
    currentUser = result.data;
    localStorage.setItem('agiletracker_user', JSON.stringify(currentUser));
    showMainApp();
  } else {
    errorElement.textContent = result.error;
    errorElement.classList.remove('hidden');
  }
}

function quickLogin(email) {
  document.getElementById('loginEmail').value = email;
  document.getElementById('loginForm').dispatchEvent(new Event('submit'));
}

function logout() {
  currentUser = null;
  localStorage.removeItem('agiletracker_user');
  document.getElementById('loginScreen').classList.remove('hidden');
  document.getElementById('mainApp').classList.add('hidden');
  document.getElementById('loginEmail').value = '';
  document.getElementById('loginError').classList.add('hidden');
}

function getCurrentUser() {
  return currentUser;
}

function showMainApp() {
  document.getElementById('loginScreen').classList.add('hidden');
  document.getElementById('mainApp').classList.remove('hidden');
  
  // Actualizar info del usuario
  document.getElementById('userName').textContent = currentUser.nombre;
  document.getElementById('userRole').textContent = getRoleDisplayName(currentUser.rol);
  document.getElementById('userAvatar').textContent = currentUser.nombre.split(' ').map(n => n[0]).join('').substring(0, 2);
  
  // Configurar permisos visuales
  setupPermissions();
  
  // Cargar datos iniciales
  loadInitialData();
  
  // Inicializar tablero Kanban
  initKanbanBoard();
}

function getRoleDisplayName(role) {
  const names = {
    'PM': 'Project Manager',
    'TL': 'Tech Lead',
    'Developer': 'Developer',
    'QA': 'QA Engineer',
    'AgileCoach': 'Agile Coach',
    'Stakeholder': 'Stakeholder'
  };
  return names[role] || role;
}

function setupPermissions() {
  const role = currentUser?.rol;
  
  // MODIFICADO: Ampliar permisos temporalmente para pruebas (incluye TL y QA)
  const canManageUsers = ['PM', 'AgileCoach', 'TL', 'QA'].includes(role);
  const canDeleteTickets = ['PM', 'TL', 'AgileCoach'].includes(role);
  
  // Mostrar/ocultar botón de agregar usuario
  const addUserBtn = document.getElementById('addUserBtn');
  if (addUserBtn) {
    addUserBtn.style.display = canManageUsers ? 'block' : 'none';
  }
  
  // Mostrar/ocultar botón de cancelar ticket (ahora siempre visible para roles autorizados)
  const cancelTicketBtn = document.getElementById('cancelTicketBtn');
  if (cancelTicketBtn) {
    // Se gestiona dinámicamente en openTicketModal, pero aquí aseguramos visibilidad base
    cancelTicketBtn.classList.toggle('hidden', !canDeleteTickets);
  }
}

// ============================================
// CARGA DE DATOS
// ============================================

async function loadInitialData() {
  // Cargar usuarios
  const usersResult = await fetchUsers();
  if (usersResult.success) {
    usersCache = usersResult.data;
    populateUserSelects();
  }
  
  // Cargar sprints
  const sprintsResult = await fetchSprints();
  if (sprintsResult.success) {
    sprintsCache = sprintsResult.data;
    populateSprintSelects();
  }
}

function populateUserSelects() {
  const select = document.getElementById('ticketResponsable');
  if (!select) return;
  
  select.innerHTML = '<option value="">Sin asignar</option>';
  usersCache.filter(u => u.activo).forEach(user => {
    const option = document.createElement('option');
    option.value = user.id;
    option.textContent = `${user.nombre} (${user.rol})`;
    select.appendChild(option);
  });
}

function populateSprintSelects() {
  const select = document.getElementById('ticketSprint');
  if (!select) return;
  
  select.innerHTML = '<option value="">Sin sprint</option>';
  sprintsCache.filter(s => s.activo).forEach(sprint => {
    const option = document.createElement('option');
    option.value = sprint.id;
    option.textContent = `${sprint.nombre} (${sprint.ecosistema})`;
    select.appendChild(option);
  });
}

// ============================================
// MODAL DE TICKET
// ============================================

function openNewTicketModal() {
  currentTicketId = null;
  attachmentsList = [];
  
  document.getElementById('ticketModalTitle').textContent = 'Nuevo Ticket';
  document.getElementById('ticketForm').reset();
  document.getElementById('ticketId').value = '';
  document.getElementById('ticketHistorySection').classList.add('hidden');
  document.getElementById('cancelTicketBtn').classList.add('hidden');
  document.getElementById('attachmentsList').innerHTML = '';
  
  // Ocultar sección de estado para tickets nuevos
  document.getElementById('ticketStatusSection').classList.add('hidden');
  
  // Establecer ecosistema por defecto
  if (currentUser && currentUser.ecosistema !== 'General') {
    document.getElementById('ticketEcosistema').value = currentUser.ecosistema;
  }
  
  document.getElementById('ticketModal').classList.remove('hidden');
}

async function openTicketModal(ticketId) {
  currentTicketId = ticketId;
  attachmentsList = [];
  
  document.getElementById('ticketModalTitle').textContent = 'Editar Ticket';
  
  // Buscar ticket
  const ticket = allTickets.find(t => t.id === ticketId);
  if (!ticket) {
    showToast('Ticket no encontrado', 'error');
    return;
  }
  
  // Llenar formulario
  document.getElementById('ticketId').value = ticket.id;
  document.getElementById('ticketTitulo').value = ticket.titulo || '';
  document.getElementById('ticketDescripcion').value = ticket.descripcion || '';
  document.getElementById('ticketSeveridad').value = ticket.severidad || 'Media';
  
  // Convertir a string para que coincida con el option.value del select
  const responsableValue = ticket.responsableId ? String(ticket.responsableId) : '';
  console.log('Estableciendo responsable:', responsableValue, 'de ticket:', ticket);
  document.getElementById('ticketResponsable').value = responsableValue;
  
  document.getElementById('ticketEcosistema').value = ticket.ecosistema || '';
  document.getElementById('ticketSprint').value = ticket.sprintId ? String(ticket.sprintId) : '';
  document.getElementById('ticketPoints').value = ticket.storyPoints || 0;
  
  // Rellenar fecha límite si existe (formato YYYY-MM-DD o timestamp)
  let fechaLimite = '';
  if (ticket.fechaLimite || ticket.fechalimite) {
     const fl = ticket.fechaLimite || ticket.fechalimite;
     // Si viene como timestamp ISO completo, cortar solo la fecha
     fechaLimite = fl.substring(0, 10);
  }
  document.getElementById('ticketFechaLimite').value = fechaLimite;
  document.getElementById('ticketTurno').value = ticket.turnoEntrega || ticket.turnoentrega || '';
  
  // Mostrar sección de estado para tickets existentes
  document.getElementById('ticketStatusSection').classList.remove('hidden');
  document.getElementById('ticketEstado').value = ticket.estado;
  
  // Configurar selector de estado
  initStatusSelector(ticket.estado);
  
  // Mostrar/ocultar botón de cancelar ticket (Botón rojo del footer)
  const canDelete = ['PM', 'TL', 'AgileCoach'].includes(currentUser?.rol);
  const cancelBtn = document.getElementById('cancelTicketBtn');
  
  if (canDelete && ticket.estado !== 'Cancelado') {
    cancelBtn.classList.remove('hidden');
    cancelBtn.style.display = 'block'; // Asegurar display
  } else {
    cancelBtn.classList.add('hidden');
  }
  
  // Ocultar la opción de "Cancelado" del selector para evitar confusión (se usa el botón rojo)
  const cancelStatusOption = document.querySelector('.status-option[data-status="Cancelado"]');
  if (cancelStatusOption) cancelStatusOption.style.display = 'none';
  
  // Ocultar botón duplicado dentro del selector si existiera
  const cancelStatusBtn = document.getElementById('cancelStatusBtn');
  if (cancelStatusBtn) cancelStatusBtn.style.display = 'none';
  
  // Cargar historial
  await loadTicketHistory(ticketId);
  
  document.getElementById('ticketModal').classList.remove('hidden');
}

/**
 * Inicializa el selector de estado
 */
function initStatusSelector(currentStatus) {
  const selector = document.getElementById('statusSelector');
  const statusOptions = selector.querySelectorAll('.status-option');
  
  statusOptions.forEach(btn => {
    btn.classList.remove('active');
    if (btn.dataset.status === currentStatus) {
      btn.classList.add('active');
    }
    
    // Remover listeners anteriores
    btn.replaceWith(btn.cloneNode(true));
  });
  
  // Re-obtener botones y agregar listeners
  selector.querySelectorAll('.status-option').forEach(btn => {
    btn.addEventListener('click', () => selectStatus(btn.dataset.status));
    if (btn.dataset.status === currentStatus) {
      btn.classList.add('active');
    }
  });
}

/**
 * Selecciona un nuevo estado
 */
function selectStatus(status) {
  // Validar permisos para cancelar
  if (status === 'Cancelado' && currentUser?.rol !== 'PM') {
    showWarningModal('Solo un Project Manager puede eliminar/cancelar tickets');
    return;
  }
  
  // Actualizar UI
  const selector = document.getElementById('statusSelector');
  selector.querySelectorAll('.status-option').forEach(btn => {
    btn.classList.remove('active');
    if (btn.dataset.status === status) {
      btn.classList.add('active');
    }
  });
  
  document.getElementById('ticketEstado').value = status;
}

async function loadTicketHistory(ticketId) {
  const result = await fetchActivityLog(ticketId);
  
  if (!result.success) return;
  
  const historySection = document.getElementById('ticketHistorySection');
  const historyList = document.getElementById('ticketHistory');
  
  const ticketLogs = result.data.filter(l => l.ticketId === ticketId);
  
  if (ticketLogs.length === 0) {
    historySection.classList.add('hidden');
    return;
  }
  
  historySection.classList.remove('hidden');
  historyList.innerHTML = ticketLogs.map(log => `
    <div class="history-item">
      <span class="time">${formatDate(log.timestamp)}</span>
      <span class="action">
        <span class="user">${log.usuarioNombre}</span>: ${formatAction(log.accion)}
        ${log.detalleAnterior && log.detalleNuevo ? 
          `<br><small>${log.detalleAnterior} → ${log.detalleNuevo}</small>` : ''}
      </span>
    </div>
  `).join('');
}

function formatAction(action) {
  const actions = {
    'CREAR': 'creó el ticket',
    'EDITAR': 'editó el ticket',
    'CAMBIO_ESTADO': 'cambió el estado',
    'ASIGNAR': 'asignó el responsable',
    'CANCELAR': 'canceló el ticket',
    'ADJUNTAR': 'adjuntó documentación'
  };
  return actions[action] || action;
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString('es', { 
    day: '2-digit', 
    month: 'short', 
    hour: '2-digit', 
    minute: '2-digit' 
  });
}

function closeTicketModal() {
  document.getElementById('ticketModal').classList.add('hidden');
  currentTicketId = null;
}

async function saveTicket(e) {
  e.preventDefault();
  
  // Validar que hay usuario logueado
  if (!currentUser || !currentUser.id) {
    showToast('Error: No hay sesión activa', 'error');
    return;
  }
  
  const ticketData = {
    titulo: document.getElementById('ticketTitulo').value,
    descripcion: document.getElementById('ticketDescripcion').value,
    severidad: document.getElementById('ticketSeveridad').value,
    responsableId: document.getElementById('ticketResponsable').value || null,
    ecosistema: document.getElementById('ticketEcosistema').value,
    sprintId: document.getElementById('ticketSprint').value || null,
    storyPoints: parseInt(document.getElementById('ticketPoints').value) || 0,
    fechaLimite: document.getElementById('ticketFechaLimite').value || '',
    turnoEntrega: document.getElementById('ticketTurno').value || ''
  };
  
  console.log('saveTicket - currentUser:', currentUser);
  console.log('saveTicket - ticketData:', ticketData);
  console.log('saveTicket - currentTicketId:', currentTicketId);
  
  let result;
  
  if (currentTicketId) {
    // Actualizar
    ticketData.id = currentTicketId;
    
    // Si hay un nuevo estado seleccionado, primero mover el ticket
    const statusElement = document.getElementById('ticketEstado');
    const newStatus = statusElement ? statusElement.value : null;
    const currentTicket = allTickets.find(t => String(t.id) === String(currentTicketId));
    
    console.log('saveTicket - newStatus:', newStatus);
    console.log('saveTicket - currentTicket:', currentTicket);
    
    if (newStatus && currentTicket && newStatus !== currentTicket.estado) {
      // Mover ticket primero
      console.log('Moviendo ticket de', currentTicket.estado, 'a', newStatus);
      const moveResult = await moveTicketAPI(currentTicketId, newStatus, currentUser.id);
      console.log('moveTicketAPI result:', moveResult);
      
      if (!moveResult.success) {
        if (moveResult.warning) {
          showWarningModal(moveResult.error || 'Error al mover ticket');
        } else {
          showToast(moveResult.error || 'Error al mover ticket', 'error');
        }
        return;
      }
    }
    
    console.log('Actualizando ticket...');
    result = await updateTicketAPI(ticketData, currentUser.id);
  } else {
    // Crear
    console.log('Creando nuevo ticket...');
    result = await createTicketAPI(ticketData, currentUser.id);
  }
  
  console.log('Resultado final:', result);
  
  if (result.success) {
    showToast(result.message || 'Ticket guardado', 'success');
    closeTicketModal();
    loadKanbanTickets();
  } else {
    if (result.warning) {
      showWarningModal(result.error || 'Error');
    } else {
      showToast(result.error || 'Error al guardar', 'error');
    }
  }
}

async function cancelTicket() {
  if (!currentTicketId) return;
  
  if (!confirm('¿Estás seguro de cancelar este ticket?')) return;
  
  const result = await deleteTicketAPI(currentTicketId, currentUser.id);
  
  if (result.success) {
    showToast(result.message, 'success');
    closeTicketModal();
    loadKanbanTickets();
  } else {
    if (result.warning) {
      showWarningModal(result.error);
    } else {
      showToast(result.error, 'error');
    }
  }
}

function addAttachment() {
  const url = document.getElementById('newAttachmentUrl').value;
  if (!url) return;
  
  attachmentsList.push({ url, tipo: 'link' });
  renderAttachments();
  document.getElementById('newAttachmentUrl').value = '';
}

function renderAttachments() {
  const container = document.getElementById('attachmentsList');
  container.innerHTML = attachmentsList.map((att, index) => `
    <div class="attachment-item">
      <a href="${att.url}" target="_blank">${att.url.substring(0, 40)}...</a>
      <button type="button" onclick="removeLocalAttachment(${index})">✕</button>
    </div>
  `).join('');
}

function removeLocalAttachment(index) {
  attachmentsList.splice(index, 1);
  renderAttachments();
}

// ============================================
// BACKLOG
// ============================================

async function loadBacklog() {
  const ecosistema = document.getElementById('ecosystemFilter').value;
  const result = await fetchTickets(ecosistema);
  
  if (!result.success) return;
  
  const backlogTickets = result.data
    .filter(t => t.estado === 'Backlog')
    .sort((a, b) => (a.orden || 0) - (b.orden || 0));
  
  const container = document.getElementById('backlogList');
  
  container.innerHTML = backlogTickets.map((ticket, index) => `
    <div class="backlog-item" data-ticket-id="${ticket.id}">
      <div class="order">${index + 1}</div>
      <div class="backlog-item-content">
        <div class="backlog-item-title">${escapeHtml(ticket.titulo)}</div>
        <div class="backlog-item-meta">
          <span class="card-severity ${ticket.severidad.toLowerCase()}">${ticket.severidad}</span>
          · ${ticket.responsableNombre || 'Sin asignar'}
          · ${ticket.storyPoints || 0} pts
        </div>
      </div>
    </div>
  `).join('');
  
  // Inicializar Sortable para reordenar
  initBacklogSortable();
}

function initBacklogSortable() {
  const container = document.getElementById('backlogList');
  
  new Sortable(container, {
    animation: 200,
    ghostClass: 'sortable-ghost',
    onEnd: async (evt) => {
      const items = container.querySelectorAll('.backlog-item');
      const ticketIds = Array.from(items).map(item => item.dataset.ticketId);
      
      const result = await reorderBacklogAPI(ticketIds, currentUser.id);
      
      if (result.success) {
        showToast('Backlog reordenado', 'success');
      } else {
        showToast(result.error, 'error');
        loadBacklog(); // Revertir
      }
    }
  });
}

// ============================================
// ACTIVITY LOG
// ============================================

async function loadActivityLog() {
  const result = await fetchActivityLog();
  
  if (!result.success) return;
  
  const container = document.getElementById('activityList');
  
  container.innerHTML = result.data.slice(0, 50).map(log => `
    <div class="activity-item" data-ticket="${log.ticketId}">
      <div class="activity-icon">${getActionIcon(log.accion)}</div>
      <div class="activity-content">
        <div class="activity-title">
          <span class="user">${log.usuarioNombre}</span> ${formatAction(log.accion)}
          ${log.ticketId ? `en <strong>${log.ticketId}</strong>` : ''}
        </div>
        <div class="activity-meta">
          ${formatDate(log.timestamp)}
          ${log.detalleNuevo ? ` · ${log.detalleNuevo}` : ''}
        </div>
      </div>
    </div>
  `).join('');
}

function getActionIcon(action) {
  const icons = {
    'CREAR': '➕',
    'EDITAR': '✏️',
    'CAMBIO_ESTADO': '🔄',
    'ASIGNAR': '👤',
    'CANCELAR': '❌',
    'ADJUNTAR': '📎',
    'REORDENAR_BACKLOG': '📋'
  };
  return icons[action] || '📌';
}

function filterActivityLog() {
  const search = document.getElementById('activitySearch').value.toLowerCase();
  const items = document.querySelectorAll('.activity-item');
  
  items.forEach(item => {
    const text = item.textContent.toLowerCase();
    item.style.display = text.includes(search) ? 'flex' : 'none';
  });
}

// ============================================
// USERS
// ============================================

// ============================================
// USERS Y WIP
// ============================================

async function loadUsers() {
  const ecosistema = document.getElementById('ecosystemFilter').value;
  const result = await fetchUsers(ecosistema);
  
  if (!result.success) return;
  
  usersCache = result.data;
  
  // Filtrar localmente si el backend devuelve todos (por si acaso mocking o fetchUsers ignora)
  const filteredUsers = ecosistema === 'all' ? 
    usersCache : 
    usersCache.filter(u => u.ecosistema === ecosistema || u.ecosistema === 'General');

  const container = document.getElementById('usersList');
  const currentUserRole = currentUser?.rol;
  
  // MODIFICADO: Permisos ampliados para editar usuarios
  const isAdmin = ['PM', 'AgileCoach', 'TL', 'QA'].includes(currentUserRole);
  
  // Renderizar Usuarios
  container.innerHTML = filteredUsers.map(user => {
    const initials = user.nombre.split(' ').map(n => n[0]).join('').substring(0, 2);
    const activeClass = user.activo ? '' : 'style="opacity: 0.5; filter: grayscale(1);"';
    const statusLabel = user.activo ? '' : '<span style="font-size:0.7rem; color:var(--severity-urgent)">(Inactivo)</span>';
    
    return `
    <div class="user-card" ${activeClass}>
      <div class="avatar">${initials}</div>
      <div class="user-card-info">
        <div class="user-card-name">${user.nombre} ${statusLabel}</div>
        <div class="user-card-role">${getRoleDisplayName(user.rol)}</div>
        <div class="user-card-ecosystem">📍 ${user.ecosistema}</div>
        
        ${isAdmin ? `
        <div class="user-card-actions">
          <button onclick="openUserModal('${user.id}')">✏️ Editar</button>
          ${user.activo ? `<button onclick="toggleUserStatus('${user.id}', false)">🚫 Desactivar</button>` : `<button onclick="toggleUserStatus('${user.id}', true)">✅ Activar</button>`}
        </div>
        ` : ''}
      </div>
    </div>
  `}).join('');
  
  // Calcular y Renderizar WIP
  calculateAndRenderWIP();
  
  // Renderizar tickets por usuario
  console.log('loadUsers completado, llamando a renderTicketsByUser...');
  renderTicketsByUser();
}

async function calculateAndRenderWIP() {
  // Obtener todos los tickets (podríamos necesitar fetchTickets('all') si no están cargados)
  let tickets = allTickets;
  if (tickets.length === 0) {
    const result = await fetchTickets('all');
    if (result.success) tickets = result.data;
  }
  
  const wipContainer = document.getElementById('wipGrid');
  if (!wipContainer) return;
  
  // Filtros de estados que cuentan como WIP
  const wipStates = ['In Progress', 'Code Review', 'Testing'];
  
  // Calcular WIP por usuario
  const wipByUser = {};
  
  // Inicializar contadores
  usersCache.forEach(u => wipByUser[u.id] = { name: u.nombre, count: 0, points: 0 });
  
  // Sumar tickets
  tickets.forEach(t => {
    if (wipStates.includes(t.estado) && t.responsableId && wipByUser[t.responsableId]) {
      wipByUser[t.responsableId].count++;
      wipByUser[t.responsableId].points += (t.storyPoints || 0);
    }
  });
  
  // Renderizar
  const sortedWip = Object.values(wipByUser)
    .filter(u => u.count > 0)
    .sort((a, b) => b.count - a.count);
    
  if (sortedWip.length === 0) {
    wipContainer.innerHTML = '<p style="color:var(--text-secondary); col-span:3;">No hay trabajo en progreso activo.</p>';
    return;
  }

  wipContainer.innerHTML = sortedWip.map(u => `
    <div class="wip-item">
      <div class="wip-item-name">${u.name}</div>
      <div class="wip-item-count">${u.count}</div>
      <div class="wip-item-label">Tickets (${u.points} pts)</div>
    </div>
  `).join('');
  
  // También renderizar tickets por usuario
  renderTicketsByUser();
}

/**
 * Renderiza la sección de tickets asignados por usuario
 */
async function renderTicketsByUser() {
  const container = document.getElementById('ticketsByUserGrid');
  if (!container) return;
  
  try {
    console.log('renderTicketsByUser iniciado');
    
    // Obtener tickets (preferir cache global si existe reciente)
    let tickets = [];
    if (window.allTickets && window.allTickets.length > 0) {
        tickets = window.allTickets;
    } else {
        const result = await fetchTickets('all');
        if (result.success) {
            tickets = result.data;
            window.allTickets = tickets; // Actualizar cache
        }
    }
    
    if (tickets.length === 0) {
      container.innerHTML = '<p class="no-tickets-message">No hay tickets en el sistema o están cargando...</p>';
      return;
    }
    
    // Agrupar tickets por responsable
    const ticketsByUser = {};
    
    // Inicializar usuarios (asegurar que usersCache está cargado, si no, fetch)
    if (!usersCache || usersCache.length === 0) {
         const uRes = await fetchUsers();
         if (uRes.success) usersCache = uRes.data;
    }

    usersCache.forEach(u => {
      ticketsByUser[String(u.id)] = { user: u, tickets: [], inProgress: 0, blocked: 0, completed: 0 };
    });
    
    // Asignar tickets
    tickets.forEach(t => {
      const respId = t.responsableId ? String(t.responsableId) : null;
      // Si el ticket tiene responsable y ese responsable existe en nuestra lista
      if (respId && ticketsByUser[respId]) {
        ticketsByUser[respId].tickets.push(t);
        
        if (['In Progress', 'Code Review', 'Testing'].includes(t.estado)) ticketsByUser[respId].inProgress++;
        else if (t.estado === 'Blocked') ticketsByUser[respId].blocked++;
        else if (t.estado === 'Completado') ticketsByUser[respId].completed++;
      }
    });
    
    // Ordenar
    let usersWithTickets = Object.values(ticketsByUser)
      .filter(u => u.tickets.length > 0)
      .sort((a, b) => b.tickets.length - a.tickets.length);
    
    // Filtrar por rol (si no es manager)
    const isManager = !currentUser || ['PM', 'AgileCoach', 'TL', 'QA'].includes(currentUser.rol);
    
    if (!isManager && currentUser && currentUser.id) {
       const currentId = String(currentUser.id);
       usersWithTickets = usersWithTickets.filter(u => String(u.user.id) === currentId);
    }
  
    if (usersWithTickets.length === 0) {
      const msg = (!isManager && currentUser) ? 'No tienes tickets asignados actualmente.' : 'No hay tickets asignados para mostrar.';
      container.innerHTML = `<p class="no-tickets-message">${msg}</p>`;
      return;
    }
    
    // Renderizar
    container.innerHTML = usersWithTickets.map(data => {
      const user = data.user;
      const initials = user.nombre ? user.nombre.split(' ').map(n => n[0]).join('').substring(0, 2) : '?';
      const isExpanded = (String(user.id) === String(currentUser?.id)) ? 'expanded' : '';
      
      const ticketsHtml = data.tickets.map(t => {
         // Badge de ecosistema
         const ecoBadge = t.ecosistema ? `<span style="font-size:0.65rem; padding:1px 4px; border-radius:3px; background:#444; color:#ddd; margin-left:auto;">${t.ecosistema}</span>` : '';
         
         return `
        <div class="ticket-mini-card severity-${String(t.severidad || 'media').toLowerCase()}" onclick="openTicketModal('${t.id}')">
          <div class="ticket-mini-info">
            <div style="display:flex; justify-content:space-between; width:100%; align-items:center; margin-bottom:2px;">
                <span class="ticket-id">${t.id}</span>
                ${ecoBadge}
            </div>
            <div class="ticket-title">${escapeHtml(t.titulo || 'Sin título')}</div>
          </div>
          <span class="ticket-mini-status">${t.estado}</span>
        </div>
      `;
      }).join('');
      
      return `
        <div class="user-tickets-card ${isExpanded}" data-user-id="${user.id}">
          <div class="user-tickets-header" onclick="toggleUserTickets('${user.id}')">
            <div class="user-info">
              <div class="avatar">${initials}</div>
              <div class="user-details">
                <h4>${user.nombre}</h4>
                <span>${user.rol || ''} • ${data.tickets.length} tickets</span>
              </div>
            </div>
            <div class="user-tickets-stats">
              ${data.inProgress > 0 ? `<span class="stat-badge in-progress">🔄 ${data.inProgress}</span>` : ''}
              ${data.blocked > 0 ? `<span class="stat-badge blocked">🚫 ${data.blocked}</span>` : ''}
              ${data.completed > 0 ? `<span class="stat-badge completed">✅ ${data.completed}</span>` : ''}
              <span class="expand-icon">▼</span>
            </div>
          </div>
          <div class="user-tickets-list">
            ${ticketsHtml}
          </div>
        </div>
      `;
    }).join('');

  } catch (err) {
    console.error('Error en renderTicketsByUser:', err);
    container.innerHTML = `<div class="error-message">Error visualizando tickets: ${err.message}</div>`;
  }
}

/**
 * Toggle para expandir/colapsar lista de tickets de un usuario
 */
function toggleUserTickets(userId) {
  const card = document.querySelector(`.user-tickets-card[data-user-id="${userId}"]`);
  if (card) {
    card.classList.toggle('expanded');
  }
}

// Variables para control de edición
let currentUserId = null;

function openNewUserModal() {
  currentUserId = null;
  document.getElementById('userModalTitle').textContent = 'Nuevo Usuario';
  document.getElementById('userForm').reset();
  document.getElementById('userId').value = '';
  document.getElementById('userActivo').checked = true;
  document.getElementById('userModal').classList.remove('hidden');
}

function openUserModal(userId) {
  console.log('openUserModal llamado con userId:', userId);
  console.log('usersCache:', usersCache);
  
  // Convertir a string para comparación segura
  const user = usersCache.find(u => String(u.id) === String(userId));
  
  if (!user) {
    console.error('Usuario no encontrado:', userId);
    showToast('Usuario no encontrado', 'error');
    return;
  }
  
  console.log('Usuario encontrado:', user);
  
  currentUserId = user.id; // Usar el ID del usuario encontrado
  document.getElementById('userModalTitle').textContent = 'Editar Usuario';
  document.getElementById('userId').value = user.id;
  document.getElementById('userNombre').value = user.nombre;
  document.getElementById('userEmail').value = user.email;
  document.getElementById('userRol').value = user.rol;
  document.getElementById('userEcosistema').value = user.ecosistema;
  document.getElementById('userActivo').checked = user.activo === true || user.activo === 'TRUE';
  
  document.getElementById('userModal').classList.remove('hidden');
}

function closeUserModal() {
  document.getElementById('userModal').classList.add('hidden');
  currentUserId = null;
}

async function saveUser(e) {
  e.preventDefault();
  
  const userData = {
    nombre: document.getElementById('userNombre').value,
    email: document.getElementById('userEmail').value,
    rol: document.getElementById('userRol').value,
    ecosistema: document.getElementById('userEcosistema').value,
    activo: document.getElementById('userActivo').checked
  };
  
  let result;
  
  if (currentUserId) {
    // Editar
    userData.id = currentUserId;
    result = await updateUserAPI(userData, currentUser.id);
  } else {
    // Crear
    result = await createUserAPI(userData, currentUser.id);
  }
  
  if (result.success) {
    showToast('Usuario guardado correctamente', 'success');
    closeUserModal();
    loadUsers(); // Recargar lista
    loadInitialData(); // Actualizar selects globales
  } else {
    showToast(result.error, 'error');
  }
}

async function toggleUserStatus(userId, status) {
  if (!confirm(`¿Estás seguro de cambiar el estado de este usuario a ${status ? 'Activo' : 'Inactivo'}?`)) return;
  
  const user = usersCache.find(u => u.id === userId);
  if (user) {
    user.activo = status;
    const result = await updateUserAPI(user, currentUser.id);
    
    if (result.success) {
      showToast('Estado de usuario actualizado', 'success');
      loadUsers();
    } else {
      showToast(result.error || 'Error al actualizar usuario', 'error');
    }
  }
}

// ============================================
// TOASTS & WARNINGS
// ============================================

function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  const icons = { success: '✅', error: '❌', warning: '⚠️' };
  
  toast.innerHTML = `
    <span class="toast-icon">${icons[type]}</span>
    <span class="toast-message">${message}</span>
  `;
  
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.remove();
  }, 4000);
}

function showWarningModal(message) {
  document.getElementById('warningMessage').textContent = message;
  document.getElementById('warningModal').classList.remove('hidden');
}

function closeWarningModal() {
  document.getElementById('warningModal').classList.add('hidden');
}

// ============================================
// TIMELINE VIEW
// ============================================

async function loadTimeline() {
  const container = document.getElementById('timelineList');
  if (!container) return;
  
  container.innerHTML = '<div class="loading-state">Cargando timeline...</div>';
  
  try {
    // Asegurar tickets cargados
    let tickets = allTickets;
    if (!tickets || tickets.length === 0) {
      const result = await fetchTickets('all');
      if (result.success) {
        tickets = result.data;
        allTickets = tickets;
      } else {
        throw new Error(result.error || 'Error al cargar tickets');
      }
    }
    
    if (!tickets || tickets.length === 0) {
      container.innerHTML = '<p class="no-tickets-message">No hay tickets para mostrar en el timeline.</p>';
      return;
    }
    
    // Agrupar tickets
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    
    const groups = {
      overdue: { title: '🚨 Vencidos', tickets: [], class: 'overdue' },
      today: { title: '📅 Hoy', tickets: [], class: 'today' },
      thisWeek: { title: '📆 Esta Semana', tickets: [], class: 'this-week' },
      future: { title: '🚀 Futuros', tickets: [], class: 'future' },
      noDate: { title: '🔲 Sin Fecha', tickets: [], class: 'no-date' }
    };
    
    tickets.forEach(ticket => {
      try {
        if (!ticket.fechaLimite || typeof ticket.fechaLimite !== 'string') {
          groups.noDate.tickets.push(ticket);
          return;
        }
        
        // Parsear fecha límite
        const cleanDate = ticket.fechaLimite.substring(0, 10);
        const dateParts = cleanDate.split('-');
        
        if (dateParts.length !== 3) {
           groups.noDate.tickets.push(ticket);
           return;
        }

        const deadline = new Date(dateParts[0], dateParts[1] - 1, dateParts[2]);
        deadline.setHours(0, 0, 0, 0);
        
        const diffTime = deadline - now;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays < 0) {
          groups.overdue.tickets.push(ticket);
        } else if (diffDays === 0) {
          groups.today.tickets.push(ticket);
        } else if (diffDays <= 7) {
          groups.thisWeek.tickets.push(ticket);
        } else {
          groups.future.tickets.push(ticket);
        }
      } catch (e) {
        console.error('Error procesando fecha en ticket:', ticket, e);
        groups.noDate.tickets.push(ticket);
      }
    });
    
    // Renderizar
    let html = '';
    const groupOrder = ['overdue', 'today', 'thisWeek', 'future', 'noDate'];
    
    groupOrder.forEach(groupKey => {
      const group = groups[groupKey];
      if (group.tickets.length === 0) return;
      
      // Ordenar tickets dentro del grupo
      group.tickets.sort((a, b) => {
        if (!a.fechaLimite) return 1;
        if (!b.fechaLimite) return -1;
        return String(a.fechaLimite).localeCompare(String(b.fechaLimite));
      });
      
      const ticketsHtml = group.tickets.map(ticket => {
        let dateHtml = '';
        if (ticket.fechaLimite && typeof ticket.fechaLimite === 'string' && ticket.fechaLimite.length >= 10) {
          try {
            const cleanDate = ticket.fechaLimite.substring(0, 10);
            const parts = cleanDate.split('-');
            const day = parts[2];
            const dateObj = new Date(parts[0], parts[1]-1, parts[2]);
            const month = dateObj.toLocaleString('es-ES', { month: 'short' });
            
            dateHtml = `
              <div class="timeline-date-badge">
                <span class="day">${day}</span>
                <span class="month">${month}</span>
              </div>
            `;
          } catch (e) {
            dateHtml = `<div class="timeline-date-badge">??</div>`;
          }
        } else {
          dateHtml = `
            <div class="timeline-date-badge" style="opacity: 0.5">
              <span class="day">-</span>
              <span class="month">--</span>
            </div>
          `;
        }
        
        const initials = ticket.responsableNombre ? 
          ticket.responsableNombre.split(' ').map(n => n[0]).join('').substring(0, 2) : '?';
          
        // Texto de fecha + turno para el detalle
        let turnoDetail = '';
        if (ticket.turnoEntrega === 'Mañana') turnoDetail = ' • 🌅 Mañana (7am - 12pm)';
        if (ticket.turnoEntrega === 'Tarde') turnoDetail = ' • 🌇 Tarde (12pm - 5pm)';
        
        let formattedDate = 'Sin fecha';
        if (ticket.fechaLimite && typeof ticket.fechaLimite === 'string' && ticket.fechaLimite.length >= 10) {
           formattedDate = `📅 ${ticket.fechaLimite.substring(0, 10).split('-').reverse().join('/')}${turnoDetail}`;
        }
          
        return `
          <div class="timeline-item ${groupKey === 'overdue' ? 'overdue' : ''}" onclick="openTicketModal('${ticket.id}')">
            ${dateHtml}
            <div class="timeline-details">
              <h4>${escapeHtml(ticket.titulo)}</h4>
              <div class="timeline-meta" style="margin-bottom: 4px; font-weight: 500; color: var(--text-primary);">
                <span class="timeline-deadline-text">${formattedDate}</span>
              </div>
              <div class="timeline-meta">
                <span class="timeline-assignee">
                   <div class="mini-avatar">${initials}</div>
                   ${ticket.responsableNombre || 'Sin asignar'}
                </span>
                <span>•</span>
                <span class="status-badge status-${String(ticket.estado || 'Backlog').toLowerCase().replace(/\s+/g, '-')}">
                  ${ticket.estado || 'Backlog'}
                </span>
              </div>
            </div>
          </div>
        `;
      }).join('');
      
      html += `
        <div class="timeline-group">
          <div class="timeline-group-title ${group.class}">
            ${group.title} (${group.tickets.length})
          </div>
          <div class="timeline-group-content">
            ${ticketsHtml}
          </div>
        </div>
      `;
    });
    
    if (html === '') {
      html = '<p class="no-tickets-message">No hay tickets activos.</p>';
    }
    
    container.innerHTML = html;
  
  } catch (err) {
    console.error('Error cargando timeline:', err);
    container.innerHTML = `<div class="error-message">Error cargando timeline: ${err.message}. Ver consola.</div>`;
  }
}

// ============================================
// EXPORT GLOBALS
// ============================================

window.quickLogin = quickLogin;
window.logout = logout;
window.getCurrentUser = getCurrentUser;
window.openNewTicketModal = openNewTicketModal;
window.openTicketModal = openTicketModal;
window.closeTicketModal = closeTicketModal;
window.saveTicket = saveTicket;
window.cancelTicket = cancelTicket;
window.addAttachment = addAttachment;
window.removeLocalAttachment = removeLocalAttachment;
window.filterByEcosystem = filterByEcosystem;
window.filterActivityLog = filterActivityLog;
// User globals
window.openNewUserModal = openNewUserModal;
window.openUserModal = openUserModal;
window.closeUserModal = closeUserModal;
window.saveUser = saveUser;
window.toggleUserStatus = toggleUserStatus;
// Other globals
window.closeWarningModal = closeWarningModal;
window.loadBurndownChart = loadBurndownChart;
