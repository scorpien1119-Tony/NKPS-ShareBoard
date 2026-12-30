import React from 'react';
import { Lock, MessageCircle, Pencil, QrCode, StickyNote, Trash2 } from 'lucide-react';
import { formatRelativeTime, getAccentMeta } from '../lib/constants.js';

export function BoardCard({ board, index, isAdmin, onOpen, onQr, onEdit, onDelete }) {
  const accent = getAccentMeta(board.accent);
  const rot = index % 3 === 0 ? '-1.8deg' : index % 3 === 1 ? '1.2deg' : '-0.6deg';

  return (
    <div
      className="note-card group flex flex-col p-5 pt-7"
      style={{ '--tape-rot': rot }}
    >
      <div className={`washi-tape ${accent.tape}`} aria-hidden="true" />

      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpen(board.id)}
          className="flex-1 text-left focus:outline-none"
        >
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-lg font-bold text-ink transition-colors group-hover:text-banana-deep">
              {board.title}
            </h3>
            {board.locked && (
              <span className="inline-flex items-center gap-1 rounded-full bg-peach px-2 py-0.5 text-[11px] font-bold text-ink">
                <Lock className="h-3 w-3" />
                已鎖定
              </span>
            )}
          </div>
          {board.description && (
            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-soft">
              {board.description}
            </p>
          )}
        </button>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-dashed border-[#eadfce] pt-3">
        <div className="flex items-center gap-3 text-xs font-medium text-ink-soft">
          <span className="inline-flex items-center gap-1">
            <StickyNote className="h-3.5 w-3.5" />
            {board.postCount || 0} 則
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageCircle className="h-3.5 w-3.5" />
            {board.commentCount || 0}
          </span>
          <span className="hidden sm:inline text-[#a08d80]">
            {formatRelativeTime(board.updatedAt)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQr(board);
            }}
            title="分享 QR Code"
            className="rounded-xl border border-[#efe5d6] bg-butter/70 p-2 text-ink transition hover:bg-banana"
          >
            <QrCode className="h-4 w-4" />
          </button>
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(board);
                }}
                title="編輯看板"
                className="rounded-xl border border-[#efe5d6] bg-white p-2 text-ink-soft transition hover:bg-sky hover:text-ink"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(board);
                }}
                title="刪除看板"
                className="rounded-xl border border-[#efe5d6] bg-white p-2 text-ink-soft transition hover:bg-peach hover:text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onOpen(board.id)}
        className={`btn-sticker mt-3.5 w-full rounded-xl border-2 border-[#efe5d6] py-2 text-sm font-bold text-ink ${accent.badge}`}
      >
        進入看板
      </button>
    </div>
  );
}
