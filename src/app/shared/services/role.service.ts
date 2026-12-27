import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Permission {
  id: string;
  /** Mã quyền, ví dụ "roles.read". */
  code: string;
  module: string;
  action: string;
  /** Mô tả lưu trong DB (hiện chỉ có tiếng Việt). */
  description: string | null;
}

export interface Role {
  id: string;
  code: string;
  name: string;
  description: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  /** Admin, Editor, Viewer: không sửa, xóa, đổi quyền được. */
  isSystem: boolean;
  userCount: number;
  permissionCount: number;
}

export interface RoleDetail extends Role {
  permissions: Permission[];
}

export interface RoleInput {
  name: string;
  /** null = không mô tả. */
  description: string | null;
}

/** Hai quyền chỉ role Admin có, không cấp cho role tùy chỉnh (ADR 0006 quy tắc 4). */
export const ADMIN_ONLY_PERMISSIONS = ['roles.assign-user', 'roles.assign-permission'];

const ROLES_URL = `${environment.apiUrl}/roles`;
const PERMISSIONS_URL = `${environment.apiUrl}/permissions`;

@Injectable({ providedIn: 'root' })
export class RoleService {
  private readonly http = inject(HttpClient);

  /** Mọi role, kể cả không hoạt động, sắp theo tên. Cần roles.read. */
  list(): Promise<Role[]> {
    return firstValueFrom(this.http.get<Role[]>(ROLES_URL));
  }

  get(id: string): Promise<RoleDetail> {
    return firstValueFrom(this.http.get<RoleDetail>(`${ROLES_URL}/${encodeURIComponent(id)}`));
  }

  create(input: RoleInput): Promise<RoleDetail> {
    return firstValueFrom(this.http.post<RoleDetail>(ROLES_URL, input));
  }

  update(id: string, input: RoleInput): Promise<RoleDetail> {
    return firstValueFrom(this.http.put<RoleDetail>(`${ROLES_URL}/${encodeURIComponent(id)}`, input));
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${ROLES_URL}/${encodeURIComponent(id)}`));
  }

  /** Đặt lại toàn bộ tập quyền. expectedPermissionIds: tập lúc mở, khác DB thì server trả 409. */
  setPermissions(id: string, permissionIds: string[], expectedPermissionIds: string[]): Promise<RoleDetail> {
    return firstValueFrom(
      this.http.put<RoleDetail>(`${ROLES_URL}/${encodeURIComponent(id)}/permissions`, {
        permissionIds,
        expectedPermissionIds,
      })
    );
  }

  /** Danh mục quyền, sắp theo module rồi action. Cần permissions.read. */
  permissions(): Promise<Permission[]> {
    return firstValueFrom(this.http.get<Permission[]>(PERMISSIONS_URL));
  }
}
