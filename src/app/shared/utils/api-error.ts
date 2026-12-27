import { HttpErrorResponse } from '@angular/common/http';
import type { UiText } from '../../i18n/ui-text';

export const isNotFound = (err: unknown): boolean =>
  err instanceof HttpErrorResponse && err.status === 404;

/** Mã lỗi ổn định của backend (trường `code` trong problem+json), không có thì null. So bằng mã, không so câu chữ. */
export function apiErrorCode(err: unknown): string | null {
  if (!(err instanceof HttpErrorResponse)) return null;
  const code: unknown = err.error?.code;
  return typeof code === 'string' ? code : null;
}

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

export interface ApiFieldError {
  /** Tên ô theo cách viết của server ("Title", "title", "technologies[0]"), rỗng nếu là lỗi chung. */
  field: string;
  error: UiText;
}

/**
 * Lỗi từng ô trong lỗi 400. Validator trả mảng { field, error }, error là câu của backend nên giữ nguyên văn.
 * ASP.NET tự bắt (thiếu trường, JSON sai) trả object { "$.title": [câu kỹ thuật tiếng Anh] }: thay bằng câu của giao diện.
 */
export function apiFieldErrors(err: unknown): ApiFieldError[] {
  if (!(err instanceof HttpErrorResponse) || err.status !== 400) return [];
  const errors: unknown = err.error?.errors;
  if (Array.isArray(errors)) return errors.map(({ field, error }) => ({ field: field ?? '', error: { text: error ?? '' } }));
  if (!errors || typeof errors !== 'object') return [];
  return [
    ...Object.keys(errors).map((name): ApiFieldError => ({
      field: name.replace(/^\$\.?/, ''),
      error: { key: 'validation.invalidValue' },
    })),
    { field: '', error: { key: 'validation.invalidForm' } },
  ];
}

/** Gộp các lỗi 400 không khớp ô nào thành một câu ở vùng lỗi chung. Không có thì null. */
export function joinFieldErrors(errors: UiText[]): UiText | null {
  if (errors.some((error) => 'key' in error)) return { key: 'validation.invalidForm' };
  const text = errors.map((error) => ('text' in error ? error.text : '')).filter(Boolean).join(' ');
  return text ? { text } : null;
}
