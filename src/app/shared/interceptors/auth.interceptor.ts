import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

// Các endpoint này tự lo token, không gắn và không refresh
const SKIP = ['login', 'refresh', 'logout'].map((name) => `${environment.apiUrl}/auth/${name}`);

const withToken = (req: HttpRequest<unknown>, token: string) =>
  req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });

/** Gắn access token vào request gọi API; gặp 401 thì đổi token rồi gửi lại một lần. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(`${environment.apiUrl}/`) || SKIP.includes(req.url)) return next(req);

  const auth = inject(AuthService);
  const token = auth.accessToken;
  if (!token) return next(req);

  return next(withToken(req, token)).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || err.status !== 401) return throwError(() => err);

      return from(auth.refresh(token)).pipe(
        catchError(() => throwError(() => err)),
        switchMap((newToken) => next(withToken(req, newToken)))
      );
    })
  );
};
