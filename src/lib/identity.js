const PROFILE_KEY = 'nkps_sb_profile';
const CLIENT_ID_KEY = 'nkps_sb_client_id';
const ADMIN_TOKEN_KEY = 'nkps_sb_admin_token';
const POST_TOKENS_KEY = 'nkps_sb_post_tokens';
const COMMENT_TOKENS_KEY = 'nkps_sb_comment_tokens';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function getClientId() {
  let id = localStorage.getItem(CLIENT_ID_KEY);
  if (!id) {
    id = `dev_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    localStorage.setItem(CLIENT_ID_KEY, id);
  }
  return id;
}

export function getProfile() {
  return readJson(PROFILE_KEY, {
    seatNo: '',
    authorName: '',
    avatar: '/assets/avatars/avatar-1.png',
  });
}

export function saveProfile(profile) {
  const next = {
    seatNo: (profile.seatNo || '').trim().slice(0, 20),
    authorName: (profile.authorName || '').trim().slice(0, 30),
    avatar: profile.avatar || '/assets/avatars/avatar-1.png',
  };
  writeJson(PROFILE_KEY, next);
  return next;
}

export function getAdminToken() {
  return localStorage.getItem(ADMIN_TOKEN_KEY) || '';
}

export function setAdminToken(token) {
  if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
  else localStorage.removeItem(ADMIN_TOKEN_KEY);
}

export function getPostToken(postId) {
  const map = readJson(POST_TOKENS_KEY, {});
  return map[postId] || '';
}

export function savePostToken(postId, token) {
  if (!postId || !token) return;
  const map = readJson(POST_TOKENS_KEY, {});
  map[postId] = token;
  writeJson(POST_TOKENS_KEY, map);
}

export function getCommentToken(commentId) {
  const map = readJson(COMMENT_TOKENS_KEY, {});
  return map[commentId] || '';
}

export function saveCommentToken(commentId, token) {
  if (!commentId || !token) return;
  const map = readJson(COMMENT_TOKENS_KEY, {});
  map[commentId] = token;
  writeJson(COMMENT_TOKENS_KEY, map);
}
