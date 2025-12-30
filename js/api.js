/**
 * AGILETRACKER - API COMMUNICATION
 * Comunicación con el backend de Google Apps Script
 */

// ⚠️ IMPORTANTE: Reemplaza esta URL con la URL de tu Web App desplegado
const API_URL = 'https://script.google.com/macros/s/AKfycbwZZbtctxO2l6Dzf3hDApnbxQFMGDKrndqO8EqJBQedVtOB7XlrID2mRRpi13GaXY4A4Q/exec';

/**
 * Realiza una petición GET al API
 */
async function apiGet(action, params = {}) {
  try {
    const queryParams = new URLSearchParams({ action, ...params });
    const url = `${API_URL}?${queryParams.toString()}`;
    
    const response = await fetch(url, {
      method: 'GET',
      mode: 'cors'
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('API GET Error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Realiza una petición POST al API
 * NOTA: Google Apps Script tiene problemas de CORS con POST,
 * así que usamos GET con los datos en query params
 */
async function apiPost(action, body = {}) {
  try {
    // Convertir el body a query params para evitar problemas de CORS
    const queryParams = new URLSearchParams({ 
      action, 
      data: JSON.stringify(body) 
    });
    const url = `${API_URL}?${queryParams.toString()}`;
    
    console.log('API POST Request:', action, body);
    
    const response = await fetch(url, {
      method: 'GET', // Usamos GET para evitar CORS
      mode: 'cors'
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    console.log('API POST Response:', data);
    return data;
  } catch (error) {
    console.error('API POST Error:', error);
    return { success: false, error: 'Error de conexión: ' + error.message };
  }
}

// ============================================
// API FUNCTIONS - TICKETS
// ============================================

async function fetchTickets(ecosistema = 'all') {
  const result = await apiGet('getTickets', { ecosistema });
  
  if (result.success && Array.isArray(result.data)) {
    // Necesitamos normalizar los datos porque el backend devuelve minúsculas
    // y enriquecer con nombres de usuarios
    
    // Asegurar que tenemos usuarios para mapear nombres
    let usersMap = {};
    if (window.usersCache) {
      window.usersCache.forEach(u => usersMap[String(u.id)] = u.nombre);
    }
    
    result.data = result.data.map(t => {
      // Normalizar campos (manejar minúsculas del Google Sheet)
      const ticket = {
        id: String(t.id),
        titulo: t.titulo,
        descripcion: t.descripcion,
        // Mapear campos que pueden venir en minúsculas
        responsableId: t.responsableid !== undefined ? String(t.responsableid) : (t.responsableId ? String(t.responsableId) : null),
        estado: t.estado,
        severidad: t.severidad,
        ecosistema: t.ecosistema,
        sprintId: t.sprintid !== undefined ? String(t.sprintid) : (t.sprintId ? String(t.sprintId) : null),
        creadoPor: t.creadopor !== undefined ? String(t.creadopor) : (t.creadoPor ? String(t.creadoPor) : null),
        fechaCreacion: t.fechacreacion || t.fechaCreacion,
        fechaActualizacion: t.fechaactualizacion || t.fechaActualizacion,
        storyPoints: t.storypoints !== undefined ? t.storypoints : (t.storyPoints || 0),
        orden: t.orden !== undefined ? t.orden : 0,
        fechaLimite: t.fechalimite || t.fechaLimite || '',
        turnoEntrega: t.turnoentrega || t.turnoEntrega || ''
      };
      
      // Enriquecer con nombres
      if (ticket.responsableId && usersMap[ticket.responsableId]) {
        ticket.responsableNombre = usersMap[ticket.responsableId];
      }
      
      return ticket;
    });
  }
  
  return result;
}

async function fetchTicketById(id) {
  return await apiGet('getTicket', { id });
}

async function createTicketAPI(ticket, userId) {
  return await apiPost('createTicket', { ticket, userId });
}

async function updateTicketAPI(ticket, userId) {
  return await apiPost('updateTicket', { ticket, userId });
}

async function moveTicketAPI(ticketId, newStatus, userId) {
  return await apiPost('moveTicket', { ticketId, newStatus, userId });
}

async function deleteTicketAPI(ticketId, userId) {
  return await apiPost('deleteTicket', { ticketId, userId });
}

async function assignTicketAPI(ticketId, assigneeId, userId) {
  return await apiPost('assignTicket', { ticketId, assigneeId, userId });
}

// ============================================
// API FUNCTIONS - USERS
// ============================================

async function fetchUsers(ecosistema = 'all') {
  return await apiGet('getUsers', { ecosistema });
}

async function loginAPI(email) {
  return await apiGet('login', { email });
}

async function createUserAPI(user, adminId) {
  return await apiPost('createUser', { user, adminId });
}

async function updateUserAPI(user, adminId) {
  return await apiPost('updateUser', { user, adminId });
}

async function deleteUserAPI(userId, adminId) {
  return await apiPost('deleteUser', { userId, adminId });
}

// ============================================
// API FUNCTIONS - ACTIVITY LOG
// ============================================

async function fetchActivityLog(ticketId = null) {
  return await apiGet('getActivityLog', { ticketId });
}

// ============================================
// API FUNCTIONS - SPRINTS
// ============================================

async function fetchSprints(ecosistema = 'all') {
  return await apiGet('getSprints', { ecosistema });
}

async function createSprintAPI(sprint, userId) {
  return await apiPost('createSprint', { sprint, userId });
}

// ============================================
// API FUNCTIONS - METRICS
// ============================================

async function fetchMetrics(ecosistema = 'all', sprintId = null) {
  return await apiGet('getMetrics', { ecosistema, sprintId });
}

async function fetchBurndown(sprintId) {
  return await apiGet('getBurndown', { sprintId });
}

async function fetchVelocity(ecosistema = 'all') {
  return await apiGet('getVelocity', { ecosistema });
}

// ============================================
// API FUNCTIONS - ATTACHMENTS
// ============================================

async function addAttachmentAPI(ticketId, attachment, userId) {
  return await apiPost('addAttachment', { ticketId, attachment, userId });
}

async function removeAttachmentAPI(attachmentId, userId) {
  return await apiPost('removeAttachment', { attachmentId, userId });
}

// ============================================
// API FUNCTIONS - BACKLOG
// ============================================

async function reorderBacklogAPI(ticketIds, userId) {
  return await apiPost('reorderBacklog', { ticketIds, userId });
}

// ============================================
// MOCK DATA (for testing without backend)
// ============================================

const MOCK_MODE = false; // Usando backend real de Google Apps Script

const mockUsers = [
  { id: '1', nombre: 'Angela', email: 'angela@empresa.com', rol: 'PM', ecosistema: 'Motoclick', activo: true },
  { id: '2', nombre: 'Roy', email: 'roy@empresa.com', rol: 'TL', ecosistema: 'Motoclick', activo: true },
  { id: '3', nombre: 'Ariel', email: 'ariel@empresa.com', rol: 'Developer', ecosistema: 'Motoclick', activo: true },
  { id: '4', nombre: 'Gino', email: 'gino@empresa.com', rol: 'Developer', ecosistema: 'Motoclick', activo: true },
  { id: '5', nombre: 'Luis', email: 'luis@empresa.com', rol: 'Developer', ecosistema: 'Motoclick', activo: true },
  { id: '6', nombre: 'Matías', email: 'matias@empresa.com', rol: 'Developer', ecosistema: 'Motoclick', activo: true },
  { id: '7', nombre: 'Juan Pablo', email: 'juanpablo@empresa.com', rol: 'PM', ecosistema: 'Nexus', activo: true },
  { id: '8', nombre: 'Marco', email: 'marco@empresa.com', rol: 'TL', ecosistema: 'Nexus', activo: true },
  { id: '9', nombre: 'Darwin', email: 'darwin@empresa.com', rol: 'Developer', ecosistema: 'Nexus', activo: true },
  { id: '10', nombre: 'Hecvan', email: 'hecvan@empresa.com', rol: 'Developer', ecosistema: 'Nexus', activo: true },
  { id: '11', nombre: 'Brayan', email: 'brayan@empresa.com', rol: 'Developer', ecosistema: 'Nexus', activo: true },
  { id: '12', nombre: 'Kevin', email: 'kevin@empresa.com', rol: 'Developer', ecosistema: 'Nexus', activo: true },
  { id: '13', nombre: 'William', email: 'william@empresa.com', rol: 'Developer', ecosistema: 'Nexus', activo: true },
  { id: '14', nombre: 'Lia Cubana', email: 'lia@empresa.com', rol: 'QA', ecosistema: 'General', activo: true },
  { id: '15', nombre: 'Jim Requena', email: 'jim@empresa.com', rol: 'AgileCoach', ecosistema: 'General', activo: true }
];

let mockTickets = [
  { id: 'TKT-001', titulo: 'Implementar login con OAuth', descripcion: 'Agregar autenticación con Google', responsableId: '3', estado: 'In Progress', severidad: 'Alta', ecosistema: 'Motoclick', sprintId: 'SPR-1', creadoPor: '1', fechaCreacion: '2024-12-20T10:00:00Z', storyPoints: 5, orden: 0 },
  { id: 'TKT-002', titulo: 'Fix bug en carrito de compras', descripcion: 'El carrito no actualiza cantidades', responsableId: '4', estado: 'Blocked', severidad: 'Urgente', ecosistema: 'Motoclick', sprintId: 'SPR-1', creadoPor: '2', fechaCreacion: '2024-12-21T09:00:00Z', storyPoints: 3, orden: 1 },
  { id: 'TKT-003', titulo: 'Rediseñar dashboard', descripcion: 'Nuevo diseño según mockups', responsableId: '9', estado: 'Code Review', severidad: 'Media', ecosistema: 'Nexus', sprintId: 'SPR-2', creadoPor: '7', fechaCreacion: '2024-12-19T14:00:00Z', storyPoints: 8, orden: 0 },
  { id: 'TKT-004', titulo: 'Optimizar queries de reportes', descripcion: 'Mejorar performance', responsableId: '10', estado: 'Testing', severidad: 'Alta', ecosistema: 'Nexus', sprintId: 'SPR-2', creadoPor: '8', fechaCreacion: '2024-12-18T11:00:00Z', storyPoints: 5, orden: 1 },
  { id: 'TKT-005', titulo: 'Documentar API REST', descripcion: 'Crear documentación Swagger', responsableId: null, estado: 'Backlog', severidad: 'Baja', ecosistema: 'Motoclick', sprintId: null, creadoPor: '1', fechaCreacion: '2024-12-22T08:00:00Z', storyPoints: 3, orden: 2 },
  { id: 'TKT-006', titulo: 'Implementar notificaciones push', descripcion: 'Sistema de notificaciones en tiempo real', responsableId: '5', estado: 'Sprint Backlog', severidad: 'Media', ecosistema: 'Motoclick', sprintId: 'SPR-1', creadoPor: '2', fechaCreacion: '2024-12-23T10:00:00Z', storyPoints: 8, orden: 3 },
  { id: 'TKT-007', titulo: 'Corregir validaciones de formulario', descripcion: 'Varios campos no validan correctamente', responsableId: '11', estado: 'Completado', severidad: 'Media', ecosistema: 'Nexus', sprintId: 'SPR-2', creadoPor: '8', fechaCreacion: '2024-12-15T09:00:00Z', storyPoints: 2, orden: 2 }
];

let mockActivityLog = [
  { id: 'LOG-001', ticketId: 'TKT-001', usuarioId: '1', accion: 'CREAR', detalleAnterior: null, detalleNuevo: 'Ticket creado', timestamp: '2024-12-20T10:00:00Z' },
  { id: 'LOG-002', ticketId: 'TKT-001', usuarioId: '2', accion: 'ASIGNAR', detalleAnterior: 'Sin asignar', detalleNuevo: 'Ariel', timestamp: '2024-12-20T10:30:00Z' },
  { id: 'LOG-003', ticketId: 'TKT-001', usuarioId: '3', accion: 'CAMBIO_ESTADO', detalleAnterior: 'Backlog', detalleNuevo: 'In Progress', timestamp: '2024-12-21T08:00:00Z' },
  { id: 'LOG-004', ticketId: 'TKT-002', usuarioId: '2', accion: 'CREAR', detalleAnterior: null, detalleNuevo: 'Ticket creado', timestamp: '2024-12-21T09:00:00Z' },
  { id: 'LOG-005', ticketId: 'TKT-002', usuarioId: '4', accion: 'CAMBIO_ESTADO', detalleAnterior: 'In Progress', detalleNuevo: 'Blocked', timestamp: '2024-12-22T14:00:00Z' }
];

const mockSprints = [
  { id: 'SPR-1', nombre: 'Sprint 1 - Diciembre', fechaInicio: '2024-12-16', fechaFin: '2024-12-30', ecosistema: 'Motoclick', activo: true },
  { id: 'SPR-2', nombre: 'Sprint 1 - Diciembre', fechaInicio: '2024-12-16', fechaFin: '2024-12-30', ecosistema: 'Nexus', activo: true }
];

// Override API functions with mock data when in mock mode
if (MOCK_MODE) {
  window.fetchTickets = async (ecosistema) => {
    let tickets = [...mockTickets];
    if (ecosistema && ecosistema !== 'all') {
      tickets = tickets.filter(t => t.ecosistema === ecosistema);
    }
    // Enriquecer con nombres
    tickets = tickets.map(t => ({
      ...t,
      responsableNombre: mockUsers.find(u => u.id === t.responsableId)?.nombre || 'Sin asignar',
      creadorNombre: mockUsers.find(u => u.id === t.creadoPor)?.nombre || 'Desconocido'
    }));
    return { success: true, data: tickets };
  };
  
  window.fetchUsers = async () => ({ success: true, data: mockUsers });
  
  window.loginAPI = async (email) => {
    const user = mockUsers.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (user) return { success: true, data: user };
    return { success: false, error: 'Usuario no encontrado' };
  };
  
  window.fetchActivityLog = async () => {
    const logs = mockActivityLog.map(l => ({
      ...l,
      usuarioNombre: mockUsers.find(u => u.id === l.usuarioId)?.nombre || 'Sistema'
    }));
    return { success: true, data: logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)) };
  };
  
  window.fetchSprints = async () => ({ success: true, data: mockSprints });
  
  window.fetchMetrics = async () => ({
    success: true,
    data: {
      totalTickets: mockTickets.length,
      byStatus: mockTickets.reduce((acc, t) => { acc[t.estado] = (acc[t.estado] || 0) + 1; return acc; }, {}),
      bySeverity: mockTickets.reduce((acc, t) => { acc[t.severidad] = (acc[t.severidad] || 0) + 1; return acc; }, {}),
      storyPoints: { total: mockTickets.reduce((s, t) => s + (t.storyPoints || 0), 0), completed: mockTickets.filter(t => t.estado === 'Completado').reduce((s, t) => s + (t.storyPoints || 0), 0) },
      wip: mockTickets.filter(t => ['In Progress', 'Code Review', 'Testing'].includes(t.estado)).length,
      blocked: mockTickets.filter(t => t.estado === 'Blocked').length
    }
  });
  
  window.moveTicketAPI = async (ticketId, newStatus, userId) => {
    const user = mockUsers.find(u => u.id === userId);
    const ticket = mockTickets.find(t => t.id === ticketId);
    
    if (!ticket) return { success: false, error: 'Ticket no encontrado' };
    
    // Validar permisos
    if (newStatus === 'Cancelado' && user.rol !== 'PM') {
      return { success: false, error: 'Solo un Project Manager puede cancelar tickets', warning: true };
    }
    
    if (user.rol === 'QA' && !['Testing', 'Staging', 'Completado', 'Blocked'].includes(newStatus)) {
      return { success: false, error: 'QA solo puede mover tickets hacia/desde Testing', warning: true };
    }
    
    const oldStatus = ticket.estado;
    ticket.estado = newStatus;
    
    mockActivityLog.push({
      id: 'LOG-' + Date.now(),
      ticketId: ticketId,
      usuarioId: userId,
      accion: 'CAMBIO_ESTADO',
      detalleAnterior: oldStatus,
      detalleNuevo: newStatus,
      timestamp: new Date().toISOString()
    });
    
    return { success: true, data: ticket, message: `Ticket movido de ${oldStatus} a ${newStatus}` };
  };
  
  window.createTicketAPI = async (ticketData, userId) => {
    const newTicket = {
      id: 'TKT-' + Date.now().toString(36).toUpperCase(),
      ...ticketData,
      estado: 'Backlog',
      creadoPor: userId,
      fechaCreacion: new Date().toISOString(),
      orden: mockTickets.length
    };
    mockTickets.push(newTicket);
    
    mockActivityLog.push({
      id: 'LOG-' + Date.now(),
      ticketId: newTicket.id,
      usuarioId: userId,
      accion: 'CREAR',
      detalleAnterior: null,
      detalleNuevo: 'Ticket creado',
      timestamp: new Date().toISOString()
    });
    
    return { success: true, data: newTicket, message: 'Ticket creado exitosamente' };
  };
  
  window.updateTicketAPI = async (ticketData, userId) => {
    const index = mockTickets.findIndex(t => t.id === ticketData.id);
    if (index === -1) return { success: false, error: 'Ticket no encontrado' };
    
    mockTickets[index] = { ...mockTickets[index], ...ticketData };
    
    mockActivityLog.push({
      id: 'LOG-' + Date.now(),
      ticketId: ticketData.id,
      usuarioId: userId,
      accion: 'EDITAR',
      detalleAnterior: null,
      detalleNuevo: 'Ticket actualizado',
      timestamp: new Date().toISOString()
    });
    
    return { success: true, data: mockTickets[index], message: 'Ticket actualizado' };
  };
  
  window.deleteTicketAPI = async (ticketId, userId) => {
    const user = mockUsers.find(u => u.id === userId);
    if (user.rol !== 'PM') {
      return { success: false, error: 'Solo un Project Manager puede cancelar tickets', warning: true };
    }
    
    const ticket = mockTickets.find(t => t.id === ticketId);
    if (ticket) {
      ticket.estado = 'Cancelado';
      
      mockActivityLog.push({
        id: 'LOG-' + Date.now(),
        ticketId: ticketId,
        usuarioId: userId,
        accion: 'CANCELAR',
        detalleAnterior: null,
        detalleNuevo: 'Cancelado',
        timestamp: new Date().toISOString()
      });
    }
    
    return { success: true, message: 'Ticket cancelado' };
  };
  
  window.updateUserAPI = async (userData, adminId) => {
    const index = mockUsers.findIndex(u => u.id === userData.id);
    if (index === -1) return { success: false, error: 'Usuario no encontrado' };
    
    mockUsers[index] = { ...mockUsers[index], ...userData };
    
    return { success: true, message: 'Usuario actualizado', data: mockUsers[index] };
  };
  
  window.createUserAPI = async (userData, adminId) => {
    const newUser = {
      id: (mockUsers.length + 1).toString(),
      ...userData
    };
    mockUsers.push(newUser);
    return { success: true, message: 'Usuario creado', data: newUser };
  };

  window.reorderBacklogAPI = async (ticketIds, userId) => {
    ticketIds.forEach((id, index) => {
      const ticket = mockTickets.find(t => t.id === id);
      if (ticket) ticket.orden = index;
    });
    return { success: true, message: 'Backlog reordenado' };
  };
}
