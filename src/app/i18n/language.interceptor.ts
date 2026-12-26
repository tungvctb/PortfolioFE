import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { environment } from '../../environments/environment';
import { LanguageService } from './language.service';

/**
 * Báo cho API biết giao diện đang hiện tiếng gì. Không có header này thì trình duyệt tự gửi
 * ngôn ngữ cài trong máy, câu lỗi có thể khác tiếng với giao diện.
 */
export const languageInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(`${environment.apiUrl}/`)) return next(req);
  return next(req.clone({ setHeaders: { 'Accept-Language': inject(LanguageService).current() } }));
};
