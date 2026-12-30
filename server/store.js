import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const ALLOWED_ACCENTS = new Set(['butter', 'peach', 'mint', 'sky', 'lavender', 'blush']);
const ALLOWED_MIME_EXT = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
};

function shortId(prefix = '') {
  const rand = crypto.randomBytes(6).toString('base64url').replace(/[_-]/g, '').slice(0, 8);
  return prefix ? `${prefix}_${rand}` : rand;
}

export function sanitizeAccent(accent) {
  return ALLOWED_ACCENTS.has(accent) ? accent : 'butter';
}

export function parseDataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/(?:webp|jpeg|png|gif));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw Object.assign(new Error('圖片格式僅支援 JPG、PNG、WebP、GIF'), { status: 400 });
  }
  const contentType = match[1];
  const base64 = match[2];
  const buffer = Buffer.from(base64, 'base64');
  // Limit ~650KB decoded so Firestore doc limit (1MB) is always respected
  if (buffer.length > 650 * 1024) {
    throw Object.assign(new Error('圖片檔案過大，請選擇較小的圖片（建議壓縮後小於 650KB）'), {
      status: 413,
    });
  }
  return {
    contentType,
    ext: ALLOWED_MIME_EXT[contentType] || 'webp',
    base64,
    buffer,
  };
}

function defaultSeedData() {
  const now = Date.now();
  const boardId = 'welcome-nkps';
  return {
    boards: [
      {
        id: boardId,
        title: '歡迎來到 NKPS ShareBoard',
        description: '掃描右上角 QR Code，分享你的照片、想法與鼓勵留言吧！',
        accent: 'butter',
        locked: false,
        createdAt: now - 3600 * 1000 * 2,
        updatedAt: now - 3600 * 1000,
      },
    ],
    posts: [
      {
        id: 'demo_pin_1',
        boardId,
        seatNo: '00001',
        authorName: 'Banana 小幫手',
        avatar: '/assets/avatars/avatar-1.png',
        caption: '哈囉大家！點擊右下角「＋ 新增貼文」就能上傳圖片與分享心得，右上角「分享 QR」可以投影給全班掃碼喔！',
        imageUrl: '/assets/empty-board.png',
        imageMediaId: null,
        pinned: true,
        likedBy: ['seed_a', 'seed_b', 'seed_c'],
        likeCount: 3,
        editTokenHash: '',
        createdAt: now - 3600 * 1000 * 2,
        updatedAt: now - 3600 * 1000 * 2,
      },
      {
        id: 'demo_note_2',
        boardId,
        seatNo: '60108',
        authorName: '小咪同學',
        avatar: '/assets/avatars/avatar-2.png',
        caption: '今天的分享牆好可愛，粉彩手帳風超有質感！記得幫喜歡的貼文按愛心或留言鼓勵同學 ✨',
        imageUrl: '',
        imageMediaId: null,
        pinned: false,
        likedBy: ['seed_a'],
        likeCount: 1,
        editTokenHash: '',
        createdAt: now - 3600 * 1000,
        updatedAt: now - 3600 * 1000,
      },
    ],
    comments: [
      {
        id: 'demo_cmt_1',
        boardId,
        postId: 'demo_pin_1',
        seatNo: '60212',
        authorName: '兔兔',
        avatar: '/assets/avatars/avatar-3.png',
        text: '掃 QR Code 一秒就能上來留言，超方便！',
        editTokenHash: '',
        createdAt: now - 1800 * 1000,
      },
    ],
  };
}

export async function createStore() {
  const modeEnv = (process.env.STORAGE_MODE || 'auto').toLowerCase();
  const shouldUseFirestore =
    modeEnv === 'firestore' ||
    (modeEnv === 'auto' && Boolean(process.env.GOOGLE_CLOUD_PROJECT || process.env.K_SERVICE));

  if (shouldUseFirestore) {
    try {
      const firestoreStore = await createFirestoreStore();
      console.log(`[store] Using Cloud Firestore (${firestoreStore.mediaBackend} media backend)`);
      return firestoreStore;
    } catch (err) {
      if (modeEnv === 'firestore') {
        throw err;
      }
      console.warn('[store] Firestore init failed, falling back to local JSON store:', err.message);
    }
  }

  const localStore = await createLocalStore();
  console.log('[store] Using local JSON file store at data/db.json');
  return localStore;
}

/* ==================== LOCAL JSON STORE ==================== */
async function createLocalStore() {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  let writeChain = Promise.resolve();
  let db;
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    db = JSON.parse(raw);
    db.boards ||= [];
    db.posts ||= [];
    db.comments ||= [];
  } catch {
    db = defaultSeedData();
    await persist();
  }

  async function persist() {
    writeChain = writeChain.then(async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const tmp = `${DB_FILE}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(db, null, 2), 'utf8');
      await fs.rename(tmp, DB_FILE);
    });
    return writeChain;
  }

  async function saveImage(dataUrl) {
    if (!dataUrl) return { imageUrl: '', imageMediaId: null };
    const parsed = parseDataUrl(dataUrl);
    const id = `${shortId('img')}.${parsed.ext}`;
    await fs.writeFile(path.join(UPLOAD_DIR, id), parsed.buffer);
    return { imageUrl: `/api/uploads/${id}`, imageMediaId: id };
  }

  async function deleteImage(imageMediaId) {
    if (!imageMediaId) return;
    try {
      await fs.unlink(path.join(UPLOAD_DIR, path.basename(imageMediaId)));
    } catch {
      // ignore missing file
    }
  }

  function hydrateBoard(board) {
    const postCount = db.posts.filter((p) => p.boardId === board.id).length;
    const commentCount = db.comments.filter((c) => c.boardId === board.id).length;
    return { ...board, postCount, commentCount };
  }

  function hydratePost(post, clientId) {
    const comments = db.comments
      .filter((c) => c.postId === post.id)
      .sort((a, b) => a.createdAt - b.createdAt)
      .map(({ editTokenHash, ...rest }) => rest);
    const likedBy = Array.isArray(post.likedBy) ? post.likedBy : [];
    const { editTokenHash, likedBy: _, ...safe } = post;
    return {
      ...safe,
      likeCount: likedBy.length,
      liked: clientId ? likedBy.includes(clientId) : false,
      commentCount: comments.length,
      comments,
    };
  }

  return {
    kind: 'local',
    uploadDir: UPLOAD_DIR,

    async getMedia() {
      return null;
    },

    async listBoards() {
      return [...db.boards]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map(hydrateBoard);
    },

    async getBoard(boardId) {
      const board = db.boards.find((b) => b.id === boardId);
      return board ? hydrateBoard(board) : null;
    },

    async createBoard({ title, description = '', accent = 'butter', locked = false }) {
      const now = Date.now();
      const board = {
        id: shortId('b'),
        title,
        description,
        accent: sanitizeAccent(accent),
        locked: Boolean(locked),
        createdAt: now,
        updatedAt: now,
      };
      db.boards.unshift(board);
      await persist();
      return hydrateBoard(board);
    },

    async updateBoard(boardId, patch) {
      const board = db.boards.find((b) => b.id === boardId);
      if (!board) return null;
      if (typeof patch.title === 'string') board.title = patch.title;
      if (typeof patch.description === 'string') board.description = patch.description;
      if (typeof patch.accent === 'string') board.accent = sanitizeAccent(patch.accent);
      if (typeof patch.locked === 'boolean') board.locked = patch.locked;
      board.updatedAt = Date.now();
      await persist();
      return hydrateBoard(board);
    },

    async deleteBoard(boardId) {
      const idx = db.boards.findIndex((b) => b.id === boardId);
      if (idx === -1) return false;
      db.boards.splice(idx, 1);
      const removedPosts = db.posts.filter((p) => p.boardId === boardId);
      for (const p of removedPosts) await deleteImage(p.imageMediaId);
      db.posts = db.posts.filter((p) => p.boardId !== boardId);
      db.comments = db.comments.filter((c) => c.boardId !== boardId);
      await persist();
      return true;
    },

    async listPosts(boardId, clientId) {
      return db.posts
        .filter((p) => p.boardId === boardId)
        .map((p) => hydratePost(p, clientId));
    },

    async getPostRaw(boardId, postId) {
      return db.posts.find((p) => p.boardId === boardId && p.id === postId) || null;
    },

    async createPost(boardId, { seatNo, authorName, avatar, caption, imageDataUrl, editTokenHash }) {
      const board = db.boards.find((b) => b.id === boardId);
      if (!board) return null;
      const now = Date.now();
      const { imageUrl, imageMediaId } = await saveImage(imageDataUrl);
      const post = {
        id: shortId('p'),
        boardId,
        seatNo,
        authorName,
        avatar,
        caption,
        imageUrl,
        imageMediaId,
        pinned: false,
        likedBy: [],
        likeCount: 0,
        editTokenHash,
        createdAt: now,
        updatedAt: now,
      };
      db.posts.unshift(post);
      board.updatedAt = now;
      await persist();
      return hydratePost(post);
    },

    async updatePost(boardId, postId, patch, clientId) {
      const post = db.posts.find((p) => p.boardId === boardId && p.id === postId);
      if (!post) return null;
      if (typeof patch.seatNo === 'string') post.seatNo = patch.seatNo;
      if (typeof patch.authorName === 'string') post.authorName = patch.authorName;
      if (typeof patch.avatar === 'string') post.avatar = patch.avatar;
      if (typeof patch.caption === 'string') post.caption = patch.caption;
      if (typeof patch.pinned === 'boolean') post.pinned = patch.pinned;
      if (patch.removeImage) {
        await deleteImage(post.imageMediaId);
        post.imageUrl = '';
        post.imageMediaId = null;
      } else if (patch.imageDataUrl) {
        const nextImg = await saveImage(patch.imageDataUrl);
        await deleteImage(post.imageMediaId);
        post.imageUrl = nextImg.imageUrl;
        post.imageMediaId = nextImg.imageMediaId;
      }
      post.updatedAt = Date.now();
      const board = db.boards.find((b) => b.id === boardId);
      if (board) board.updatedAt = post.updatedAt;
      await persist();
      return hydratePost(post, clientId);
    },

    async deletePost(boardId, postId) {
      const idx = db.posts.findIndex((p) => p.boardId === boardId && p.id === postId);
      if (idx === -1) return false;
      const [removed] = db.posts.splice(idx, 1);
      await deleteImage(removed.imageMediaId);
      db.comments = db.comments.filter((c) => c.postId !== postId);
      await persist();
      return true;
    },

    async toggleLike(boardId, postId, clientId) {
      const post = db.posts.find((p) => p.boardId === boardId && p.id === postId);
      if (!post) return null;
      post.likedBy = Array.isArray(post.likedBy) ? post.likedBy : [];
      const i = post.likedBy.indexOf(clientId);
      let liked;
      if (i === -1) {
        post.likedBy.push(clientId);
        liked = true;
      } else {
        post.likedBy.splice(i, 1);
        liked = false;
      }
      post.likeCount = post.likedBy.length;
      await persist();
      return { postId, likeCount: post.likeCount, liked };
    },

    async createComment(boardId, postId, { seatNo, authorName, avatar, text, editTokenHash }) {
      const post = db.posts.find((p) => p.boardId === boardId && p.id === postId);
      if (!post) return null;
      const comment = {
        id: shortId('c'),
        boardId,
        postId,
        seatNo,
        authorName,
        avatar,
        text,
        editTokenHash,
        createdAt: Date.now(),
      };
      db.comments.push(comment);
      const board = db.boards.find((b) => b.id === boardId);
      if (board) board.updatedAt = comment.createdAt;
      await persist();
      const { editTokenHash: _, ...safe } = comment;
      return safe;
    },

    async getCommentRaw(boardId, postId, commentId) {
      return (
        db.comments.find(
          (c) => c.boardId === boardId && c.postId === postId && c.id === commentId
        ) || null
      );
    },

    async deleteComment(boardId, postId, commentId) {
      const idx = db.comments.findIndex(
        (c) => c.boardId === boardId && c.postId === postId && c.id === commentId
      );
      if (idx === -1) return false;
      db.comments.splice(idx, 1);
      await persist();
      return true;
    },

    watchBoard() {
      return () => {};
    },
  };
}

/* ==================== CLOUD FIRESTORE STORE ==================== */
async function createFirestoreStore() {
  const { Firestore, FieldValue } = await import('@google-cloud/firestore');
  const firestore = new Firestore();

  let bucket = null;
  if (process.env.GCS_BUCKET) {
    const { Storage } = await import('@google-cloud/storage');
    bucket = new Storage().bucket(process.env.GCS_BUCKET);
  }

  const boardsCol = firestore.collection('boards');
  const mediaCol = firestore.collection('media');

  // Seed welcome board if empty
  const existing = await boardsCol.limit(1).get();
  if (existing.empty) {
    const seed = defaultSeedData();
    const board = seed.boards[0];
    await boardsCol.doc(board.id).set(board);
    for (const post of seed.posts) {
      await boardsCol.doc(board.id).collection('posts').doc(post.id).set(post);
    }
    for (const c of seed.comments) {
      await boardsCol
        .doc(board.id)
        .collection('posts')
        .doc(c.postId)
        .collection('comments')
        .doc(c.id)
        .set(c);
    }
  }

  async function saveImage(dataUrl) {
    if (!dataUrl) return { imageUrl: '', imageMediaId: null };
    const parsed = parseDataUrl(dataUrl);
    const id = `${shortId('img')}.${parsed.ext}`;
    if (bucket) {
      const file = bucket.file(`shareboard/${id}`);
      await file.save(parsed.buffer, {
        contentType: parsed.contentType,
        metadata: { cacheControl: 'public, max-age=31536000, immutable' },
      });
    } else {
      await mediaCol.doc(id).set({
        id,
        contentType: parsed.contentType,
        base64: parsed.base64,
        createdAt: Date.now(),
      });
    }
    return { imageUrl: `/api/media/${id}`, imageMediaId: id };
  }

  async function deleteImage(imageMediaId) {
    if (!imageMediaId) return;
    try {
      if (bucket) {
        await bucket.file(`shareboard/${imageMediaId}`).delete({ ignoreNotFound: true });
      } else {
        await mediaCol.doc(imageMediaId).delete();
      }
    } catch {
      // ignore cleanup errors
    }
  }

  async function getMedia(mediaId) {
    if (!mediaId) return null;
    if (bucket) {
      const file = bucket.file(`shareboard/${path.basename(mediaId)}`);
      const [exists] = await file.exists();
      if (!exists) return null;
      const [meta] = await file.getMetadata();
      const [buffer] = await file.download();
      return { contentType: meta.contentType || 'image/webp', buffer };
    }
    const snap = await mediaCol.doc(path.basename(mediaId)).get();
    if (!snap.exists) return null;
    const data = snap.data();
    return {
      contentType: data.contentType || 'image/webp',
      buffer: Buffer.from(data.base64, 'base64'),
    };
  }

  async function hydratePostDoc(boardId, doc, clientId) {
    const data = doc.data();
    const commentsSnap = await boardsCol
      .doc(boardId)
      .collection('posts')
      .doc(doc.id)
      .collection('comments')
      .orderBy('createdAt', 'asc')
      .get();
    const comments = commentsSnap.docs.map((c) => {
      const { editTokenHash, ...safeC } = c.data();
      return safeC;
    });
    const likedBy = Array.isArray(data.likedBy) ? data.likedBy : [];
    const { editTokenHash, likedBy: _, ...safe } = data;
    return {
      ...safe,
      likeCount: likedBy.length,
      liked: clientId ? likedBy.includes(clientId) : false,
      commentCount: comments.length,
      comments,
    };
  }

  return {
    kind: 'firestore',
    mediaBackend: bucket ? 'gcs' : 'firestore',
    uploadDir: null,
    getMedia,

    async listBoards() {
      const snap = await boardsCol.orderBy('updatedAt', 'desc').get();
      return Promise.all(
        snap.docs.map(async (d) => {
          const data = d.data();
          const postsSnap = await boardsCol.doc(d.id).collection('posts').get();
          const commentCount = postsSnap.docs.reduce(
            (sum, p) => sum + (Number(p.data().commentCount) || 0),
            0
          );
          return { ...data, postCount: postsSnap.size, commentCount };
        })
      );
    },

    async getBoard(boardId) {
      const snap = await boardsCol.doc(boardId).get();
      if (!snap.exists) return null;
      const postsSnap = await boardsCol.doc(boardId).collection('posts').get();
      const commentCount = postsSnap.docs.reduce(
        (sum, p) => sum + (Number(p.data().commentCount) || 0),
        0
      );
      return { ...snap.data(), postCount: postsSnap.size, commentCount };
    },

    async createBoard({ title, description = '', accent = 'butter', locked = false }) {
      const now = Date.now();
      const board = {
        id: shortId('b'),
        title,
        description,
        accent: sanitizeAccent(accent),
        locked: Boolean(locked),
        createdAt: now,
        updatedAt: now,
      };
      await boardsCol.doc(board.id).set(board);
      return { ...board, postCount: 0, commentCount: 0 };
    },

    async updateBoard(boardId, patch) {
      const ref = boardsCol.doc(boardId);
      const snap = await ref.get();
      if (!snap.exists) return null;
      const update = { updatedAt: Date.now() };
      if (typeof patch.title === 'string') update.title = patch.title;
      if (typeof patch.description === 'string') update.description = patch.description;
      if (typeof patch.accent === 'string') update.accent = sanitizeAccent(patch.accent);
      if (typeof patch.locked === 'boolean') update.locked = patch.locked;
      await ref.update(update);
      return this.getBoard(boardId);
    },

    async deleteBoard(boardId) {
      const ref = boardsCol.doc(boardId);
      const snap = await ref.get();
      if (!snap.exists) return false;
      const postsSnap = await ref.collection('posts').get();
      for (const p of postsSnap.docs) {
        const pData = p.data();
        await deleteImage(pData.imageMediaId);
        const cmts = await p.ref.collection('comments').get();
        await Promise.all(cmts.docs.map((c) => c.ref.delete()));
        await p.ref.delete();
      }
      await ref.delete();
      return true;
    },

    async listPosts(boardId, clientId) {
      const snap = await boardsCol.doc(boardId).collection('posts').get();
      return Promise.all(snap.docs.map((d) => hydratePostDoc(boardId, d, clientId)));
    },

    async getPostRaw(boardId, postId) {
      const snap = await boardsCol.doc(boardId).collection('posts').doc(postId).get();
      return snap.exists ? snap.data() : null;
    },

    async createPost(boardId, { seatNo, authorName, avatar, caption, imageDataUrl, editTokenHash }) {
      const boardRef = boardsCol.doc(boardId);
      const boardSnap = await boardRef.get();
      if (!boardSnap.exists) return null;
      const now = Date.now();
      const { imageUrl, imageMediaId } = await saveImage(imageDataUrl);
      const post = {
        id: shortId('p'),
        boardId,
        seatNo,
        authorName,
        avatar,
        caption,
        imageUrl,
        imageMediaId,
        pinned: false,
        likedBy: [],
        likeCount: 0,
        commentCount: 0,
        editTokenHash,
        createdAt: now,
        updatedAt: now,
      };
      await boardRef.collection('posts').doc(post.id).set(post);
      await boardRef.update({ updatedAt: now });
      const { editTokenHash: _, likedBy: __, ...safe } = post;
      return { ...safe, liked: false, comments: [] };
    },

    async updatePost(boardId, postId, patch, clientId) {
      const ref = boardsCol.doc(boardId).collection('posts').doc(postId);
      const snap = await ref.get();
      if (!snap.exists) return null;
      const current = snap.data();
      const update = { updatedAt: Date.now() };
      if (typeof patch.seatNo === 'string') update.seatNo = patch.seatNo;
      if (typeof patch.authorName === 'string') update.authorName = patch.authorName;
      if (typeof patch.avatar === 'string') update.avatar = patch.avatar;
      if (typeof patch.caption === 'string') update.caption = patch.caption;
      if (typeof patch.pinned === 'boolean') update.pinned = patch.pinned;
      if (patch.removeImage) {
        await deleteImage(current.imageMediaId);
        update.imageUrl = '';
        update.imageMediaId = null;
      } else if (patch.imageDataUrl) {
        const nextImg = await saveImage(patch.imageDataUrl);
        await deleteImage(current.imageMediaId);
        update.imageUrl = nextImg.imageUrl;
        update.imageMediaId = nextImg.imageMediaId;
      }
      await ref.update(update);
      await boardsCol.doc(boardId).update({ updatedAt: update.updatedAt });
      const nextSnap = await ref.get();
      return hydratePostDoc(boardId, nextSnap, clientId);
    },

    async deletePost(boardId, postId) {
      const ref = boardsCol.doc(boardId).collection('posts').doc(postId);
      const snap = await ref.get();
      if (!snap.exists) return false;
      await deleteImage(snap.data().imageMediaId);
      const cmts = await ref.collection('comments').get();
      await Promise.all(cmts.docs.map((c) => c.ref.delete()));
      await ref.delete();
      return true;
    },

    async toggleLike(boardId, postId, clientId) {
      const ref = boardsCol.doc(boardId).collection('posts').doc(postId);
      return firestore.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) return null;
        const data = snap.data();
        const likedBy = Array.isArray(data.likedBy) ? [...data.likedBy] : [];
        const i = likedBy.indexOf(clientId);
        let liked;
        if (i === -1) {
          likedBy.push(clientId);
          liked = true;
        } else {
          likedBy.splice(i, 1);
          liked = false;
        }
        tx.update(ref, { likedBy, likeCount: likedBy.length });
        return { postId, likeCount: likedBy.length, liked };
      });
    },

    async createComment(boardId, postId, { seatNo, authorName, avatar, text, editTokenHash }) {
      const postRef = boardsCol.doc(boardId).collection('posts').doc(postId);
      const postSnap = await postRef.get();
      if (!postSnap.exists) return null;
      const now = Date.now();
      const comment = {
        id: shortId('c'),
        boardId,
        postId,
        seatNo,
        authorName,
        avatar,
        text,
        editTokenHash,
        createdAt: now,
      };
      await postRef.collection('comments').doc(comment.id).set(comment);
      await postRef.update({ commentCount: FieldValue.increment(1), updatedAt: now });
      await boardsCol.doc(boardId).update({ updatedAt: now });
      const { editTokenHash: _, ...safe } = comment;
      return safe;
    },

    async getCommentRaw(boardId, postId, commentId) {
      const snap = await boardsCol
        .doc(boardId)
        .collection('posts')
        .doc(postId)
        .collection('comments')
        .doc(commentId)
        .get();
      return snap.exists ? snap.data() : null;
    },

    async deleteComment(boardId, postId, commentId) {
      const postRef = boardsCol.doc(boardId).collection('posts').doc(postId);
      const cRef = postRef.collection('comments').doc(commentId);
      const snap = await cRef.get();
      if (!snap.exists) return false;
      await cRef.delete();
      await postRef.update({ commentCount: FieldValue.increment(-1) });
      return true;
    },

    watchBoard(boardId, onChange) {
      let initial = true;
      const unsub = boardsCol
        .doc(boardId)
        .onSnapshot(
          () => {
            if (initial) {
              initial = false;
              return;
            }
            onChange();
          },
          () => {}
        );
      return unsub;
    },
  };
}
