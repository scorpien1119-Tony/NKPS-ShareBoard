import { getAdminToken, getClientId } from './identity.js';

async function request(url, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'x-client-id': getClientId(),
    ...(options.headers || {}),
  };

  const adminToken = getAdminToken();
  if (adminToken) {
    headers.Authorization = `Bearer ${adminToken}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `請求失敗 (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  checkAdmin: () => request('/api/admin/status'),
  loginAdmin: (pin) => request('/api/admin/login', { method: 'POST', body: { pin } }),

  listBoards: () => request('/api/boards'),
  createBoard: (payload) => request('/api/boards', { method: 'POST', body: payload }),
  getBoard: (boardId) => request(`/api/boards/${boardId}`),
  updateBoard: (boardId, payload) =>
    request(`/api/boards/${boardId}`, { method: 'PATCH', body: payload }),
  deleteBoard: (boardId) => request(`/api/boards/${boardId}`, { method: 'DELETE' }),

  createPost: (boardId, payload) =>
    request(`/api/boards/${boardId}/posts`, { method: 'POST', body: payload }),
  updatePost: (boardId, postId, payload, editToken) =>
    request(`/api/boards/${boardId}/posts/${postId}`, {
      method: 'PATCH',
      headers: editToken ? { 'x-edit-token': editToken } : {},
      body: payload,
    }),
  deletePost: (boardId, postId, editToken) =>
    request(`/api/boards/${boardId}/posts/${postId}`, {
      method: 'DELETE',
      headers: editToken ? { 'x-edit-token': editToken } : {},
    }),
  toggleLike: (boardId, postId) =>
    request(`/api/boards/${boardId}/posts/${postId}/like`, {
      method: 'POST',
      body: { clientId: getClientId() },
    }),

  createComment: (boardId, postId, payload) =>
    request(`/api/boards/${boardId}/posts/${postId}/comments`, {
      method: 'POST',
      body: payload,
    }),
  deleteComment: (boardId, postId, commentId, editToken) =>
    request(`/api/boards/${boardId}/posts/${postId}/comments/${commentId}`, {
      method: 'DELETE',
      headers: editToken ? { 'x-edit-token': editToken } : {},
    }),
};

export function subscribeEvents(url, onRefresh, onStatus) {
  let es;
  try {
    es = new EventSource(url);
    es.addEventListener('connected', () => onStatus?.('live'));
    es.addEventListener('refresh', (e) => {
      try {
        onRefresh?.(JSON.parse(e.data));
      } catch {
        onRefresh?.({});
      }
    });
    es.addEventListener('board_updated', (e) => {
      try {
        onRefresh?.(JSON.parse(e.data));
      } catch {
        onRefresh?.({});
      }
    });
    es.addEventListener('boards_updated', (e) => {
      try {
        onRefresh?.(JSON.parse(e.data));
      } catch {
        onRefresh?.({});
      }
    });
    es.onerror = () => onStatus?.('reconnecting');
  } catch {
    onStatus?.('offline');
  }
  return () => {
    if (es) es.close();
  };
}
