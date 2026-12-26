import { HttpErrorResponse } from '@angular/common/http';
import type { UiText } from '../../i18n/ui-text';

export const isNotFound = (err: unknown): boolean =>
  err instanceof HttpErrorResponse && err.status === 404;

/**
 * Câu báo lỗi cho người dùng. Backend trả problem+json, thông báo nằm ở detail và đã đúng ngôn ngữ
 * đang hiện (nhờ languageInterceptor), nên để nguyên văn.
 */
export function apiErrorMessage(err: unknown): UiText {
  if (err instanceof HttpErrorResponse) {
    if (typeof err.error?.detail === 'string') return { text: err.error.detail };
    // 429 không có detail, câu thông báo nằm ở title. Title của lỗi khác là tiếng Anh nên không đọc
    if (err.status === 429)
      return typeof err.error?.title === 'string' ? { text: err.error.title } : { key: 'errors.tooManyRequests' };
    // nginx trả 413 bằng HTML, không có detail
    if (err.status === 413) return { key: 'errors.imageTooLarge' };
    if (err.status === 401) return { key: 'errors.sessionExpired' };
    if (err.status === 403) return { key: 'errors.forbidden' };
    if (err.status === 0 || err.status >= 500) return { key: 'errors.network' };
  }
  return { key: 'errors.unknown' };
}

/** Lỗi 400 từ validator: errors là mảng { field, error }, error là câu của backend nên giữ dạng chuỗi. Dạng khác trả mảng rỗng. */
export function apiFieldErrors(err: unknown): { field: string; error: string }[] {
  if (!(err instanceof HttpErrorResponse) || err.status !== 400) return [];
  return Array.isArray(err.error?.errors) ? err.error.errors : [];
}
