/** Luật mật khẩu y như backend (AuthRules.ValidPassword). Trả chuỗi rỗng khi hợp lệ. */
export function passwordError(value: string): string {
  if (!value.trim()) return 'Mật khẩu không được để trống.';
  if (value.length < 8 || value.length > 72) return 'Mật khẩu phải có từ 8 tới 72 ký tự.';
  // Backend xét từng đơn vị UTF-16 nên chữ, số ngoài BMP (ví dụ U+1D41A) không được tính: bỏ các nửa surrogate
  const bmp = value.replace(/[\uD800-\uDFFF]/g, '');
  if (!/\p{L}/u.test(bmp)) return 'Mật khẩu phải có ít nhất một chữ cái.';
  if (new TextEncoder().encode(value).length > 72)
    return 'Mật khẩu quá dài: tối đa 72 byte (ký tự có dấu chiếm nhiều byte).';
  if (!/\p{Nd}/u.test(bmp)) return 'Mật khẩu phải có ít nhất một chữ số.';
  return '';
}
