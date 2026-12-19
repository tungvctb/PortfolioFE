import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/** Chưa đăng nhập thì chuyển sang /signin, đăng nhập xong quay lại trang cũ. */
export const authGuard: CanActivateChildFn = (_route, state) =>
  inject(AuthService).isLoggedIn() ||
  inject(Router).createUrlTree(['/signin'], { queryParams: { returnUrl: state.url } });
