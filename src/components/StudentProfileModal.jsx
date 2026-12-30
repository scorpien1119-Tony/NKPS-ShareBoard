import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AVATARS } from '../lib/constants.js';

export function StudentProfileModal({ open, initialProfile, onClose, onSave }) {
  const [seatNo, setSeatNo] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0].src);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSeatNo(initialProfile?.seatNo || '');
    setAuthorName(initialProfile?.authorName || '');
    setAvatar(initialProfile?.avatar || AVATARS[0].src);
    setError('');
  }, [open, initialProfile]);

  if (!open) return null;

  function handleSubmit(e) {
    e.preventDefault();
    if (!authorName.trim()) {
      setError('請先輸入你的暱稱或姓名喔！');
      return;
    }
    onSave({ seatNo: seatNo.trim(), authorName: authorName.trim(), avatar });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm">
      <div className="note-card w-full max-w-md p-6 pt-7" style={{ '--tape-rot': '-1.5deg' }}>
        <div className="washi-tape washi-peach" aria-hidden="true" />

        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-ink">設定我的小檔案</h2>
            <p className="mt-0.5 text-xs text-ink-soft">
              免登入！這台裝置會自動記住你的頭像與姓名
            </p>
          </div>
          {initialProfile?.authorName && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-ink-soft hover:bg-butter/60"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Avatar picker */}
          <div>
            <label className="mb-2 block text-xs font-bold text-ink-soft">
              挑選你的 Nano Banana 小頭像
            </label>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {AVATARS.map((item) => {
                const selected = avatar === item.src;
                return (
                  <button
                    key={item.src}
                    type="button"
                    onClick={() => setAvatar(item.src)}
                    className={`flex flex-col items-center rounded-2xl border-2 p-1.5 transition ${
                      selected
                        ? 'scale-105 border-banana-deep bg-butter/60 shadow-sm'
                        : 'border-[#efe5d6] bg-white hover:bg-[#faf6ee]'
                    }`}
                  >
                    <img
                      src={item.src}
                      alt={item.label}
                      className="h-11 w-11 rounded-xl object-cover"
                    />
                    <span className="mt-1 text-[10px] font-bold text-ink-soft">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-1">
              <label className="mb-1 block text-xs font-bold text-ink-soft">
                座號／班級
              </label>
              <input
                type="text"
                value={seatNo}
                onChange={(e) => setSeatNo(e.target.value)}
                placeholder="例如 60633"
                maxLength={20}
                className="w-full rounded-xl border-2 border-[#efe5d6] bg-white px-3 py-2 text-sm text-ink focus:border-banana-deep focus:outline-none focus:ring-2 focus:ring-butter"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-bold text-ink-soft">
                暱稱／姓名 *
              </label>
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="例如 小明"
                maxLength={30}
                autoFocus
                className="w-full rounded-xl border-2 border-[#efe5d6] bg-white px-3 py-2 text-sm text-ink focus:border-banana-deep focus:outline-none focus:ring-2 focus:ring-butter"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-peach/80 px-3 py-2 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn-sticker w-full rounded-xl border-2 border-[#e8b828] bg-banana py-2.5 text-sm font-bold text-ink"
          >
            準備好了，開始分享！
          </button>
        </form>
      </div>
    </div>
  );
}
