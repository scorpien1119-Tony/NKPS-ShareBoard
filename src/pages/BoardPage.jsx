import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Loader2,
  Lock,
  Plus,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import { BoardFormModal } from '../components/BoardFormModal.jsx';
import { ImageLightbox } from '../components/ImageLightbox.jsx';
import { LogoBadge } from '../components/LogoBadge.jsx';
import { PostCard } from '../components/PostCard.jsx';
import { PostComposerModal } from '../components/PostComposerModal.jsx';
import { QrShareModal } from '../components/QrShareModal.jsx';
import { api, subscribeEvents } from '../lib/api.js';
import {
  getCommentToken,
  getPostToken,
  saveCommentToken,
  savePostToken,
} from '../lib/identity.js';

export function BoardPage({
  boardId,
  isAdmin,
  profile,
  ensureProfile,
  onOpenProfileModal,
  onOpenAdminLogin,
  onBackHome,
  notify,
}) {
  const [board, setBoard] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [liveStatus, setLiveStatus] = useState('connecting');

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const [composerOpen, setComposerOpen] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [boardFormOpen, setBoardFormOpen] = useState(false);
  const [lightboxPost, setLightboxPost] = useState(null);

  const refreshTimerRef = useRef(null);

  const loadBoard = useCallback(async () => {
    try {
      const data = await api.getBoard(boardId);
      setBoard(data.board);
      setPosts(data.posts || []);
      setNotFound(false);
    } catch (err) {
      if (err.status === 404) {
        setNotFound(true);
      } else {
        notify(err.message || '載入看板失敗', 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [boardId, notify]);

  const scheduleRefresh = useCallback(() => {
    clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      loadBoard();
    }, 180);
  }, [loadBoard]);

  useEffect(() => {
    setLoading(true);
    loadBoard();
    const unsub = subscribeEvents(
      `/api/boards/${boardId}/events`,
      () => scheduleRefresh(),
      (status) => setLiveStatus(status)
    );
    // Gentle safety poll every 25s in case a proxy drops SSE
    const poll = setInterval(loadBoard, 25000);
    return () => {
      unsub();
      clearInterval(poll);
      clearTimeout(refreshTimerRef.current);
    };
  }, [boardId, loadBoard, scheduleRefresh]);

  const visiblePosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = posts.filter((p) => {
      if (!q) return true;
      const inPost =
        (p.caption || '').toLowerCase().includes(q) ||
        (p.authorName || '').toLowerCase().includes(q) ||
        (p.seatNo || '').toLowerCase().includes(q);
      const inComments = (p.comments || []).some(
        (c) =>
          (c.text || '').toLowerCase().includes(q) ||
          (c.authorName || '').toLowerCase().includes(q)
      );
      return inPost || inComments;
    });

    return [...filtered].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (sortBy === 'oldest') return a.createdAt - b.createdAt;
      if (sortBy === 'likes') {
        const diff = (b.likeCount || 0) - (a.likeCount || 0);
        return diff !== 0 ? diff : b.createdAt - a.createdAt;
      }
      if (sortBy === 'seat') {
        const sa = String(a.seatNo || 'zzz');
        const sb = String(b.seatNo || 'zzz');
        const cmp = sa.localeCompare(sb, 'zh-Hant', { numeric: true });
        return cmp !== 0 ? cmp : b.createdAt - a.createdAt;
      }
      return b.createdAt - a.createdAt;
    });
  }, [posts, searchQuery, sortBy]);

  function openNewPost() {
    if (board?.locked && !isAdmin) {
      notify('老師目前已鎖定此看板，暫停新增貼文', 'error');
      return;
    }
    ensureProfile(() => {
      setEditingPost(null);
      setComposerOpen(true);
    });
  }

  function openEditPost(post) {
    ensureProfile(() => {
      setEditingPost(post);
      setComposerOpen(true);
    });
  }

  async function handleSubmitPost({ caption, imageDataUrl, removeImage }) {
    if (editingPost) {
      await api.updatePost(
        boardId,
        editingPost.id,
        {
          caption,
          imageDataUrl,
          removeImage,
        },
        getPostToken(editingPost.id)
      );
      notify('貼文已更新 ✨');
    } else {
      const data = await api.createPost(boardId, {
        seatNo: profile.seatNo,
        authorName: profile.authorName,
        avatar: profile.avatar,
        caption,
        imageDataUrl,
      });
      if (data.post?.id && data.editToken) {
        savePostToken(data.post.id, data.editToken);
      }
      notify('已貼上留言牆 🎉');
    }
    await loadBoard();
  }

  async function handleDeletePost(post) {
    if (!window.confirm('確定要刪除這則貼文嗎？')) return;
    try {
      await api.deletePost(boardId, post.id, getPostToken(post.id));
      notify('已刪除貼文');
      await loadBoard();
    } catch (err) {
      notify(err.message || '刪除失敗', 'error');
    }
  }

  async function handleTogglePin(post) {
    try {
      await api.updatePost(boardId, post.id, { pinned: !post.pinned });
      notify(post.pinned ? '已取消置頂' : '已置頂到最上方 📌');
      await loadBoard();
    } catch (err) {
      notify(err.message || '操作失敗', 'error');
    }
  }

  async function handleToggleLike(postId) {
    try {
      const res = await api.toggleLike(boardId, postId);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, likeCount: res.likeCount, liked: res.liked }
            : p
        )
      );
    } catch (err) {
      notify(err.message || '按讚失敗', 'error');
    }
  }

  async function handleAddComment(postId, text) {
    const postIt = async (activeProfile) => {
      const data = await api.createComment(boardId, postId, {
        seatNo: activeProfile.seatNo,
        authorName: activeProfile.authorName,
        avatar: activeProfile.avatar,
        text,
      });
      if (data.comment?.id && data.editToken) {
        saveCommentToken(data.comment.id, data.editToken);
      }
      await loadBoard();
    };

    if (!profile.authorName) {
      ensureProfile(async (activeProfile) => {
        try {
          await postIt(activeProfile);
        } catch (err) {
          notify(err.message || '留言失敗', 'error');
        }
      });
      return true;
    }

    try {
      await postIt(profile);
      return true;
    } catch (err) {
      notify(err.message || '留言失敗', 'error');
      return false;
    }
  }

  async function handleDeleteComment(postId, commentId) {
    try {
      await api.deleteComment(
        boardId,
        postId,
        commentId,
        getCommentToken(commentId)
      );
      await loadBoard();
    } catch (err) {
      notify(err.message || '刪除留言失敗', 'error');
    }
  }

  async function handleToggleLock() {
    if (!board) return;
    try {
      const next = !board.locked;
      const data = await api.updateBoard(board.id, { locked: next });
      setBoard(data.board);
      notify(next ? '已鎖定看板（暫停新增貼文與留言）' : '已重新開放看板 ✨');
    } catch (err) {
      notify(err.message || '操作失敗', 'error');
    }
  }

  async function handleSaveBoardSettings(payload) {
    const data = await api.updateBoard(board.id, payload);
    setBoard(data.board);
    notify('看板設定已儲存 ✨');
  }

  if (notFound) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <div className="note-card max-w-sm p-8">
          <img
            src="/assets/empty-board.png"
            alt=""
            className="mx-auto h-36 w-36 object-contain"
          />
          <h1 className="mt-2 font-display text-xl font-bold text-ink">
            找不到這個看板
          </h1>
          <p className="mt-1 text-xs text-ink-soft">
            連結可能有誤，或老師已經將這個看板移除了。
          </p>
          <button
            type="button"
            onClick={onBackHome}
            className="btn-sticker mt-5 rounded-xl border-2 border-[#e8b828] bg-banana px-5 py-2 text-sm font-bold text-ink"
          >
            回到看板首頁
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-28">
      {/* Top sticky header */}
      <header className="sticky top-0 z-30 border-b-2 border-[#efe5d6]/85 bg-cream/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onBackHome}
              title="回到所有看板"
              className="rounded-xl border-2 border-[#efe5d6] bg-white p-2 text-ink-soft transition hover:bg-butter hover:text-ink"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="hidden sm:block">
              <LogoBadge compact onClick={onBackHome} />
            </div>
            {board && (
              <div className="min-w-0 sm:ml-2 sm:border-l-2 sm:border-[#eadfce] sm:pl-3">
                <div className="flex items-center gap-2">
                  <h1 className="truncate font-display text-base font-bold text-ink sm:text-xl">
                    {board.title}
                  </h1>
                  {board.locked && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-peach px-2 py-0.5 text-[11px] font-bold text-ink">
                      <Lock className="h-3 w-3" /> 已鎖定
                    </span>
                  )}
                </div>
                {board.description && (
                  <p className="hidden truncate text-xs text-ink-soft md:block">
                    {board.description}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Live status pill */}
            <div
              className="hidden items-center gap-1.5 rounded-full border border-[#efe5d6] bg-white px-2.5 py-1 text-[11px] font-bold text-ink-soft md:flex"
              title="有新貼文時會自動更新"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  liveStatus === 'live'
                    ? 'live-dot bg-emerald-400'
                    : 'bg-amber-400'
                }`}
              />
              {liveStatus === 'live' ? '即時同步' : '連線中'}
            </div>

            {/* QR Share button */}
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="btn-sticker inline-flex items-center gap-1.5 rounded-xl border-2 border-[#e8b828] bg-banana px-3 py-1.5 text-xs font-bold text-ink sm:text-sm"
            >
              <QrCode className="h-4 w-4" />
              <span className="hidden sm:inline">分享 QR</span>
            </button>

            {/* Student profile button */}
            <button
              type="button"
              onClick={onOpenProfileModal}
              title="設定我的暱稱與頭像"
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#efe5d6] bg-white px-2 py-1 text-xs font-bold text-ink transition hover:bg-butter/50"
            >
              <img
                src={profile.avatar || '/assets/avatars/avatar-1.png'}
                alt=""
                className="h-6 w-6 rounded-lg object-cover"
              />
              <span className="hidden max-w-[84px] truncate sm:inline">
                {profile.authorName || '設定暱稱'}
              </span>
            </button>

            {/* Teacher controls */}
            {isAdmin ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleLock}
                  title={board?.locked ? '解除看板鎖定' : '鎖定看板（暫停新增貼文與留言）'}
                  className={`rounded-xl border-2 p-2 transition ${
                    board?.locked
                      ? 'border-peach-deep bg-peach text-ink'
                      : 'border-[#efe5d6] bg-white text-ink-soft hover:bg-peach/60 hover:text-ink'
                  }`}
                >
                  {board?.locked ? (
                    <Unlock className="h-4 w-4" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setBoardFormOpen(true)}
                  title="看板設定"
                  className="rounded-xl border-2 border-[#efe5d6] bg-white p-2 text-ink-soft transition hover:bg-sky hover:text-ink"
                >
                  <Settings className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAdminLogin}
                title="老師管理模式"
                className="rounded-xl border-2 border-[#efe5d6] bg-white p-2 text-ink-soft transition hover:bg-lavender hover:text-ink"
              >
                <ShieldCheck className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Search & sort sub-bar */}
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 pb-2.5 sm:px-6">
          <div className="relative min-w-[200px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#a08d80]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋姓名、座號或貼文內容…"
              className="w-full rounded-full border-2 border-[#efe5d6] bg-white/95 py-1.5 pl-9 pr-8 text-xs font-medium text-ink placeholder-[#a08d80] focus:border-banana-deep focus:outline-none focus:ring-2 focus:ring-butter sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-ink-soft hover:bg-butter"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#efe5d6] bg-white/95 px-3 py-1.5 text-xs font-bold text-ink">
              <ArrowUpDown className="h-3.5 w-3.5 text-banana-deep" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-transparent text-xs font-bold text-ink focus:outline-none"
              >
                <option value="newest">最新貼文</option>
                <option value="oldest">最舊貼文</option>
                <option value="seat">依座號排序</option>
                <option value="likes">最多愛心</option>
              </select>
            </div>
            <span className="rounded-full bg-butter/80 px-3 py-1.5 text-xs font-bold text-ink">
              {visiblePosts.length} 則
            </span>
          </div>
        </div>
      </header>

      {/* Main masonry board */}
      <main className="mx-auto max-w-[1440px] px-4 pt-7 sm:px-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-ink-soft">
            <Loader2 className="h-8 w-8 animate-spin text-banana-deep" />
            <p className="mt-3 text-sm font-medium">正在載入便利貼…</p>
          </div>
        ) : visiblePosts.length === 0 ? (
          <div className="note-card mx-auto mt-6 flex max-w-md flex-col items-center p-8 text-center">
            <img
              src="/assets/empty-board.png"
              alt="還沒有貼文"
              className="h-44 w-44 object-contain"
            />
            <h2 className="mt-2 font-display text-lg font-bold text-ink">
              {searchQuery ? '找不到符合的貼文' : '快來貼上第一張便利貼！'}
            </h2>
            <p className="mt-1 text-xs text-ink-soft">
              {searchQuery
                ? '試試看換個關鍵字或清除搜尋條件。'
                : '點擊下方「新增貼文」即可分享你的圖片與想法 ✨'}
            </p>
            {!searchQuery && (!board?.locked || isAdmin) && (
              <button
                type="button"
                onClick={openNewPost}
                className="btn-sticker mt-4 inline-flex items-center gap-1.5 rounded-xl border-2 border-[#e8b828] bg-banana px-5 py-2.5 text-sm font-bold text-ink"
              >
                <Plus className="h-4 w-4 stroke-[3]" />
                新增第一則貼文
              </button>
            )}
          </div>
        ) : (
          <div className="board-masonry grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visiblePosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                isAdmin={isAdmin}
                boardLocked={Boolean(board?.locked)}
                onLike={handleToggleLike}
                onEdit={openEditPost}
                onDelete={handleDeletePost}
                onTogglePin={handleTogglePin}
                onAddComment={handleAddComment}
                onDeleteComment={handleDeleteComment}
                onOpenImage={setLightboxPost}
              />
            ))}
          </div>
        )}
      </main>

      {/* Floating Add Post button */}
      {(!board?.locked || isAdmin) && (
        <button
          type="button"
          onClick={openNewPost}
          className="btn-sticker fixed bottom-6 right-6 z-30 inline-flex items-center gap-2 rounded-full border-2 border-[#e8b828] bg-banana px-5 py-3.5 text-sm font-bold text-ink shadow-note-hover"
        >
          <Plus className="h-5 w-5 stroke-[3]" />
          <span>新增貼文</span>
        </button>
      )}

      {/* Modals */}
      <PostComposerModal
        open={composerOpen}
        initialPost={editingPost}
        profile={profile}
        onClose={() => setComposerOpen(false)}
        onSubmit={handleSubmitPost}
      />

      <QrShareModal board={qrOpen ? board : null} onClose={() => setQrOpen(false)} />

      <BoardFormModal
        open={boardFormOpen}
        initialBoard={board}
        onClose={() => setBoardFormOpen(false)}
        onSubmit={handleSaveBoardSettings}
      />

      <ImageLightbox post={lightboxPost} onClose={() => setLightboxPost(null)} />
    </div>
  );
}
