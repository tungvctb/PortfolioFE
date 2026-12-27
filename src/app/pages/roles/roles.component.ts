import { Component, Injector, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { TranslatePipe, TranslateSlotDirective, TranslateSlotsComponent } from '@ngx-translate/core';
import { UiText, UiTextPipe } from '../../i18n/ui-text';
import { PageBreadcrumbComponent } from '../../shared/components/common/page-breadcrumb/page-breadcrumb.component';
import { AlertComponent } from '../../shared/components/ui/alert/alert.component';
import { ButtonComponent } from '../../shared/components/ui/button/button.component';
import { ModalComponent } from '../../shared/components/ui/modal/modal.component';
import { AuthService } from '../../shared/services/auth.service';
import { Role, RoleDetail, RoleService } from '../../shared/services/role.service';
import { apiErrorMessage, isNotFound } from '../../shared/utils/api-error';
import { focusAfterRender } from '../../shared/utils/focus';
import { RoleFormComponent } from './role-form/role-form.component';
import { RolePermissionsComponent } from './role-permissions/role-permissions.component';

interface Notice {
  variant: 'success' | 'warning';
  title: UiText;
  message: UiText;
}

/** Bỏ trường permissions của RoleDetail để giữ đúng kiểu một dòng danh sách. */
function toRole({ permissions: _permissions, ...role }: RoleDetail): Role {
  return role;
}

@Component({
  selector: 'app-roles',
  imports: [
    AlertComponent,
    ButtonComponent,
    ModalComponent,
    PageBreadcrumbComponent,
    RoleFormComponent,
    RolePermissionsComponent,
    TranslatePipe,
    TranslateSlotDirective,
    TranslateSlotsComponent,
    UiTextPipe,
  ],
  templateUrl: './roles.component.html',
})
export class RolesComponent {
  private readonly roleService = inject(RoleService);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);

  private readonly permissions = computed(() => this.auth.user()?.permissions ?? []);
  readonly canRead = computed(() => this.permissions().includes('roles.read'));
  readonly canCreate = computed(() => this.permissions().includes('roles.create'));
  readonly canUpdate = computed(() => this.permissions().includes('roles.update'));
  readonly canDelete = computed(() => this.permissions().includes('roles.delete'));
  /** Đổi được quyền của role tùy chỉnh (cần cả danh mục quyền). Chỉ để chọn chữ trên nút. */
  readonly canEditPermissions = computed(
    () => this.permissions().includes('roles.assign-permission') && this.permissions().includes('permissions.read')
  );

  readonly roles = signal<Role[]>([]);
  /** Đã tải xong ít nhất một lần: tải lại thì giữ danh sách cũ trên màn hình. */
  readonly loaded = signal(false);
  readonly loading = signal(false);
  readonly loadError = signal<UiText | null>(null);
  readonly notice = signal<Notice | null>(null);

  readonly formOpen = signal(false);
  /** Role đang sửa tên, null = tạo mới. */
  readonly editing = signal<Role | null>(null);

  /** Role đang mở hộp thoại quyền. */
  readonly permissionsTarget = signal<Role | null>(null);

  readonly deleteTarget = signal<Role | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal<UiText | null>(null);

  /** Số thứ tự lượt tải, để bỏ kết quả của lượt cũ. */
  private seq = 0;

  constructor() {
    // Thiếu quyền đọc thì không gọi API, trang tự báo. Quyền có lại về sau (refresh token ở tab khác) thì tải
    effect(() => {
      if (this.canRead() && !this.loaded() && !this.loading() && !this.loadError()) untracked(() => this.load());
    });
  }

  async load() {
    const mySeq = ++this.seq;
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const list = await this.roleService.list();
      if (mySeq !== this.seq) return;
      this.roles.set(list);
      this.loaded.set(true);
    } catch (err) {
      if (mySeq !== this.seq) return;
      this.loadError.set(apiErrorMessage(err));
    } finally {
      if (mySeq === this.seq) this.loading.set(false);
    }
  }

  // ---- Hiển thị ----

  canEdit(role: Role): boolean {
    return !role.isSystem && this.canUpdate();
  }

  canRemove(role: Role): boolean {
    return !role.isSystem && this.canDelete();
  }

  /** Nút quyền ghi "Sửa quyền" khi người dùng đổi được quyền của role này, còn lại "Xem quyền". */
  permissionsLabelKey(role: Role) {
    return !role.isSystem && this.canEditPermissions() ? 'roles.action.editPermissionsOf' : 'roles.action.viewPermissionsOf';
  }

  private modalOpen(): boolean {
    return this.formOpen() || this.permissionsTarget() !== null || this.deleteTarget() !== null;
  }

  // ---- Tạo, sửa tên ----

  openForm(role: Role | null) {
    if (this.modalOpen()) return;
    this.notice.set(null);
    this.editing.set(role);
    this.formOpen.set(true);
  }

  onSaved(detail: RoleDetail) {
    const isNew = this.editing() === null;
    this.formOpen.set(false);
    this.notice.set({
      variant: 'success',
      title: { key: isNew ? 'roles.notice.created' : 'common.changesSaved' },
      message: { text: detail.name },
    });
    this.upsert(toRole(detail));
    // Danh sách sắp theo tên do server làm, nên tải lại
    this.load();
  }

  // ---- Quyền ----

  openPermissions(role: Role) {
    if (this.modalOpen()) return;
    this.notice.set(null);
    this.permissionsTarget.set(role);
  }

  onPermissionsSaved(detail: RoleDetail) {
    this.permissionsTarget.set(null);
    this.upsert(toRole(detail));
    this.notice.set({ variant: 'success', title: { key: 'roles.notice.permissionsSaved' }, message: { text: detail.name } });
  }

  onPermissionsLoaded(detail: RoleDetail) {
    this.upsert(toRole(detail));
  }

  onMissing(role: Role) {
    this.formOpen.set(false);
    this.permissionsTarget.set(null);
    this.deleteTarget.set(null);
    this.focusListTitle();
    this.notice.set({
      variant: 'warning',
      title: { key: 'roles.notice.notFound' },
      message: { key: 'roles.notice.missing', params: { name: role.name } },
    });
    this.load();
  }

  private upsert(role: Role) {
    this.roles.update((list) =>
      list.some((r) => r.id === role.id) ? list.map((r) => (r.id === role.id ? role : r)) : [...list, role]
    );
  }

  // ---- Xóa ----

  askDelete(role: Role) {
    if (this.modalOpen()) return;
    this.notice.set(null);
    this.deleteError.set(null);
    this.deleteTarget.set(role);
    // Chờ Angular vẽ xong hộp thoại rồi mới đưa focus vào
    afterNextRender(() => document.getElementById('role-delete-dialog')?.focus(), { injector: this.injector });
  }

  cancelDelete() {
    if (!this.deleting()) this.deleteTarget.set(null);
  }

  async confirmDelete() {
    const target = this.deleteTarget();
    if (!target || this.deleting()) return;

    this.deleting.set(true);
    this.deleteError.set(null);
    try {
      await this.roleService.delete(target.id);
      this.deleteTarget.set(null);
      this.roles.update((list) => list.filter((r) => r.id !== target.id));
      this.notice.set({ variant: 'success', title: { key: 'roles.notice.deleted' }, message: { text: target.name } });
      this.focusListTitle();
      this.load();
    } catch (err) {
      if (isNotFound(err)) this.onMissing(target);
      // Role còn người dùng (409 roles.in_use), role hệ thống...: câu của server đã đúng ngôn ngữ đang hiện
      else this.deleteError.set(apiErrorMessage(err));
    } finally {
      this.deleting.set(false);
    }
  }

  /** Nút đã mất cùng dòng của nó: đưa focus về tiêu đề danh sách thay vì để rơi về đầu trang. */
  private focusListTitle() {
    focusAfterRender(this.injector, () => document.getElementById('roles-list-title'));
  }
}
