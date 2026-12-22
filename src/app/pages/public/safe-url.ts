/** Chỉ trả về URL http(s) hợp lệ; còn lại (rỗng, javascript:, ...) trả null. */
export function safeUrl(value: string | null | undefined): string | null {
  const v = (value ?? '').trim();
  if (!v) return null;
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}
