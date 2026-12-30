import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, X } from 'lucide-react';
import { compressImageFile } from '../lib/image.js';

export function PostComposerModal({ open, initialPost, profile, onClose, onSubmit }) {
  const [caption, setCaption] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [removeImage, setRemoveImage] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const isEdit = Boolean(initialPost);

  useEffect(() => {
    if (!open) return;
    setCaption(initialPost?.caption || '');
    setPreviewUrl(initialPost?.imageUrl || '');
    setImageDataUrl('');
    setRemoveImage(false);
    setError('');
  }, [open, initialPost]);

  if (!open) return null;

  async function processFile(file) {
    if (!file) return;
    setError('');
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      setImageDataUrl(compressed);
      setPreviewUrl(compressed);
      setRemoveImage(false);
    } catch (err) {
      setError(err.message || '圖片處理失敗');
    } finally {
      setCompressing(false);
    }
  }

  function handlePaste(e) {
    const items = e.clipboardData?.items || [];
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          processFile(file);
        }
        break;
      }
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) processFile(file);
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    if (!caption.trim() && !previewUrl) {
      setError('請輸入一點文字或上傳一張圖片喔！');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSubmit({
        caption: caption.trim(),
        imageDataUrl,
        removeImage,
      });
      onClose();
    } catch (err) {
      setError(err.message || '送出失敗，請稍後再試');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
      onPaste={handlePaste}
    >
      <div className="note-card w-full max-w-lg p-6 pt-7" style={{ '--tape-rot': '1.2deg' }}>
        <div className="washi-tape washi-mint" aria-hidden="true" />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src={profile.avatar || '/assets/avatars/avatar-1.png'}
              alt={profile.authorName}
              className="h-10 w-10 rounded-xl border-2 border-[#efe5d6] bg-white object-cover"
            />
            <div>
              <h2 className="font-display text-lg font-bold text-ink">
                {isEdit ? '編輯貼文' : '新增便利貼'}
              </h2>
              <p className="text-xs text-ink-soft">
                以 <strong className="text-ink">{profile.authorName || '同學'}</strong>
                {profile.seatNo ? `（${profile.seatNo}）` : ''} 發布
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-ink-soft transition hover:bg-butter/60 hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="mt-4 space-y-4">
          {/* Image Dropzone / Preview */}
          <div>
            {previewUrl ? (
              <div className="relative overflow-hidden rounded-2xl border-2 border-[#efe5d6] bg-white">
                <img
                  src={previewUrl}
                  alt="預覽圖片"
                  className="max-h-60 w-full object-contain bg-[#faf6ee]"
                />
                <div className="absolute right-2 top-2 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="rounded-xl border border-[#efe5d6] bg-white/95 px-2.5 py-1.5 text-xs font-bold text-ink shadow-sm hover:bg-butter"
                  >
                    換圖
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewUrl('');
                      setImageDataUrl('');
                      setRemoveImage(true);
                    }}
                    className="rounded-xl border border-[#efe5d6] bg-white/95 p-1.5 text-red-600 shadow-sm hover:bg-peach"
                    title="移除圖片"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-7 text-center transition ${
                  dragOver
                    ? 'border-banana-deep bg-butter/50'
                    : 'border-[#dfd1be] bg-[#faf6ee] hover:border-banana-deep hover:bg-butter/30'
                }`}
              >
                {compressing ? (
                  <Loader2 className="h-8 w-8 animate-spin text-banana-deep" />
                ) : (
                  <ImagePlus className="h-8 w-8 text-banana-deep" />
                )}
                <span className="mt-2 text-sm font-bold text-ink">
                  {compressing ? '圖片最佳化壓縮中…' : '點擊拍照 / 選擇圖片'}
                </span>
                <span className="mt-1 text-xs text-ink-soft">
                  支援拖曳或直接 Ctrl+V 貼上（單張圖片，自動壓縮）
                </span>
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                processFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>

          {/* Caption */}
          <div>
            <label className="mb-1 block text-xs font-bold text-ink-soft">
              想說的話（選填，最多 600 字）
            </label>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={4}
              maxLength={600}
              placeholder="寫下你的心得、說明或小驚喜…"
              className="w-full resize-none rounded-2xl border-2 border-[#efe5d6] bg-white px-4 py-3 text-sm leading-relaxed text-ink placeholder-[#a08d80] focus:border-banana-deep focus:outline-none focus:ring-2 focus:ring-butter"
            />
            <div className="mt-1 text-right text-[11px] text-ink-soft">
              {caption.length} / 600
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-peach/80 px-3 py-2 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border-2 border-[#efe5d6] bg-white px-4 py-2 text-sm font-bold text-ink-soft hover:bg-[#faf6ee]"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving || compressing}
              className="btn-sticker inline-flex items-center gap-1.5 rounded-xl border-2 border-[#e8b828] bg-banana px-5 py-2 text-sm font-bold text-ink disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEdit ? '儲存變更' : '貼上留言牆！'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
