import compression from 'compression';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  createAdminToken,
  extractAdminStatus,
  generateEditToken,
  hashToken,
  isUsingDefaultPin,
  verifyEditToken,
  verifyPin,
} from './auth.js';
import { broadcastBoard, broadcastGlobal, subscribeBoard } from './sse.js';
import { createStore } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT) || 8080;

const ALLOWED_AVATARS = new Set([
  '/assets/avatars/avatar-1.png',
  '/assets/avatars/avatar-2.png',
  '/assets/avatars/avatar-3.png',
  '/assets/avatars/avatar-4.png',
  '/assets/avatars/avatar-5.png',
  '/assets/avatars/avatar-6.png',
]);

function cleanText(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function safeAvatar(avatar) {
  return ALLOWED_AVATARS.has(avatar) ? avatar : '/assets/avatars/avatar-1.png';
}

function getClientId(req) {
  const raw = req.headers['x-client-id'] || req.query.clientId || '';
  return typeof raw === 'string' ? raw.slice(0, 64) : '';
}

function getEditToken(req) {
  const raw = req.headers['x-edit-token'] || req.body?.editToken || '';
  return typeof raw === 'string' ? raw.trim() : '';
}

async function start() {
  const store = await createStore();
  const app = express();

  app.disable('x-powered-by');
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));

  // Basic security headers
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Health & config
  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      storage: store.kind,
      usingDefaultPin: isUsingDefaultPin(),
    });
  });

  // Media serving
  if (store.uploadDir) {
    app.use(
      '/api/uploads',
      express.static(store.uploadDir, {
        maxAge: '365d',
        immutable: true,
      })
    );
  }

  app.get('/api/media/:mediaId', async (req, res, next) => {
    try {
      const media = await store.getMedia(req.params.mediaId);
      if (!media) return res.status(404).end();
      res.setHeader('Content-Type', media.contentType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(media.buffer);
    } catch (err) {
      next(err);
    }
  });

  // Admin authentication
  app.get('/api/admin/status', (req, res) => {
    res.json({
      isAdmin: extractAdminStatus(req),
      usingDefaultPin: isUsingDefaultPin(),
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const pin = cleanText(req.body?.pin, 64);
    if (!verifyPin(pin)) {
      return res.status(401).json({ error: '老師管理密碼不正確，請再試一次' });
    }
    const token = createAdminToken();
    res.json({ token, isAdmin: true });
  });

  // SSE live updates
  app.get('/api/events', (req, res) => {
    const cleanup = subscribeBoard('__home__', res);
    req.on('close', cleanup);
  });

  app.get('/api/boards/:boardId/events', (req, res) => {
    const { boardId } = req.params;
    const cleanupSse = subscribeBoard(boardId, res);
    // For multi-instance Cloud Run with Firestore, also trigger refresh on doc changes
    const cleanupWatch = store.watchBoard(boardId, () => {
      broadcastBoard(boardId, 'refresh', { boardId });
    });
    req.on('close', () => {
      cleanupWatch();
      cleanupSse();
    });
  });

  // Boards API
  app.get('/api/boards', async (req, res, next) => {
    try {
      const boards = await store.listBoards();
      res.json({ boards });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/boards', async (req, res, next) => {
    try {
      if (!extractAdminStatus(req)) {
        return res.status(403).json({ error: '請先切換至老師管理模式才能建立看板' });
      }
      const title = cleanText(req.body?.title, 60);
      if (!title) return res.status(400).json({ error: '請輸入看板名稱' });
      const description = cleanText(req.body?.description, 200);
      const accent = cleanText(req.body?.accent, 20) || 'butter';
      const locked = Boolean(req.body?.locked);
      const board = await store.createBoard({ title, description, accent, locked });
      broadcastGlobal('boards_updated', { boardId: board.id });
      res.status(201).json({ board });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/boards/:boardId', async (req, res, next) => {
    try {
      const board = await store.getBoard(req.params.boardId);
      if (!board) return res.status(404).json({ error: '找不到這個看板' });
      const posts = await store.listPosts(req.params.boardId, getClientId(req));
      res.json({ board, posts });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/boards/:boardId', async (req, res, next) => {
    try {
      if (!extractAdminStatus(req)) {
        return res.status(403).json({ error: '需要老師管理權限' });
      }
      const patch = {};
      if (req.body?.title !== undefined) {
        const title = cleanText(req.body.title, 60);
        if (!title) return res.status(400).json({ error: '看板名稱不能為空' });
        patch.title = title;
      }
      if (req.body?.description !== undefined) {
        patch.description = cleanText(req.body.description, 200);
      }
      if (req.body?.accent !== undefined) patch.accent = cleanText(req.body.accent, 20);
      if (typeof req.body?.locked === 'boolean') patch.locked = req.body.locked;

      const board = await store.updateBoard(req.params.boardId, patch);
      if (!board) return res.status(404).json({ error: '找不到這個看板' });
      broadcastBoard(board.id, 'board_updated', { board });
      broadcastGlobal('boards_updated', { boardId: board.id });
      res.json({ board });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/boards/:boardId', async (req, res, next) => {
    try {
      if (!extractAdminStatus(req)) {
        return res.status(403).json({ error: '需要老師管理權限' });
      }
      const ok = await store.deleteBoard(req.params.boardId);
      if (!ok) return res.status(404).json({ error: '找不到這個看板' });
      broadcastGlobal('boards_updated', { boardId: req.params.boardId });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Posts API
  app.post('/api/boards/:boardId/posts', async (req, res, next) => {
    try {
      const board = await store.getBoard(req.params.boardId);
      if (!board) return res.status(404).json({ error: '找不到這個看板' });
      const isAdmin = extractAdminStatus(req);
      if (board.locked && !isAdmin) {
        return res.status(423).json({ error: '此看板目前已鎖定，暫停新增貼文' });
      }

      const seatNo = cleanText(req.body?.seatNo, 20);
      const authorName = cleanText(req.body?.authorName, 30);
      const caption = cleanText(req.body?.caption, 600);
      const avatar = safeAvatar(req.body?.avatar);
      const imageDataUrl = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl : '';

      if (!authorName) return res.status(400).json({ error: '請先填寫你的暱稱' });
      if (!caption && !imageDataUrl) {
        return res.status(400).json({ error: '請輸入文字內容或上傳一張圖片' });
      }

      const editToken = generateEditToken();
      const post = await store.createPost(board.id, {
        seatNo,
        authorName,
        avatar,
        caption,
        imageDataUrl,
        editTokenHash: hashToken(editToken),
      });

      broadcastBoard(board.id, 'refresh', { boardId: board.id, reason: 'post_created' });
      broadcastGlobal('boards_updated', { boardId: board.id });
      res.status(201).json({ post, editToken });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/boards/:boardId/posts/:postId', async (req, res, next) => {
    try {
      const { boardId, postId } = req.params;
      const existing = await store.getPostRaw(boardId, postId);
      if (!existing) return res.status(404).json({ error: '找不到這則貼文' });

      const isAdmin = extractAdminStatus(req);
      const isOwner = verifyEditToken(getEditToken(req), existing.editTokenHash);
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ error: '只能編輯自己發布的貼文喔' });
      }

      const patch = {};
      if (typeof req.body?.pinned === 'boolean') {
        if (!isAdmin) return res.status(403).json({ error: '只有老師可以置頂貼文' });
        patch.pinned = req.body.pinned;
      }
      if (req.body?.seatNo !== undefined) patch.seatNo = cleanText(req.body.seatNo, 20);
      if (req.body?.authorName !== undefined) {
        const name = cleanText(req.body.authorName, 30);
        if (name) patch.authorName = name;
      }
      if (req.body?.avatar !== undefined) patch.avatar = safeAvatar(req.body.avatar);
      if (req.body?.caption !== undefined) patch.caption = cleanText(req.body.caption, 600);
      if (req.body?.removeImage === true) patch.removeImage = true;
      if (typeof req.body?.imageDataUrl === 'string' && req.body.imageDataUrl) {
        patch.imageDataUrl = req.body.imageDataUrl;
      }

      const post = await store.updatePost(boardId, postId, patch, getClientId(req));
      broadcastBoard(boardId, 'refresh', { boardId, reason: 'post_updated' });
      res.json({ post });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/boards/:boardId/posts/:postId', async (req, res, next) => {
    try {
      const { boardId, postId } = req.params;
      const existing = await store.getPostRaw(boardId, postId);
      if (!existing) return res.status(404).json({ error: '找不到這則貼文' });

      const isAdmin = extractAdminStatus(req);
      const isOwner = verifyEditToken(getEditToken(req), existing.editTokenHash);
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ error: '只能刪除自己發布的貼文喔' });
      }

      await store.deletePost(boardId, postId);
      broadcastBoard(boardId, 'refresh', { boardId, reason: 'post_deleted' });
      broadcastGlobal('boards_updated', { boardId });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Like toggle
  app.post('/api/boards/:boardId/posts/:postId/like', async (req, res, next) => {
    try {
      const clientId = getClientId(req) || cleanText(req.body?.clientId, 64);
      if (!clientId) return res.status(400).json({ error: '缺少裝置識別碼' });
      const result = await store.toggleLike(req.params.boardId, req.params.postId, clientId);
      if (!result) return res.status(404).json({ error: '找不到這則貼文' });
      broadcastBoard(req.params.boardId, 'refresh', {
        boardId: req.params.boardId,
        reason: 'like_toggled',
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // Comments API
  app.post('/api/boards/:boardId/posts/:postId/comments', async (req, res, next) => {
    try {
      const { boardId, postId } = req.params;
      const board = await store.getBoard(boardId);
      if (!board) return res.status(404).json({ error: '找不到這個看板' });
      const isAdmin = extractAdminStatus(req);
      if (board.locked && !isAdmin) {
        return res.status(423).json({ error: '此看板目前已鎖定，暫停留言' });
      }

      const seatNo = cleanText(req.body?.seatNo, 20);
      const authorName = cleanText(req.body?.authorName, 30);
      const avatar = safeAvatar(req.body?.avatar);
      const text = cleanText(req.body?.text, 300);

      if (!authorName) return res.status(400).json({ error: '請先填寫你的暱稱' });
      if (!text) return res.status(400).json({ error: '請輸入留言內容' });

      const editToken = generateEditToken();
      const comment = await store.createComment(boardId, postId, {
        seatNo,
        authorName,
        avatar,
        text,
        editTokenHash: hashToken(editToken),
      });
      if (!comment) return res.status(404).json({ error: '找不到這則貼文' });

      broadcastBoard(boardId, 'refresh', { boardId, reason: 'comment_created' });
      res.status(201).json({ comment, editToken });
    } catch (err) {
      next(err);
    }
  });

  app.delete(
    '/api/boards/:boardId/posts/:postId/comments/:commentId',
    async (req, res, next) => {
      try {
        const { boardId, postId, commentId } = req.params;
        const existing = await store.getCommentRaw(boardId, postId, commentId);
        if (!existing) return res.status(404).json({ error: '找不到這則留言' });

        const isAdmin = extractAdminStatus(req);
        const isOwner = verifyEditToken(getEditToken(req), existing.editTokenHash);
        if (!isAdmin && !isOwner) {
          return res.status(403).json({ error: '只能刪除自己的留言喔' });
        }

        await store.deleteComment(boardId, postId, commentId);
        broadcastBoard(boardId, 'refresh', { boardId, reason: 'comment_deleted' });
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  // Serve built React app
  app.use(express.static(DIST_DIR, { index: false }));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'API endpoint not found' });
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });

  // Error handler
  app.use((err, req, res, next) => {
    const status = err.status || 500;
    if (status >= 500) console.error('[server error]', err);
    res.status(status).json({ error: err.message || '伺服器發生錯誤' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🍌 NKPS ShareBoard listening on http://localhost:${PORT}`);
    if (isUsingDefaultPin()) {
      console.log('ℹ️  ADMIN_PIN not set, using default teacher PIN: nkps2026');
    }
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
