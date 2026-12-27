import type { TextKey } from '../i18n/ui-text';

/**
 * Danh sách tính năng của khu admin, khai báo ở một chỗ.
 * Sidebar và trang Tổng quan cùng đọc từ đây.
 *
 * Làm xong một tính năng: thêm `path` vào dòng của nó (route thì khai báo ở app.routes.ts).
 * Có `path`: hiện trong sidebar và ở mục "Nội dung quản lý được".
 * Chưa có `path`: nằm ở mục "Chưa có", không bấm được.
 * Muốn hiện số lượng trên trang Tổng quan thì thêm hàm đếm vào `counters` của OverviewComponent.
 */
export interface AdminFeature {
  key: string;
  /** Khóa của tên và mô tả trong file dịch. */
  nameKey: TextKey;
  descriptionKey: TextKey;
  /** Đường dẫn trang quản lý. Bỏ trống = chưa làm. */
  path?: string;
  /** Icon SVG trong sidebar. Bỏ trống thì dùng icon mặc định. */
  icon?: string;
  /** Quyền cần để đếm số lượng ở trang Tổng quan. Thiếu quyền thì không đếm, không báo lỗi. */
  readPermission?: string;
  /** Thiếu quyền này thì ẩn hẳn mục khỏi sidebar và trang Tổng quan. Bỏ trống = ai đăng nhập cũng thấy. */
  menuPermission?: string;
}

export const ADMIN_HOME = '/admin';

export const ADMIN_FEATURES: AdminFeature[] = [
  {
    key: 'projects',
    nameKey: 'features.projects.name',
    descriptionKey: 'features.projects.description',
    path: '/admin/projects',
    icon: `<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M3.75 6.75c0-.83.67-1.5 1.5-1.5h4.38l2 2.25h7.12c.83 0 1.5.67 1.5 1.5v9.25c0 .83-.67 1.5-1.5 1.5H5.25c-.83 0-1.5-.67-1.5-1.5v-11.5Z"/></svg>`,
  },
  {
    key: 'skills',
    nameKey: 'features.skills.name',
    descriptionKey: 'features.skills.description',
    path: '/admin/skills',
    readPermission: 'skills.read',
    icon: `<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="m12 3.75 2.55 5.17 5.7.83-4.13 4.02.98 5.68L12 16.77l-5.1 2.68.98-5.68-4.13-4.02 5.7-.83L12 3.75Z"/></svg>`,
  },
  {
    key: 'experience',
    nameKey: 'features.experience.name',
    descriptionKey: 'features.experience.description',
    path: '/admin/experiences',
    readPermission: 'experiences.read',
    icon: `<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M8.25 7.5V6a1.5 1.5 0 0 1 1.5-1.5h4.5a1.5 1.5 0 0 1 1.5 1.5v1.5M4.5 7.5h15a.75.75 0 0 1 .75.75v10.5a.75.75 0 0 1-.75.75h-15a.75.75 0 0 1-.75-.75V8.25a.75.75 0 0 1 .75-.75ZM3.75 12.75h16.5"/></svg>`,
  },
  { key: 'posts', nameKey: 'features.posts.name', descriptionKey: 'features.posts.description' },
  { key: 'images', nameKey: 'features.images.name', descriptionKey: 'features.images.description' },
  {
    key: 'users',
    nameKey: 'features.users.name',
    descriptionKey: 'features.users.description',
    path: '/admin/users',
    icon: `<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 5.15a3.5 3.5 0 0 1 0 6.7"/></svg>`,
  },
  {
    key: 'roles',
    nameKey: 'features.roles.name',
    descriptionKey: 'features.roles.description',
    path: '/admin/roles',
    readPermission: 'roles.read',
    menuPermission: 'roles.read',
    icon: `<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z"/><path d="M10.5 11.25a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0ZM12 12.75v2.5"/></svg>`,
  },
];

/** Mục có hiện với người có các quyền này không. */
export function canSeeFeature(feature: AdminFeature, permissions: readonly string[]): boolean {
  return !feature.menuPermission || permissions.includes(feature.menuPermission);
}
