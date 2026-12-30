/**
 * Compresses an uploaded image file on the client so it uploads rapidly on mobile
 * and stays well within Google Cloud Firestore / Cloud Run limits.
 */
export async function compressImageFile(file, { maxDim = 1080, quality = 0.78 } = {}) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('請選擇圖片檔案（JPG、PNG、WebP、GIF）');
  }

  // Keep small animated GIFs intact when under ~450KB
  if (file.type === 'image/gif' && file.size < 450 * 1024) {
    return fileToDataUrl(file);
  }

  const dataUrl = await fileToDataUrl(file);
  const img = await loadImage(dataUrl);

  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  let width = Math.max(1, Math.round(img.width * scale));
  let height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  // Prefer WebP, fallback to JPEG
  let result = canvas.toDataURL('image/webp', quality);
  if (!result.startsWith('data:image/webp')) {
    result = canvas.toDataURL('image/jpeg', quality);
  }

  // Extra shrink pass if still over ~580KB base64 payload (~435KB binary)
  if (result.length > 580 * 1024) {
    const shrink = 0.72;
    canvas.width = Math.max(1, Math.round(width * shrink));
    canvas.height = Math.max(1, Math.round(height * shrink));
    const ctx2 = canvas.getContext('2d');
    ctx2.fillStyle = '#FFFFFF';
    ctx2.fillRect(0, 0, canvas.width, canvas.height);
    ctx2.drawImage(img, 0, 0, canvas.width, canvas.height);
    result = canvas.toDataURL('image/webp', 0.7);
    if (!result.startsWith('data:image/webp')) {
      result = canvas.toDataURL('image/jpeg', 0.7);
    }
  }

  return result;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('讀取圖片失敗'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('無法解析此圖片檔案'));
    img.src = src;
  });
}
