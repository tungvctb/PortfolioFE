import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { UiText, UiTextPipe } from '../../i18n/ui-text';
import { ADMIN_FEATURES, AdminFeature, canSeeFeature } from '../../shared/admin-features';
import { AlertComponent } from '../../shared/components/ui/alert/alert.component';
import { BadgeComponent } from '../../shared/components/ui/badge/badge.component';
import { ButtonComponent } from '../../shared/components/ui/button/button.component';
import { AuthService } from '../../shared/services/auth.service';
import { ExperienceService } from '../../shared/services/experience.service';
import { ProjectService } from '../../shared/services/project.service';
import { RoleService } from '../../shared/services/role.service';
import { SkillService } from '../../shared/services/skill.service';
import { apiErrorMessage } from '../../shared/utils/api-error';

type CountState =
  | { status: 'loading' }
  | { status: 'ready'; value: number }
  | { status: 'error'; message: UiText };

@Component({
  selector: 'app-overview',
  imports: [RouterLink, AlertComponent, BadgeComponent, ButtonComponent, TranslatePipe, UiTextPipe],
  templateUrl: './overview.component.html',
})
export class OverviewComponent {
  private readonly auth = inject(AuthService);
  private readonly projectService = inject(ProjectService);
  private readonly skillService = inject(SkillService);
  private readonly experienceService = inject(ExperienceService);
  private readonly roleService = inject(RoleService);

  /** Mục đã làm, bỏ mục người dùng thiếu quyền xem (menuPermission). */
  readonly available = computed(() => ADMIN_FEATURES.filter((f) => f.path && canSeeFeature(f, this.permissions())));
  readonly missing = ADMIN_FEATURES.filter((f) => !f.path);

  /** Hàm đếm theo key của tính năng. Tính năng không có hàm đếm thì không hiện số. */
  private readonly counters: Record<string, () => Promise<number>> = {
    // Có quyền đọc thì đếm cả nháp (route admin), không thì chỉ đếm project đang hiện
    projects: async () =>
      (this.permissions().includes('projects.read')
        ? await this.projectService.getAll()
        : await this.projectService.getPublished()
      ).length,
    // Đếm qua route admin nên tính cả mục ẩn
    skills: async () => (await this.skillService.getAll()).length,
    experience: async () => (await this.experienceService.getAll()).length,
    roles: async () => (await this.roleService.list()).length,
  };

  readonly counts = signal<Record<string, CountState>>({});

  readonly user = this.auth.user;
  readonly roles = computed(() => this.user()?.roles ?? []);
  readonly permissions = computed(() => this.user()?.permissions ?? []);

  constructor() {
    // Thiếu quyền đọc thì không đếm: gọi sẽ nhận 403 và hiện lỗi đỏ mà bấm Thử lại cũng không hết.
    // Chạy lại khi quyền thay đổi (refresh token ở tab khác): mục mới có quyền mà chưa có số thì đếm
    effect(() => {
      const counts = this.counts();
      const todo = this.available().filter((f) => this.canRead(f) && !counts[f.key]);
      untracked(() => todo.forEach((f) => this.loadCount(f.key)));
    });
  }

  canRead(feature: AdminFeature): boolean {
    return !feature.readPermission || this.permissions().includes(feature.readPermission);
  }

  async loadCount(key: string) {
    const counter = this.counters[key];
    if (!counter || this.counts()[key]?.status === 'loading') return;

    this.setCount(key, { status: 'loading' });
    try {
      this.setCount(key, { status: 'ready', value: await counter() });
    } catch (err) {
      this.setCount(key, { status: 'error', message: apiErrorMessage(err) });
    }
  }

  private setCount(key: string, state: CountState) {
    this.counts.update((all) => ({ ...all, [key]: state }));
  }
}
