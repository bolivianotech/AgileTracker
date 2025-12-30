/**
 * AGILETRACKER - KANBAN BOARD
 * Funcionalidad de drag & drop para el tablero
 */

// Estados del tablero Kanban
const KANBAN_STATES = [
  { id: 'Backlog', name: 'Backlog', icon: '📥', class: 'column-backlog' },
  { id: 'Sprint Backlog', name: 'Sprint Backlog', icon: '📋', class: 'column-sprint-backlog' },
  { id: 'In Progress', name: 'In Progress', icon: '🔄', class: 'column-in-progress' },
  { id: 'Blocked', name: 'Blocked', icon: '🚫', class: 'column-blocked' },
  { id: 'Code Review', name: 'Code Review', icon: '👀', class: 'column-code-review' },
  { id: 'Testing', name: 'Testing', icon: '🧪', class: 'column-testing' },
  { id: 'Staging', name: 'Staging', icon: '🎭', class: 'column-staging' },
  { id: 'Completado', name: 'Completado', icon: '✅', class: 'column-completado' },
  { id: 'Cancelado', name: 'Cancelado', icon: '❌', class: 'column-cancelado' }
];

let sortableInstances = [];
let allTickets = [];

/**
 * Inicializa el tablero Kanban
 */
function initKanbanBoard() {
  const board = document.getElementById('kanbanBoard');
  board.innerHTML = '';
  
  // Crear columnas
  KANBAN_STATES.forEach(state => {
    const column = createKanbanColumn(state);
    board.appendChild(column);
  });
  
  // Cargar tickets
  loadKanbanTickets();
  
  // Habilitar scroll horizontal con rueda del ratón
  board.addEventListener('wheel', (evt) => {
    if (evt.deltaY !== 0) {
      evt.preventDefault();
      board.scrollLeft += evt.deltaY;
    }
  });
}

/**
 * Crea una columna del Kanban
 */
function createKanbanColumn(state) {
  const column = document.createElement('div');
  column.className = `kanban-column ${state.class}`;
  column.dataset.status = state.id;
  
  column.innerHTML = `
    <div class="column-header">
      <div class="column-title">
        <span class="status-dot"></span>
        <span>${state.icon} ${state.name}</span>
      </div>
      <span class="column-count" data-count="${state.id}">0</span>
    </div>
    <div class="column-cards" id="cards-${state.id.replace(/\s+/g, '-').toLowerCase()}">
    </div>
  `;
  
  return column;
}

/**
 * Carga los tickets en el tablero
 */
/**
 * Carga los tickets en el tablero
 */
async function loadKanbanTickets() {
  // Asegurar que los usuarios están cargados para poder mostrar nombres
  if (!window.usersCache || window.usersCache.length === 0) {
    console.log('Cargando usuarios antes de tickets...');
    const usersResult = await apiGet('getUsers');
    if (usersResult.success) {
      window.usersCache = usersResult.data;
      console.log('Usuarios cargados:', window.usersCache.length);
    }
  }

  const ecosistema = document.getElementById('ecosystemFilter').value;
  const result = await fetchTickets(ecosistema);
  
  if (!result.success) {
    showToast('Error al cargar tickets', 'error');
    return;
  }
  
  allTickets = result.data;
  renderKanbanTickets();
  initSortable();
  
  // Actualizar contadores por usuario si es necesario
  if (typeof updateColumnCounts === 'function') {
      updateColumnCounts();
  }
}

/**
 * Renderiza los tickets en las columnas
 */
function renderKanbanTickets() {
  // Limpiar columnas
  KANBAN_STATES.forEach(state => {
    const cardsContainer = document.getElementById(`cards-${state.id.replace(/\s+/g, '-').toLowerCase()}`);
    if (cardsContainer) {
      cardsContainer.innerHTML = '';
    }
  });
  
  // Agrupar tickets por estado
  const ticketsByStatus = {};
  KANBAN_STATES.forEach(state => {
    ticketsByStatus[state.id] = allTickets.filter(t => t.estado === state.id);
  });
  
  // Renderizar tickets y actualizar contadores
  KANBAN_STATES.forEach(state => {
    const cardsContainer = document.getElementById(`cards-${state.id.replace(/\s+/g, '-').toLowerCase()}`);
    const tickets = ticketsByStatus[state.id];
    
    // Actualizar contador
    const countElement = document.querySelector(`[data-count="${state.id}"]`);
    if (countElement) {
      countElement.textContent = tickets.length;
    }
    
    // Renderizar cards
    tickets.forEach(ticket => {
      const card = createKanbanCard(ticket);
      cardsContainer.appendChild(card);
    });
  });
}

/**
 * Crea una tarjeta de ticket
 */
function createKanbanCard(ticket) {
  console.log('createKanbanCard - ticket:', ticket);
  
  const card = document.createElement('div');
  card.className = `kanban-card severity-${(ticket.severidad || 'media').toLowerCase()}`;
  
  // Asegurar que el ID sea string y esté definido
  const ticketIdValue = ticket.id !== undefined && ticket.id !== null ? String(ticket.id) : '';
  card.dataset.ticketId = ticketIdValue;
  
  console.log('Card ticketId asignado:', ticketIdValue);
  
  card.onclick = () => openTicketModal(ticketIdValue);
  
  const initials = ticket.responsableNombre ? 
    ticket.responsableNombre.split(' ').map(n => n[0]).join('').substring(0, 2) : 
    '?';
  
  // Lógica para badge de fecha límite
  let deadlineHtml = '';
  if (ticket.fechaLimite) {
     const today = new Date();
     today.setHours(0,0,0,0);
     
     // Asegurar que solo tomamos la parte YYYY-MM-DD
     const cleanDate = ticket.fechaLimite.substring(0, 10);
     const parts = cleanDate.split('-');
     
     // Asegurar que tenemos partes válidas
     if (parts.length === 3) {
         const deadline = new Date(parts[0], parts[1]-1, parts[2]); 
         deadline.setHours(0,0,0,0);
         
         const diffTime = deadline - today;
         const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
         
         let deadlineClass = '';
         if (diffDays < 0) deadlineClass = 'overdue';
         else if (diffDays === 0) deadlineClass = 'today';
         
         // Nuevo formato solicitado: dd/mm/yyyy
         const formattedDate = `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`;
         
         // Texto de turno
         let turnoText = '';
         if (ticket.turnoEntrega === 'Mañana') turnoText = ' Mañana (7am - 12pm)';
         else if (ticket.turnoEntrega === 'Tarde') turnoText = ' Tarde (12pm - 5pm)';
         
         deadlineHtml = `
           <div class="card-deadline ${deadlineClass}">
             <span>📅 ${formattedDate}${turnoText}</span>
           </div>
         `;
     }
  }
  
  card.innerHTML = `
    <div class="card-header">
      <div class="card-header-top" style="display:flex; justify-content:space-between; margin-bottom:4px;">
         <span class="card-id">${ticket.id}</span>
         <span class="ecosystem-badge" style="font-size:0.7rem; padding:2px 6px; border-radius:4px; background:var(--bg-tertiary); color:var(--text-secondary);">${ticket.ecosistema || 'N/A'}</span>
      </div>
      <span class="card-severity ${ticket.severidad.toLowerCase()}">${getSeverityLabel(ticket.severidad)}</span>
    </div>
    <h4 class="card-title">${escapeHtml(ticket.titulo)}</h4>
    ${deadlineHtml}
    <div class="card-footer">
      <div class="card-assignee">
        <div class="mini-avatar">${initials}</div>
        <span>${ticket.responsableNombre || 'Sin asignar'}</span>
      </div>
      ${ticket.storyPoints ? `<span class="card-points">${ticket.storyPoints} pts</span>` : ''}
    </div>
  `;
  
  return card;
}

/**
 * Inicializa Sortable.js para drag & drop
 */
function initSortable() {
  console.log('Inicializando Sortable.js...');
  
  // Destruir instancias anteriores
  if (sortableInstances) {
     sortableInstances.forEach(instance => instance.destroy());
  }
  sortableInstances = [];
  
  // Crear nuevas instancias para cada columna
  KANBAN_STATES.forEach(state => {
    const containerId = `cards-${state.id.replace(/\s+/g, '-').toLowerCase()}`;
    const container = document.getElementById(containerId);
    
    if (container) {
      console.log(`Sortable vinculado a: ${containerId}`);
      const sortable = new Sortable(container, {
        group: 'kanban', // Permite mover entre listas del mismo grupo
        animation: 200,
        ghostClass: 'sortable-ghost', // Clase para el elemento fantasma
        chosenClass: 'sortable-chosen', // Clase para el elemento seleccionado
        dragClass: 'dragging', // Clase para el elemento siendo arrastrado
        delay: 100, // Pequeño retraso para evitar drags accidentales al hacer click
        delayOnTouchOnly: true,
        onEnd: handleDragEnd
      });
      sortableInstances.push(sortable);
    } else {
      console.warn(`Contenedor no encontrado para Sortable: ${containerId}`);
    }
  });
}

/**
 * Maneja el fin del drag & drop
 */
async function handleDragEnd(evt) {
  const ticketId = evt.item.dataset.ticketId;
  const newStatus = getStatusFromContainerId(evt.to.id);
  const oldStatus = getStatusFromContainerId(evt.from.id);
  
  console.log('handleDragEnd - ticketId:', ticketId, 'newStatus:', newStatus, 'oldStatus:', oldStatus);
  
  // Validar que tenemos un ticketId válido
  if (!ticketId || ticketId === 'undefined' || ticketId === 'null') {
    console.error('Error: ticketId no válido:', ticketId);
    showToast('Error: No se pudo identificar el ticket', 'error');
    loadKanbanTickets();
    return;
  }
  
  if (newStatus === oldStatus) return;
  
  const currentUser = getCurrentUser();
  if (!currentUser) {
    showToast('Debes iniciar sesión', 'error');
    loadKanbanTickets(); // Revertir
    return;
  }
  
  console.log('Moviendo ticket', ticketId, 'de', oldStatus, 'a', newStatus, 'por usuario', currentUser.id);
  
  // Intentar mover el ticket
  const result = await moveTicketAPI(ticketId, newStatus, currentUser.id);
  
  console.log('moveTicketAPI result:', result);
  
  if (!result.success) {
    if (result.warning) {
      showWarningModal(result.error);
    } else {
      showToast(result.error, 'error');
    }
    loadKanbanTickets(); // Revertir
    return;
  }
  
  showToast(result.message, 'success');
  
  // Actualizar ticket local - usar comparación flexible
  const ticket = allTickets.find(t => String(t.id) === String(ticketId));
  if (ticket) {
    ticket.estado = newStatus;
  }
  
  // Actualizar contadores
  updateColumnCounts();
}

/**
 * Obtiene el estado desde el ID del contenedor
 */
function getStatusFromContainerId(containerId) {
  const statusMap = {
    'cards-backlog': 'Backlog',
    'cards-sprint-backlog': 'Sprint Backlog',
    'cards-in-progress': 'In Progress',
    'cards-blocked': 'Blocked',
    'cards-code-review': 'Code Review',
    'cards-testing': 'Testing',
    'cards-staging': 'Staging',
    'cards-completado': 'Completado',
    'cards-cancelado': 'Cancelado'
  };
  return statusMap[containerId] || 'Backlog';
}

/**
 * Actualiza los contadores de las columnas
 */
function updateColumnCounts() {
  KANBAN_STATES.forEach(state => {
    const count = allTickets.filter(t => t.estado === state.id).length;
    const countElement = document.querySelector(`[data-count="${state.id}"]`);
    if (countElement) {
      countElement.textContent = count;
    }
  });
}

/**
 * Obtiene la etiqueta de severidad
 */
function getSeverityLabel(severity) {
  const labels = {
    'Urgente': '🔴 Urgente',
    'Alta': '🟠 Alta',
    'Media': '🟡 Media',
    'Baja': '🟢 Baja'
  };
  return labels[severity] || severity;
}

/**
 * Escapa HTML para prevenir XSS
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Filtra tickets por ecosistema
 */
/**
 * Filtra tickets por ecosistema
 */
function filterByEcosystem() {
  loadKanbanTickets();
  
  // Recargar otras vistas si están activas o para tener datos frescos
  const activeView = document.querySelector('.nav-item.active')?.dataset.view;
  
  if (activeView === 'users') {
    loadUsers();
  } else if (activeView === 'backlog') {
    loadBacklog(); // Asumiendo que esta función existe globalmente o en otro script
  } else if (activeView === 'metrics') {
    initCharts(); // Asumiendo que esta función existe globalmente
  }
}
