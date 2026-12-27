import { DatePipe } from '@angular/common';
import { Component, DestroyRef, Injector, OnInit, afterNextRender, computed, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { UiText, UiTextPipe } from '../../i18n/ui-text';
import { PageBreadcrumbComponent } from '../../shared/components/common/page-breadcrumb/page-breadcrumb.component';
import { AlertComponent } from '../../shared/components/ui/alert/alert.component';
import { ButtonComponent } from '../../shared/components/ui/button/button.component';
import { ModalComponent } from '../../shared/components/ui/modal/modal.component';
import { LocalDatePipe } from '../../shared/pipe/local-date.pipe';
import { AuthService } from '../../shared/services/auth.service';
import { RoleOption, UserDetail, UserListItem, UserService } from '../../shared/services/user.service';
import { apiErrorMessage, isNotFound } from '../../shared/utils/api-error';
import { UserRolesFormComponent } from './user-roles-form/user-roles-form.component';

interface Notice {
  variant: 'success' | 'warning';
  title: UiText;
  message: UiText;
}

const PAGE_SIZE = 20;
const SEARCH_DELAY_MS = 300;

@Component({
  selector: 'app-users',
  imports: [
    DatePipe,
    AlertComponent,
    ButtonComponent,
    LocalDatePipe,
    ModalComponent,
    PageBreadcrumbComponent,
    UserRolesFormComponent,
    TranslatePipe,
    UiTextPipe,
  ],
  templateUrl: './users.component.html',
})
export class UsersComponent implements OnInit {
  private readonly userService = inject(UserService);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);

  private readonly permissions = computed(() => this.auth.user()?.permissions ?? []);
  readonly canRead = computed(() => this.permissions().includes('users.read'));
  readonly canUpdate = computed(() => this.permissions().includes('users.update'));
  readonly canDelete = computed(() => this.permissions().includes('users.delete'));
  /** Danh sách role (bộ lọc, hộp thoại gán role) cần roles.read. */
  readonly canReadRoles = computed(() => this.permissions().includes('roles.read'));
  /** Gán role: API đòi roles.assign-user, hộp thoại cần thêm roles.read để có danh sách role. */
  readonly canAssignRoles = computed(() => this.canReadRoles() && this.permissions().includes('roles.assign-user'));
  private readonly myId = computed(() => this.auth.user()?.id ?? '');

  readonly users = signal<UserListItem[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly loading = signal(false);
  readonly loadError = signal<UiText | null>(null);
  readonly notice = signal<Notice | null>(null);

  readonly searchText = signal('');
  readonly status = signal<'' | 'ACTIVE' | 'INACTIVE'>('');
  readonly role = signal('');
  readonly roleOptions = signal<RoleOption[]>([]);

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));
  readonly hasFilter = computed(() => !!this.searchText().trim() || !!this.status() || !!this.role());

  /** Hộp thoại gán role. */
  readonly rolesTarget = signal<UserListItem | null>(null);

  /** Chỗ của tên user trong câu đã dịch: template tách câu ở đây để in đậm tên. */
  readonly nameSlot = '\u0000';

  /** Hộp thoại xác nhận khóa hoặc xóa. */
  readonly confirm = signal<{ kind: 'lock' | 'delete'; user: UserListItem } | null>(null);
  readonly confirming = signal(false);
  readonly confirmError = signal<UiText | null>(null);

  /** Id user đang được mở khóa (chặn bấm hai lần). */
  readonly unlocking = signal<string | null>(null);

  /** Số thứ tự lượt tải, để bỏ kết quả của lượt cũ. */
  private seq = 0;
  private searchTimer?: ReturnType<typeof setTimeout>;
  /** Giá trị search đã áp dụng vào danh sách. */
  private appliedSearch = '';

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.searchTimer));
  }

  ngOnInit() {
    if (!this.canRead()) return;
    this.load();
    this.loadRoleOptions();
  }

  private async loadRoleOptions() {
    // Thiếu roles.read thì bỏ lọc theo từng role, không gọi API để khỏi hiện lỗi
    if (!this.canReadRoles()) return;
    try {
      this.roleOptions.set(await this.userService.roles());
    } catch {
      // Không có danh sách role thì bộ lọc chỉ còn "Tất cả" và "Chưa có role"
    }
  }

  async load() {
    const mySeq = ++this.seq;
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const result = await this.userService.list({
        page: this.page(),
        pageSize: PAGE_SIZE,
        search: this.appliedSearch,
        status: this.status(),
        role: this.role(),
      });
      if (mySeq !== this.seq) return;

      // Trang vượt cuối (vừa xóa hết dòng ở trang cuối): lùi về trang cuối rồi tải lại
      if (!result.items.length && result.total > 0 && this.page() > 1) {
        this.page.set(Math.max(1, Math.ceil(result.total / PAGE_SIZE)));
        await this.load();
        return;
      }
      this.users.set(result.items);
      this.total.set(result.total);
      this.loading.set(false);
    } catch (err) {
      if (mySeq !== this.seq) return;
      this.loadError.set(apiErrorMessage(err));
      this.loading.set(false);
    }
  }

  onSearchInput(value: string) {
    this.searchText.set(value);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.applyFilters(), SEARCH_DELAY_MS);
  }

  onStatusChange(value: string) {
    this.status.set(value === 'ACTIVE' || value === 'INACTIVE' ? value : '');
    this.applyFilters();
  }

  onRoleChange(value: string) {
    this.role.set(value);
    this.applyFilters();
  }

  clearFilters() {
    clearTimeout(this.searchTimer);
    this.searchText.set('');
    this.status.set('');
    this.role.set('');
    this.applyFilters();
  }

  private applyFilters() {
    clearTimeout(this.searchTimer);
    this.appliedSearch = this.searchText().trim().slice(0, 100);
    this.page.set(1);
    this.load();
  }

  goToPage(page: number) {
    if (page < 1 || page > this.totalPages() || page === this.page()) return;
    this.page.set(page);
    this.load();
  }

  // ---- Hiển thị ----

  isMe(user: UserListItem): boolean {
    return user.id === this.myId();
  }

  isTempLocked(user: UserListItem): boolean {
    return !!user.lockoutEndAt;
  }

  /** Còn việc nào để bấm trên dòng này. */
  showActions(user: UserListItem): boolean {
    return !this.isMe(user) && (this.canUpdate() || this.canAssignRoles() || (this.canDelete() && !user.isProtected));
  }

  private modalOpen(): boolean {
    return this.rolesTarget() !== null || this.confirm() !== null;
  }

  // ---- Gán role ----

  openRoles(user: UserListItem) {
    if (this.modalOpen() || !this.canAssignRoles()) return;
    this.notice.set(null);
    this.rolesTarget.set(user);
  }

  onRolesSaved(detail: UserDetail) {
    this.rolesTarget.set(null);
    this.replace(detail);
    this.notice.set({ variant: 'success', title: { key: 'users.notice.rolesSaved' }, message: { text: detail.username } });
  }

  onUserMissing(user: UserListItem) {
    this.rolesTarget.set(null);
    this.confirm.set(null);
    this.notice.set({
      variant: 'warning',
      title: { key: 'users.notice.missing' },
      message: { key: 'users.notice.missingMessage', params: { username: user.username } },
    });
    this.load();
  }

  private replace(detail: UserDetail) {
    this.users.update((list) => list.map((u) => (u.id === detail.id ? { ...u, ...detail } : u)));
  }

  // ---- Khóa, mở khóa, xóa ----

  askLock(user: UserListItem) {
    this.ask('lock', user);
  }

  askDelete(user: UserListItem) {
    this.ask('delete', user);
  }

  private ask(kind: 'lock' | 'delete', user: UserListItem) {
    if (this.modalOpen()) return;
    this.notice.set(null);
    this.confirmError.set(null);
    this.confirm.set({ kind, user });
    // Chờ Angular vẽ xong hộp thoại rồi mới đưa focus vào
    afterNextRender(() => document.getElementById('confirm-dialog')?.focus(), { injector: this.injector });
  }

  cancelConfirm() {
    if (!this.confirming()) this.confirm.set(null);
  }

  async runConfirm() {
    const current = this.confirm();
    if (!current || this.confirming()) return;

    this.confirming.set(true);
    this.confirmError.set(null);
    try {
      if (current.kind === 'lock') {
        const detail = await this.userService.lock(current.user.id);
        this.confirm.set(null);
        this.replace(detail);
        this.notice.set({ variant: 'success', title: { key: 'users.notice.locked' }, message: { text: current.user.username } });
      } else {
        await this.userService.delete(current.user.id);
        this.confirm.set(null);
        this.notice.set({ variant: 'success', title: { key: 'users.notice.deleted' }, message: { text: current.user.username } });
        await this.load();
      }
    } catch (err) {
      if (isNotFound(err)) {
        this.onUserMissing(current.user);
      } else {
        this.confirmError.set(apiErrorMessage(err));
      }
    } finally {
      this.confirming.set(false);
    }
  }

  async unlock(user: UserListItem) {
    if (this.unlocking() || this.modalOpen()) return;

    this.notice.set(null);
    this.unlocking.set(user.id);
    try {
      const detail = await this.userService.unlock(user.id);
      this.replace(detail);
      this.notice.set({ variant: 'success', title: { key: 'users.notice.unlocked' }, message: { text: user.username } });
    } catch (err) {
      if (isNotFound(err)) {
        this.onUserMissing(user);
      } else {
        this.notice.set({ variant: 'warning', title: { key: 'users.notice.unlockFailed' }, message: apiErrorMessage(err) });
      }
    } finally {
      this.unlocking.set(null);
    }
  }
}
