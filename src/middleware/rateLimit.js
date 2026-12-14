// Giới hạn số request của mỗi địa chỉ IP trong một khoảng thời gian (thuật toán "fixed window").
// Ví dụ rateLimit({ windowMs: 15 * 60_000, max: 10 }): mỗi IP được 10 request trong 15 phút,
// request thứ 11 nhận 429 Too Many Requests cho đến khi hết 15 phút đó.
//
// Bộ đếm nằm trong bộ nhớ của tiến trình Node, nên chỉ đúng khi chạy một server.
// Chạy nhiều server sau load balancer thì cần bộ đếm chung, ví dụ Redis.
export function rateLimit({ windowMs, max, message = 'Bạn thao tác quá nhanh' }) {
  const hits = new Map(); // ip -> { count, resetAt }

  // Định kỳ xóa các IP đã hết hạn để Map không phình mãi. unref(): timer này không giữ tiến trình sống.
  setInterval(() => {
    const now = Date.now();
    for (const [ip, h] of hits) if (h.resetAt <= now) hits.delete(ip);
  }, windowMs).unref();

  return (req, res, next) => {
    const now = Date.now();
    let h = hits.get(req.ip);
    if (!h || h.resetAt <= now) {
      h = { count: 0, resetAt: now + windowMs };
      hits.set(req.ip, h);
    }
    h.count++;

    res.set('RateLimit-Limit', String(max));
    res.set('RateLimit-Remaining', String(Math.max(0, max - h.count)));
    if (h.count > max) {
      const seconds = Math.ceil((h.resetAt - now) / 1000);
      res.set('Retry-After', String(seconds));
      return res.status(429).json({ error: `${message}, hãy thử lại sau ${seconds} giây` });
    }
    next();
  };
}
