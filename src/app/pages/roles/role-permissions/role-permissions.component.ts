import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { UiText, UiTextPipe } from '../../../i18n/ui-text';
import { AlertComponent } from '../../../shared/components/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/components/ui/button/button.component';
import { ModalComponent } from '../../../shared/components/ui/modal/modal.component';
import { AuthService } from '../../../shared/services/auth.service';
import { ADMIN_ONLY_PERMISSIONS, Permission, Role, RoleDetail, RoleService } from '../../../shared/services/role.service';
import { apiErrorCode, apiErrorMessage, isNotFound } from '../../../shared/utils/api-error';

interface PermissionGroup {
  module: string;
  items: Permission[];
}

interface FormAlert {
  variant: 'error' | 'warning';
  title: UiText;
  message: UiText;
}

/**
 * Modal xem và đặt quyền của một role: quyền gom theo module, mỗi quyền một ô đánh dấu.
 * Role hệ thống, người thiếu roles.assign-permission hoặc permissions.read: chỉ xem.
 * Trang cha tạo mới component này mỗi lần mở.
 */
@Component({
  selector: 'app-role-permissions',
  imports: [AlertComponent, ButtonComponent, ModalComponent, TranslatePipe, UiTextPipe],
  templateUrl: './role-permissions.component.html',
})
export class RolePermissionsComponent implements OnInit {
  private readonly roleService = inject(RoleService);
  private readonly auth = inject(AuthService);

  readonly role = input.required<Role>();
  readonly saved = output<RoleDetail>();
  /** Role không còn (404). */
  readonly notFound = output<Role>();
  /** Vừa tải bản mới của role: trang cha cập nhật dòng (số quyền, tên) cho khớp. */
  readonly loaded = output<RoleDetail>();
  readonly closed = output<void>();

  private readonly myPermissions = computed(() => this.auth.user()?.permissions ?? []);
  /** Có danh mục quyền để chọn. Không có thì chỉ thấy quyền role đang có. */
  readonly canReadCatalog = computed(() => this.myPermissions().includes('permissions.read'));
  private readonly canAssign = computed(() => this.myPermissions().includes('roles.assign-permission'));

  readonly loading = signal(true);
  readonly loadError = signal<UiText | null>(null);
  readonly saving = signal(false);
  readonly alert = signal<FormAlert | null>(null);

  /** Bản mới nhất của role (tên, isSystem có thể đã đổi từ lúc mở danh sách). */
  readonly detail = signal<RoleDetail | null>(null);
  /** Danh mục quyền đang hiện: cả danh mục, hoặc chỉ quyền của role khi thiếu permissions.read. */
  readonly catalog = signal<Permission[]>([]);
  /** Quyền của role lúc tải (gửi làm expectedPermissionIds). */
  readonly original = signal<string[]>([]);
  readonly selected = signal<string[]>([]);

  readonly isSystem = computed(() => this.detail()?.isSystem ?? this.role().isSystem);
  /** Bật tắt được: role tùy chỉnh, có roles.assign-permission và có danh mục quyền. */
  readonly editable = computed(() => !this.isSystem() && this.canAssign() && this.canReadCatalog());

  readonly groups = computed<PermissionGroup[]>(() => {
    const groups: PermissionGroup[] = [];
    for (const permission of this.catalog()) {
      const last = groups.at(-1);
      // Server đã sắp theo module, chỉ cần gom các dòng liền nhau
      if (last && last.module === permission.module) last.items.push(permission);
      else groups.push({ module: permission.module, items: [permission] });
    }
    return groups;
  });

  readonly dirty = computed(() => {
    const a = [...this.original()].sort().join();
    const b = [...this.selected()].sort().join();
    return a !== b;
  });

  /** Số thứ tự lượt tải, để bỏ kết quả của lượt cũ. */
  private seq = 0;

  ngOnInit() {
    this.load();
  }

  /** keepAlert: giữ thông báo đang hiện (tải lại sau lỗi 409). */
  async load(keepAlert = false) {
    const mySeq = ++this.seq;
    this.loading.set(true);
    this.loadError.set(null);
    if (!keepAlert) this.alert.set(null);
    try {
      // Tải song song chi tiết role và danh mục quyền
      const [detail, catalog] = await Promise.all([
        this.roleService.get(this.role().id),
        this.canReadCatalog() ? this.roleService.permissions() : Promise.resolve(null),
      ]);
      if (mySeq !== this.seq) return;
      const ids = detail.permissions.map((p) => p.id);
      this.detail.set(detail);
      this.catalog.set(catalog ?? detail.permissions);
      this.original.set(ids);
      this.selected.set(ids);
      this.loaded.emit(detail);
    } catch (err) {
      if (mySeq !== this.seq) return;
      if (isNotFound(err)) this.notFound.emit(this.role());
      else this.loadError.set(apiErrorMessage(err));
    } finally {
      if (mySeq === this.seq) this.loading.set(false);
    }
  }

  isSelected(permission: Permission): boolean {
    return this.selected().includes(permission.id);
  }

  /**
   * Lý do ô bị khóa khi role sửa được, null = bật tắt được. Chỉ chặn việc thêm: quyền role đã có từ trước thì vẫn
   * bỏ được (server cũng cho bỏ).
   */
  lockReason(permission: Permission): UiText | null {
    if (this.original().includes(permission.id)) return null;
    if (ADMIN_ONLY_PERMISSIONS.includes(permission.code)) return { key: 'roles.permissions.adminOnly' };
    if (!this.myPermissions().includes(permission.code)) return { key: 'roles.permissions.notOwned' };
    return null;
  }

  isLocked(permission: Permission): boolean {
    return !this.editable() || this.lockReason(permission) !== null;
  }

  toggle(permission: Permission, checked: boolean) {
    if (this.isLocked(permission) || this.saving() || this.loading()) return;
    this.selected.update((ids) => {
      const without = ids.filter((id) => id !== permission.id);
      return checked ? [...without, permission.id] : without;
    });
  }

  async save() {
    if (this.saving() || this.loading() || this.loadError() || !this.editable() || !this.dirty()) return;

    this.saving.set(true);
    this.alert.set(null);
    try {
      const detail = await this.roleService.setPermissions(this.role().id, this.selected(), this.original());
      this.saved.emit(detail);
    } catch (err) {
      if (isNotFound(err)) {
        this.notFound.emit(this.role());
      } else if (apiErrorCode(err) === 'roles.permissions_changed') { // i18n-ignore: mã lỗi của API, không phải khóa dịch
        // Người khác vừa đổi: tải bản mới, không ghi đè. Lựa chọn đang dở bị bỏ
        this.alert.set({
          variant: 'warning',
          title: { key: 'roles.permissions.changedTitle' },
          message: { key: 'roles.permissions.changedMessage' },
        });
        await this.load(true);
      } else {
        this.alert.set({ variant: 'error', title: { key: 'common.saveFailed' }, message: apiErrorMessage(err) });
      }
    } finally {
      this.saving.set(false);
    }
  }

  cancel() {
    if (!this.saving()) this.closed.emit();
  }
}
