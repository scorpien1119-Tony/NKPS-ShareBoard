const channels = new Map();

export function subscribeBoard(boardId, res) {
  if (!channels.has(boardId)) {
    channels.set(boardId, new Set());
  }
  const set = channels.get(boardId);
  set.add(res);

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(`event: connected\ndata: ${JSON.stringify({ boardId, ts: Date.now() })}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
      set.delete(res);
    }
  }, 25000);

  return () => {
    clearInterval(keepAlive);
    set.delete(res);
    if (set.size === 0) channels.delete(boardId);
  };
}

export function broadcastBoard(boardId, eventType, payload = {}) {
  const set = channels.get(boardId);
  if (!set || set.size === 0) return;
  const message = `event: ${eventType}\ndata: ${JSON.stringify({ ...payload, ts: Date.now() })}\n\n`;
  for (const res of set) {
    try {
      res.write(message);
    } catch {
      set.delete(res);
    }
  }
}

export function broadcastGlobal(eventType, payload = {}) {
  broadcastBoard('__home__', eventType, payload);
}
