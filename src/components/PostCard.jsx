import React, { useEffect, useRef, useState } from 'react';
import {
  Heart,
  MessageCircle,
  MoreVertical,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { formatRelativeTime } from '../lib/constants.js';
import { getCommentToken, getPostToken } from '../lib/identity.js';

const TAPE_CLASSES = [
  'washi-butter',
  'washi-peach',
  'washi-mint',
  'washi-sky',
  'washi-lavender',
  'washi-blush',
];

function hashIndex(str, mod) {
  let h = 0;
  for (let i = 0; i < (str || '').length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h % mod;
}

export function PostCard({
  post,
  isAdmin,
  boardLocked,
  onLike,
  onEdit,
  onDelete,
  onTogglePin,
  onAddComment,
  onDeleteComment,
  onOpenImage,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const menuRef = useRef(null);

  const isOwner = Boolean(getPostToken(post.id));
  const canManage = isAdmin || isOwner;
  const tapeClass = TAPE_CLASSES[hashIndex(post.id, TAPE_CLASSES.length)];
  const tapeRot = `${(hashIndex(post.id, 7) - 3) * 0.9}deg`;
  const comments = Array.isArray(post.comments) ? post.comments : [];

  useEffect(() => {
    if (!menuOpen) return;
    function onDocClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [menuOpen]);

  async function handleCommentSubmit(e) {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed || submittingComment) return;
    setSubmittingComment(true);
    try {
      const ok = await onAddComment(post.id, trimmed);
      if (ok) {
        setCommentText('');
        setCommentsOpen(true);
      }
    } finally {
      setSubmittingComment(false);
    }
  }

  return (
    <article
      className={`note-card board-masonry-item p-4 pt-5 ${
        post.pinned ? 'note-card-pinned' : ''
      }`}
      style={{ '--tape-rot': tapeRot }}
    >
      {/* Decorative pastel pushpin when pinned, else washi tape */}
      {post.pinned ? (
        <div
          className="absolute -top-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full border-2 border-[#e8b828] bg-banana px-2.5 py-0.5 text-[11px] font-bold text-ink shadow-sm"
          title="老師置頂貼文"
        >
          <Pin className="h-3 w-3 fill-ink" />
          置頂
        </div>
      ) : (
        <div className={`washi-tape ${tapeClass}`} aria-hidden="true" />
      )}

      {/* Header: Avatar + Name + Time + Menu */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={post.avatar || '/assets/avatars/avatar-1.png'}
            alt={post.authorName}
            className="h-9 w-9 shrink-0 rounded-xl border-2 border-[#efe5d6] bg-white object-cover"
          />
          <div className="min-w-0 leading-tight">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-bold text-ink">
                {post.authorName}
              </span>
              {post.seatNo && (
                <span className="rounded-md bg-butter/80 px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-ink">
                  {post.seatNo}
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[11px] text-ink-soft">
              {formatRelativeTime(post.createdAt)}
            </div>
          </div>
        </div>

        {canManage && (
          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="貼文選項"
              className="rounded-lg p-1.5 text-ink-soft transition hover:bg-butter/60 hover:text-ink"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-8 z-20 w-36 overflow-hidden rounded-2xl border-2 border-[#efe5d6] bg-white py-1 shadow-note-hover">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onTogglePin(post);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-bold text-ink hover:bg-butter/50"
                  >
                    {post.pinned ? (
                      <>
                        <PinOff className="h-3.5 w-3.5" /> 取消置頂
                      </>
                    ) : (
                      <>
                        <Pin className="h-3.5 w-3.5" /> 置頂貼文
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit(post);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-bold text-ink hover:bg-sky/50"
                >
                  <Pencil className="h-3.5 w-3.5" /> 編輯貼文
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete(post);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-bold text-red-600 hover:bg-peach/60"
                >
                  <Trash2 className="h-3.5 w-3.5" /> 刪除貼文
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Single Image (minimalist Padlet style) */}
      {post.imageUrl && (
        <button
          type="button"
          onClick={() => onOpenImage(post)}
          className="group mt-3 block w-full overflow-hidden rounded-2xl border-2 border-[#f2e8da] bg-white focus:outline-none"
        >
          <img
            src={post.imageUrl}
            alt={post.caption || `${post.authorName} 的分享圖片`}
            loading="lazy"
            className="max-h-72 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>
      )}

      {/* Caption */}
      {post.caption && (
        <p className="mt-3 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-ink">
          {post.caption}
        </p>
      )}

      {/* Reactions & comment count */}
      <div className="mt-3.5 flex items-center justify-between border-t border-dashed border-[#eadfce] pt-2.5">
        <button
          type="button"
          onClick={() => onLike(post.id)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
            post.liked
              ? 'bg-blush text-[#c43f7b]'
              : 'bg-[#f6efe4] text-ink-soft hover:bg-blush/60 hover:text-[#c43f7b]'
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${post.liked ? 'fill-current' : ''}`} />
          <span>{post.likeCount || 0}</span>
        </button>

        <button
          type="button"
          onClick={() => setCommentsOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#f6efe4] px-3 py-1 text-xs font-bold text-ink-soft transition hover:bg-sky/70 hover:text-ink"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          <span>{comments.length} 則留言</span>
        </button>
      </div>

      {/* Inline comments list (like Padlet) */}
      {(commentsOpen || comments.length > 0) && comments.length > 0 && (
        <div className="mt-2.5 space-y-2 rounded-2xl bg-[#fbf6ee] p-2.5">
          {(commentsOpen ? comments : comments.slice(-2)).map((c) => {
            const canDelCmt = isAdmin || Boolean(getCommentToken(c.id));
            return (
              <div key={c.id} className="group/cmt flex items-start gap-2 text-xs">
                <img
                  src={c.avatar || '/assets/avatars/avatar-1.png'}
                  alt={c.authorName}
                  className="mt-0.5 h-6 w-6 shrink-0 rounded-lg border border-[#efe5d6] bg-white object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-ink">{c.authorName}</span>
                    {c.seatNo && (
                      <span className="text-[10px] font-medium text-ink-soft">
                        {c.seatNo}
                      </span>
                    )}
                    <span className="text-[10px] text-[#a08d80]">
                      {formatRelativeTime(c.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 break-words text-ink">{c.text}</p>
                </div>
                {canDelCmt && (
                  <button
                    type="button"
                    onClick={() => onDeleteComment(post.id, c.id)}
                    title="刪除留言"
                    className="rounded p-1 text-[#b5a293] opacity-70 transition hover:bg-peach hover:text-red-600 hover:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
          {!commentsOpen && comments.length > 2 && (
            <button
              type="button"
              onClick={() => setCommentsOpen(true)}
              className="text-[11px] font-bold text-banana-deep hover:underline"
            >
              展開全部 {comments.length} 則留言
            </button>
          )}
        </div>
      )}

      {/* + 新增留言 quick bar */}
      {(!boardLocked || isAdmin) && (
        <form onSubmit={handleCommentSubmit} className="mt-2.5 flex items-center gap-1.5">
          <div className="relative flex-1">
            {!commentText && (
              <Plus className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#a08d80]" />
            )}
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="新增留言…"
              maxLength={300}
              className={`w-full rounded-full border border-[#efe5d6] bg-white py-1.5 pr-3 text-xs text-ink placeholder-[#a08d80] focus:border-banana-deep focus:outline-none focus:ring-2 focus:ring-butter ${
                commentText ? 'pl-3' : 'pl-7'
              }`}
            />
          </div>
          {commentText.trim() && (
            <button
              type="submit"
              disabled={submittingComment}
              aria-label="送出留言"
              className="rounded-full bg-banana p-1.5 text-ink transition hover:bg-banana-deep hover:text-white disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          )}
        </form>
      )}
    </article>
  );
}
