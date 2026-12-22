/* ==========================================================================
   Briefly AI – Frontend API Client & Security Utilities
   ========================================================================== */
(function (global) {
  'use strict';

  const TOKEN_KEY = 'briefly_ai_token';
  const USER_KEY = 'briefly_ai_user';

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch {
      return '';
    }
  }

  function setSession(token, user) {
    try {
      if (token) {
        localStorage.setItem(TOKEN_KEY, token);
        localStorage.setItem(USER_KEY, JSON.stringify(user || {}));
      } else {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }

  function getStoredUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async function request(path, options = {}) {
    const token = getToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`/api${path}`, {
      ...options,
      headers
    });

    let data = null;
    try {
      data = await res.json();
    } catch {
      data = { success: false, error: 'Invalid server response.' };
    }

    if (!res.ok) {
      const err = new Error(data?.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.payload = data;
      throw err;
    }

    return data;
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);

    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 250ms ease';
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  async function copyText(text, successMsg = 'Copied to clipboard!') {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg, 'success');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast(successMsg, 'success');
      } catch {
        showToast('Unable to copy automatically. Please copy manually.', 'error');
      }
      ta.remove();
    }
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    try {
      return new Date(dateStr).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch {
      return '';
    }
  }

  const api = {
    escapeHtml,
    escapeRegExp,
    getToken,
    setSession,
    getStoredUser,
    showToast,
    copyText,
    formatDate,
    health: () => request('/health'),
    register: (payload) =>
      request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
    login: (payload) =>
      request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
    me: () => request('/auth/me'),
    analyze: (payload) =>
      request('/analyze', { method: 'POST', body: JSON.stringify(payload) }),
    aiReview: (payload) =>
      request('/ai-review', { method: 'POST', body: JSON.stringify(payload) }),
    listProjects: () => request('/projects'),
    getAnalytics: () => request('/projects/analytics'),
    getProject: (id) => request(`/projects/${encodeURIComponent(id)}`),
    projectAssistant: (id, payload) =>
  request(`/projects/${encodeURIComponent(id)}/assistant`, {
    method: 'POST',
    body: JSON.stringify(payload)
  }),
    createProject: (payload) =>
      request('/projects', { method: 'POST', body: JSON.stringify(payload) }),
    updateProject: (id, payload) =>
      request(`/projects/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
    deleteProject: (id) =>
      request(`/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    addAnswer: (projectId, payload) =>
      request(`/projects/${encodeURIComponent(projectId)}/answers`, {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    updateAnswer: (projectId, answerId, payload) =>
      request(`/projects/${encodeURIComponent(projectId)}/answers/${encodeURIComponent(answerId)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      }),
    deleteAnswer: (projectId, answerId) =>
      request(`/projects/${encodeURIComponent(projectId)}/answers/${encodeURIComponent(answerId)}`, {
        method: 'DELETE'
      })
  };

  global.BrieflyAPI = api;
})(window);
