export const AVATARS = [
  { src: '/assets/avatars/avatar-1.png', label: '小香蕉' },
  { src: '/assets/avatars/avatar-2.png', label: '蜜桃貓' },
  { src: '/assets/avatars/avatar-3.png', label: '薄荷兔' },
  { src: '/assets/avatars/avatar-4.png', label: '晴空熊' },
  { src: '/assets/avatars/avatar-5.png', label: '芋香柴' },
  { src: '/assets/avatars/avatar-6.png', label: '草莓蛙' },
];

export const ACCENTS = [
  { key: 'butter', label: '奶油黃', tape: 'washi-butter', badge: 'bg-butter', ring: 'border-banana-deep' },
  { key: 'peach', label: '蜜桃粉', tape: 'washi-peach', badge: 'bg-peach', ring: 'border-peach-deep' },
  { key: 'mint', label: '薄荷綠', tape: 'washi-mint', badge: 'bg-mint', ring: 'border-mint-deep' },
  { key: 'sky', label: '晴空藍', tape: 'washi-sky', badge: 'bg-sky', ring: 'border-sky-deep' },
  { key: 'lavender', label: '薰衣草', tape: 'washi-lavender', badge: 'bg-lavender', ring: 'border-lavender-deep' },
  { key: 'blush', label: '草莓奶', tape: 'washi-blush', badge: 'bg-blush', ring: 'border-blush-deep' },
];

export function getAccentMeta(key) {
  return ACCENTS.find((a) => a.key === key) || ACCENTS[0];
}

export function formatRelativeTime(timestamp) {
  const diff = Math.max(0, Date.now() - Number(timestamp || 0));
  const sec = Math.floor(diff / 1000);
  if (sec < 45) return '剛剛';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} 分鐘前`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} 小時前`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day} 天前`;
  const d = new Date(timestamp);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
