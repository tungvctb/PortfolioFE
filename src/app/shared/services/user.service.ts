import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface UserRoleRef {
  id: string;
  code: string;
  name: string;
}

export interface UserListItem {
  id: string;
  username: string;
  fullName: string;
  email: string;
  isEmailConfirmed: boolean;
  status: 'ACTIVE' | 'INACTIVE';
  /** null khi không bị khóa tạm hoặc đã hết hạn. */
  lockoutEndAt: string | null;
  roles: UserRoleRef[];
  /** Tài khoản admin hệ thống. */
  isProtected: boolean;
  createdAt: string;
}

export interface UserDetail extends UserListItem {
  permissions: string[];
  activeSessionCount: number;
  updatedAt: string | null;
  updatedBy: string | null;
}

/** Một dòng của GET /api/roles, chỉ các trường trang user cần. */
export interface RoleOption {
  id: string;
  code: string;
  name: string;
  description: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  isSystem: boolean;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface UserListQuery {
  page: number;
  pageSize: number;
  search: string;
  /** '' = mọi trạng thái. */
  status: '' | 'ACTIVE' | 'INACTIVE';
  /** '' = mọi role, 'none' = chưa có role, còn lại là mã role. */
  role: string;
}

const USERS_URL = `${environment.apiUrl}/app-users`;
const ROLES_URL = `${environment.apiUrl}/roles`;

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);

  list(query: UserListQuery): Promise<PagedResult<UserListItem>> {
    let params = new HttpParams().set('page', query.page).set('pageSize', query.pageSize);
    const search = query.search.trim();
    if (search) params = params.set('search', search);
    if (query.status) params = params.set('status', query.status);
    if (query.role) params = params.set('role', query.role);
    return firstValueFrom(this.http.get<PagedResult<UserListItem>>(USERS_URL, { params }));
  }

  get(id: string): Promise<UserDetail> {
    return firstValueFrom(this.http.get<UserDetail>(`${USERS_URL}/${encodeURIComponent(id)}`));
  }

  lock(id: string): Promise<UserDetail> {
    return firstValueFrom(this.http.post<UserDetail>(`${USERS_URL}/${encodeURIComponent(id)}/lock`, null));
  }

  unlock(id: string): Promise<UserDetail> {
    return firstValueFrom(this.http.post<UserDetail>(`${USERS_URL}/${encodeURIComponent(id)}/unlock`, null));
  }

  setRoles(id: string, roleIds: string[], expectedRoleIds: string[]): Promise<UserDetail> {
    return firstValueFrom(
      this.http.put<UserDetail>(`${USERS_URL}/${encodeURIComponent(id)}/roles`, { roleIds, expectedRoleIds })
    );
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${USERS_URL}/${encodeURIComponent(id)}`));
  }

  /** Cần roles.read. */
  roles(): Promise<RoleOption[]> {
    return firstValueFrom(this.http.get<RoleOption[]>(ROLES_URL));
  }
}
