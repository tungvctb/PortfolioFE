/** Luật mật khẩu y như backend (AuthRules.ValidPassword). Trả chuỗi rỗng khi hợp lệ. */
export function passwordError(value: string): string {
  if (!value.trim()) return 'Mật khẩu không được để trống.';
  if (value.length < 8 || value.length > 72) return 'Mật khẩu phải có từ 8 tới 72 ký tự.';
  if (!/\p{L}/u.test(value)) return 'Mật khẩu phải có ít nhất một chữ cái.';
  if (new TextEncoder().encode(value).length > 72)
    return 'Mật khẩu quá dài: tối đa 72 byte (ký tự có dấu chiếm nhiều byte).';
  if (!/\p{Nd}/u.test(value)) return 'Mật khẩu phải có ít nhất một chữ số.';
  return '';
}
