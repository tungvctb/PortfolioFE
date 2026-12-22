import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AuthUser {
  id: string;
  username: string;
  email: string | null;
  roles: string[];
  permissions: string[];
}

interface AuthSession {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: string;
  user: AuthUser;
}

const STORAGE_KEY = 'auth';
const AUTH_URL = `${environment.apiUrl}/auth`;

function readSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly session = signal<AuthSession | null>(readSession());
  private refreshing?: Promise<string>;

  readonly user = computed(() => this.session()?.user ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);

  constructor() {
    // Đăng nhập, đăng xuất hoặc đổi token ở tab khác
    window.addEventListener('storage', (e) => {
      if (e.key !== STORAGE_KEY && e.key !== null) return;
      const wasLoggedIn = this.isLoggedIn();
      this.session.set(readSession());
      if (wasLoggedIn && !this.isLoggedIn() && this.router.url.startsWith('/admin')) {
        this.router.navigateByUrl('/signin');
      }
    });
  }

  get accessToken(): string | null {
    return this.session()?.accessToken ?? null;
  }

  /** remember = true: giữ đăng nhập sau khi đóng trình duyệt. */
  async login(username: string, password: string, remember: boolean): Promise<void> {
    const session = await firstValueFrom(
      this.http.post<AuthSession>(`${AUTH_URL}/login`, { username, password })
    );
    this.clear();
    this.save(session, remember ? localStorage : sessionStorage);
  }

  /** Tạo tài khoản, không tự đăng nhập. */
  async register(body: { username: string; email: string; password: string; fullName: string }): Promise<void> {
    await firstValueFrom(this.http.post(`${AUTH_URL}/register`, body));
  }

  async logout(): Promise<void> {
    let session = readSession();
    this.clear();
    await this.router.navigateByUrl('/signin');
    if (!session) return;

    // Hủy refresh token phía server. Lỗi ở đây không cản việc đăng xuất trên máy.
    try {
      if (new Date(session.accessTokenExpiresAt).getTime() <= Date.now()) {
        session = await this.requestRefresh(session);
      }
      await firstValueFrom(
        this.http.post(
          `${AUTH_URL}/logout`,
          { refreshToken: session.refreshToken },
          { headers: { Authorization: `Bearer ${session.accessToken}` } }
        )
      );
    } catch {
      // Refresh token sẽ tự hết hạn
    }
  }

  /** Xin đặt lại mật khẩu. Trả câu thông báo của API, giống nhau dù email có hay không. */
  async forgotPassword(email: string): Promise<string> {
    const res = await firstValueFrom(
      this.http.post<{ message: string }>(`${AUTH_URL}/forgot-password`, { email })
    );
    return res.message;
  }

  async resetPassword(email: string, token: string, newPassword: string): Promise<string> {
    const res = await firstValueFrom(
      this.http.post<{ message: string }>(`${AUTH_URL}/reset-password`, { email, token, newPassword })
    );
    return res.message;
  }

  /** Đổi token mới. Nhiều request cùng gặp 401 chỉ gọi API một lần. */
  refresh(usedToken: string): Promise<string> {
    this.refreshing ??= this.withLock(() => this.doRefresh(usedToken)).finally(
      () => (this.refreshing = undefined)
    );
    return this.refreshing;
  }

  private async doRefresh(usedToken: string): Promise<string> {
    const current = readSession();
    if (!current) throw new Error('Chưa đăng nhập.');

    // Tab khác vừa đổi token xong thì dùng luôn
    if (current.accessToken !== usedToken) {
      this.session.set(current);
      return current.accessToken;
    }

    let next: AuthSession;
    try {
      next = await this.requestRefresh(current);
    } catch (err) {
      // Chỉ đăng xuất khi server từ chối token, không phải khi mất mạng
      if (err instanceof HttpErrorResponse && (err.status === 400 || err.status === 401)) {
        this.clear();
        // Trang công khai giữ nguyên, chỉ khu admin mới bị chuyển sang đăng nhập
        if (this.router.url.startsWith('/admin')) {
          this.router.navigate(['/signin'], { queryParams: { returnUrl: this.router.url } });
        }
      }
      throw err;
    }

    // Người dùng đã đăng xuất trong lúc chờ
    if (readSession()?.refreshToken !== current.refreshToken) throw new Error('Phiên đã thay đổi.');

    this.save(next, sessionStorage.getItem(STORAGE_KEY) ? sessionStorage : localStorage);
    return next.accessToken;
  }

  private requestRefresh(session: AuthSession): Promise<AuthSession> {
    return firstValueFrom(
      this.http.post<AuthSession>(`${AUTH_URL}/refresh`, {
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      })
    );
  }

  // Server coi refresh token dùng lại là bị lộ và hủy mọi phiên,
  // nên các tab phải đổi token lần lượt.
  private async withLock<T>(action: () => Promise<T>): Promise<T> {
    return navigator.locks ? await navigator.locks.request('auth-refresh', action) : action();
  }

  private save(session: AuthSession, storage: Storage): void {
    storage.setItem(STORAGE_KEY, JSON.stringify(session));
    this.session.set(session);
  }

  private clear(): void {
    sessionStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    this.session.set(null);
  }
}
