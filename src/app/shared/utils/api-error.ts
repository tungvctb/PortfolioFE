import { HttpErrorResponse } from '@angular/common/http';

export const isNotFound = (err: unknown): boolean =>
  err instanceof HttpErrorResponse && err.status === 404;

/** Câu báo lỗi cho người dùng. Backend trả problem+json, thông báo nằm ở detail. */
export function apiErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (typeof err.error?.detail === 'string') return err.error.detail;
    // 429 không có detail, câu thông báo nằm ở title. Title của lỗi khác là tiếng Anh nên không đọc
    if (err.status === 429)
      return typeof err.error?.title === 'string' ? err.error.title : 'Bạn thao tác quá nhanh, vui lòng thử lại sau.';
    // nginx trả 413 bằng HTML, không có detail
    if (err.status === 413) return 'Ảnh không được vượt quá 5 MB.';
    if (err.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    if (err.status === 403) return 'Bạn không có quyền thực hiện thao tác này.';
    if (err.status === 0 || err.status >= 500) return 'Không kết nối được máy chủ. Vui lòng thử lại sau.';
  }
  return 'Đã có lỗi xảy ra. Vui lòng thử lại.';
}

/** Lỗi 400 từ validator: errors là mảng { field, error }. Dạng khác trả mảng rỗng. */
export function apiFieldErrors(err: unknown): { field: string; error: string }[] {
  if (!(err instanceof HttpErrorResponse) || err.status !== 400) return [];
  return Array.isArray(err.error?.errors) ? err.error.errors : [];
}
