import type { UiText } from '../../i18n/ui-text';

/** Luật mật khẩu y như backend (AuthRules.ValidPassword). Trả null khi hợp lệ. */
export function passwordError(value: string): UiText | null {
  if (!value.trim()) return { key: 'validation.password.required' };
  if (value.length < 8 || value.length > 72) return { key: 'validation.password.length' };
  // Backend xét từng đơn vị UTF-16 nên chữ, số ngoài BMP (ví dụ U+1D41A) không được tính: bỏ các nửa surrogate
  const bmp = value.replace(/[\uD800-\uDFFF]/g, '');
  if (!/\p{L}/u.test(bmp)) return { key: 'validation.password.letter' };
  if (new TextEncoder().encode(value).length > 72) return { key: 'validation.password.bytes' };
  if (!/\p{Nd}/u.test(bmp)) return { key: 'validation.password.digit' };
  return null;
}
