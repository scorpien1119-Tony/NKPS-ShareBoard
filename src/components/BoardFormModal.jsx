import React, { useEffect, useState } from 'react';
import { Loader2, Lock, Unlock, X } from 'lucide-react';
import { ACCENTS } from '../lib/constants.js';

export function BoardFormModal({ open, initialBoard, onClose, onSubmit }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [accent, setAccent] = useState('butter');
  const [locked, setLocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const isEdit = Boolean(initialBoard);

  useEffect(() => {
    if (!open) return;
    setTitle(initialBoard?.title || '');
    setDescription(initialBoard?.description || '');
    setAccent(initialBoard?.accent || 'butter');
    setLocked(Boolean(initialBoard?.locked));
    setError('');
  }, [open, initialBoard]);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) {
      setError('請輸入看板主題名稱');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        accent,
        locked,
      });
      onClose();
    } catch (err) {
      setError(err.message || '儲存失敗');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm">
      <div className="note-card w-full max-w-md p-6 pt-7" style={{ '--tape-rot': '-0.8deg' }}>
        <div className="washi-tape washi-sky" aria-hidden="true" />

        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-ink">
            {isEdit ? '編輯主題看板' : '建立新主題看板'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-ink-soft hover:bg-butter/60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-ink-soft">
              看板主題名稱 *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：畫國旗、校外教學心得分享"
              maxLength={60}
              autoFocus
              className="w-full rounded-xl border-2 border-[#efe5d6] bg-white px-3.5 py-2.5 text-sm text-ink focus:border-banana-deep focus:outline-none focus:ring-2 focus:ring-butter"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-ink-soft">
              副標題或活動說明（選填）
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={200}
              placeholder="例如：掃描 QR Code 上傳作品並寫下你的靈感！"
              className="w-full resize-none rounded-xl border-2 border-[#efe5d6] bg-white px-3.5 py-2 text-sm text-ink focus:border-banana-deep focus:outline-none focus:ring-2 focus:ring-butter"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-bold text-ink-soft">
              粉彩紙膠帶主題色
            </label>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {ACCENTS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setAccent(item.key)}
                  className={`flex flex-col items-center gap-1 rounded-xl border-2 p-2 transition ${
                    accent === item.key
                      ? `${item.ring} ${item.badge} scale-105`
                      : 'border-[#efe5d6] bg-white hover:bg-[#faf6ee]'
                  }`}
                >
                  <span className={`h-5 w-5 rounded-full border border-ink/15 ${item.badge}`} />
                  <span className="text-[10px] font-bold text-ink">{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          {isEdit && (
            <button
              type="button"
              onClick={() => setLocked((v) => !v)}
              className={`flex w-full items-center justify-between rounded-xl border-2 px-4 py-2.5 text-sm font-bold transition ${
                locked
                  ? 'border-peach-deep bg-peach/70 text-ink'
                  : 'border-mint-deep/70 bg-mint/50 text-ink'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {locked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                {locked ? '看板已鎖定（暫停學生發文與留言）' : '看板開放中（學生可自由發文與留言）'}
              </span>
            </button>
          )}

          {error && (
            <div className="rounded-xl bg-peach/80 px-3 py-2 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border-2 border-[#efe5d6] bg-white px-4 py-2 text-sm font-bold text-ink-soft"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-sticker inline-flex items-center gap-1.5 rounded-xl border-2 border-[#e8b828] bg-banana px-5 py-2 text-sm font-bold text-ink disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEdit ? '儲存設定' : '立即建立看板'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
