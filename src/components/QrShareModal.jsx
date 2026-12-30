import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, X } from 'lucide-react';

export function QrShareModal({ board, onClose }) {
  const canvasRef = useRef(null);
  const [copied, setCopied] = useState(false);

  const shareUrl = board
    ? `${window.location.origin}/b/${board.id}`
    : '';

  useEffect(() => {
    if (!board || !canvasRef.current) return;
    QRCode.toCanvas(
      canvasRef.current,
      shareUrl,
      {
        width: 300,
        margin: 2,
        color: {
          dark: '#4A3B32',
          light: '#FFFFFF',
        },
        errorCorrectionLevel: 'M',
      },
      () => {}
    );
  }, [board, shareUrl]);

  if (!board) return null;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const input = document.createElement('input');
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  }

  function handleDownload() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const out = document.createElement('canvas');
    out.width = 640;
    out.height = 760;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#FAF6EE';
    ctx.fillRect(0, 0, out.width, out.height);

    // Polaroid card
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#EFE5D6';
    ctx.lineWidth = 6;
    ctx.fillRect(70, 50, 500, 660);
    ctx.strokeRect(70, 50, 500, 660);

    ctx.drawImage(canvas, 120, 100, 400, 400);

    ctx.fillStyle = '#4A3B32';
    ctx.font = 'bold 34px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(board.title.slice(0, 18), 320, 565);

    ctx.fillStyle = '#7A675B';
    ctx.font = '20px "Noto Sans TC", sans-serif';
    ctx.fillText('掃描 QR Code 一起分享與留言', 320, 615);

    ctx.fillStyle = '#E8B828';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('NKPS ShareBoard', 320, 665);

    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `NKPS-QR-${board.id}.png`;
    a.click();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`${board.title} QR Code 分享`}
    >
      <div
        className="note-card w-full max-w-md p-6 pt-7 text-center"
        style={{ '--tape-rot': '-1deg' }}
      >
        <div className="washi-tape washi-butter" aria-hidden="true" />

        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-xl p-1.5 text-ink-soft hover:bg-butter/60"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="font-display text-xl font-bold text-ink">{board.title}</h2>
        <p className="mt-1 text-xs font-medium text-ink-soft">
          投影到大螢幕，讓大家用手機掃碼立即上來留言與貼圖片！
        </p>

        <div className="mx-auto mt-5 inline-flex flex-col items-center rounded-3xl border-2 border-[#efe5d6] bg-white p-4 shadow-note">
          <canvas ref={canvasRef} className="rounded-xl" />
          <div className="mt-2 flex items-center gap-1.5 text-xs font-bold text-banana-deep">
            <img
              src="/assets/logo-banana.png"
              alt=""
              className="h-5 w-5 object-contain"
            />
            NKPS ShareBoard
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border-2 border-[#efe5d6] bg-[#faf6ee] px-3 py-2 text-left">
          <span className="flex-1 truncate text-xs font-medium text-ink-soft">
            {shareUrl}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="btn-sticker flex items-center justify-center gap-1.5 rounded-xl border-2 border-sky-deep/70 bg-sky py-2.5 text-sm font-bold text-ink"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? '已複製！' : '複製連結'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="btn-sticker flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#e8b828] bg-banana py-2.5 text-sm font-bold text-ink"
          >
            <Download className="h-4 w-4" />
            下載 QR 圖
          </button>
        </div>
      </div>
    </div>
  );
}
