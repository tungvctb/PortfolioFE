import { HttpErrorResponse } from '@angular/common/http';

export const isNotFound = (err: unknown): boolean =>
  err instanceof HttpErrorResponse && err.status === 404;

/** Câu báo lỗi cho người dùng. Backend trả problem+json, thông báo nằm ở detail. */
export function apiErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (typeof err.error?.detail === 'string') return err.error.detail;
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
