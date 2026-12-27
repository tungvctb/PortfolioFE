import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { UiText, UiTextPipe } from '../../../i18n/ui-text';
import { AlertComponent } from '../../../shared/components/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/components/ui/button/button.component';
import { ModalComponent } from '../../../shared/components/ui/modal/modal.component';
import { RoleOption, UserDetail, UserListItem, UserService } from '../../../shared/services/user.service';
import { apiErrorMessage, isNotFound } from '../../../shared/utils/api-error';

const ADMIN_CODE = 'admin';

/** Role vừa bị người khác đổi. API cũ chưa trả code nên phải nhận ra qua câu báo lỗi. */
function isRolesChanged(err: unknown): boolean {
  if (!(err instanceof HttpErrorResponse)) return false;
  const { code, detail } = err.error ?? {};
  if (code === 'users.roles_changed') return true; // i18n-ignore: mã lỗi của API, không phải khóa dịch
  return typeof detail === 'string' && detail.includes('vừa được người khác đổi'); // i18n-ignore: câu của API cũ
}

@Component({
  selector: 'app-user-roles-form',
  imports: [AlertComponent, ButtonComponent, ModalComponent, TranslatePipe, UiTextPipe],
  templateUrl: './user-roles-form.component.html',
})
export class UserRolesFormComponent implements OnInit {
  private readonly userService = inject(UserService);

  readonly user = input.required<UserListItem>();
  readonly saved = output<UserDetail>();
  /** User không còn tồn tại (404). */
  readonly notFound = output<UserListItem>();
  readonly closed = output<void>();

  readonly loading = signal(true);
  readonly loadError = signal<UiText | null>(null);
  readonly saving = signal(false);
  readonly error = signal<UiText | null>(null);

  readonly roles = signal<RoleOption[]>([]);
  /** Role của user lúc mở hộp thoại (gửi làm expectedRoleIds). */
  readonly original = signal<string[]>([]);
  readonly selected = signal<string[]>([]);

  readonly grantsAdmin = computed(() => {
    const admin = this.roles().find((r) => r.code === ADMIN_CODE);
    return !!admin && this.selected().includes(admin.id) && !this.original().includes(admin.id);
  });

  readonly dirty = computed(() => {
    const a = [...this.original()].sort().join();
    const b = [...this.selected()].sort().join();
    return a !== b;
  });

  ngOnInit() {
    this.load();
  }

  async load(keepError = false) {
    this.loading.set(true);
    this.loadError.set(null);
    if (!keepError) this.error.set(null);
    try {
      const [detail, roles] = await Promise.all([
        this.userService.get(this.user().id),
        this.userService.roles(),
      ]);
      this.roles.set(roles);
      this.original.set(detail.roles.map((r) => r.id));
      this.selected.set(detail.roles.map((r) => r.id));
    } catch (err) {
      if (isNotFound(err)) {
        this.notFound.emit(this.user());
      } else {
        this.loadError.set(apiErrorMessage(err));
      }
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Ô role bị khóa: Admin của tài khoản hệ thống, hoặc role ngừng hoạt động mà user chưa có (server không cho cấp,
   * gỡ thì được). Role có quyền mà người gọi không có thì không khóa ở đây: server trả 403 và câu lỗi hiện ở trên.
   */
  locked(role: RoleOption): boolean {
    if (this.user().isProtected && role.code === ADMIN_CODE) return true;
    return role.status !== 'ACTIVE' && !this.original().includes(role.id);
  }

  toggle(role: RoleOption, checked: boolean) {
    if (this.locked(role) || this.saving()) return;
    this.selected.update((ids) => {
      const without = ids.filter((id) => id !== role.id);
      return checked ? [...without, role.id] : without;
    });
  }

  async save() {
    if (this.saving() || this.loading() || this.loadError()) return;

    this.saving.set(true);
    this.error.set(null);
    try {
      const detail = await this.userService.setRoles(this.user().id, this.selected(), this.original());
      this.saved.emit(detail);
    } catch (err) {
      if (isNotFound(err)) {
        this.notFound.emit(this.user());
      } else {
        this.error.set(apiErrorMessage(err));
        // Chỉ khi role vừa bị người khác đổi mới tải lại bản mới. Lỗi khác (tự thao tác, tài khoản bảo vệ, hết Admin) giữ nguyên lựa chọn
        if (isRolesChanged(err)) await this.load(true);
      }
    } finally {
      this.saving.set(false);
    }
  }

  cancel() {
    if (!this.saving()) this.closed.emit();
  }
}
