import React from 'react';
import { X } from 'lucide-react';

export function ImageLightbox({ post, onClose }) {
  if (!post || !post.imageUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-5 top-5 rounded-full bg-white/90 p-2 text-ink shadow-md hover:bg-butter"
        aria-label="關閉預覽"
      >
        <X className="h-5 w-5" />
      </button>

      <div
        className="max-h-[90vh] max-w-4xl overflow-hidden rounded-3xl border-4 border-white bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={post.imageUrl}
          alt={post.caption || post.authorName}
          className="max-h-[75vh] w-auto max-w-full object-contain bg-[#faf6ee]"
        />
        <div className="flex items-center gap-3 px-4 py-3">
          <img
            src={post.avatar || '/assets/avatars/avatar-1.png'}
            alt={post.authorName}
            className="h-8 w-8 rounded-lg border border-[#efe5d6]"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <span>{post.authorName}</span>
              {post.seatNo && (
                <span className="rounded bg-butter px-1.5 py-0.5 text-[11px]">
                  {post.seatNo}
                </span>
              )}
            </div>
            {post.caption && (
              <p className="truncate text-xs text-ink-soft">{post.caption}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
