import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ADMIN_FEATURES } from '../../shared/admin-features';
import { AlertComponent } from '../../shared/components/ui/alert/alert.component';
import { BadgeComponent } from '../../shared/components/ui/badge/badge.component';
import { ButtonComponent } from '../../shared/components/ui/button/button.component';
import { AuthService } from '../../shared/services/auth.service';
import { ProjectService } from '../../shared/services/project.service';
import { apiErrorMessage } from '../../shared/utils/api-error';

type CountState =
  | { status: 'loading' }
  | { status: 'ready'; value: number }
  | { status: 'error'; message: string };

@Component({
  selector: 'app-overview',
  imports: [RouterLink, AlertComponent, BadgeComponent, ButtonComponent],
  templateUrl: './overview.component.html',
})
export class OverviewComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly projectService = inject(ProjectService);

  readonly available = ADMIN_FEATURES.filter((f) => f.path);
  readonly missing = ADMIN_FEATURES.filter((f) => !f.path);

  /** Hàm đếm theo key của tính năng. Tính năng không có hàm đếm thì không hiện số. */
  private readonly counters: Record<string, () => Promise<number>> = {
    // Có quyền đọc thì đếm cả nháp (route admin), không thì chỉ đếm project đang hiện
    projects: async () =>
      (this.permissions().includes('projects.read')
        ? await this.projectService.getAll()
        : await this.projectService.getPublished()
      ).length,
  };

  readonly counts = signal<Record<string, CountState>>({});

  readonly user = this.auth.user;
  readonly roles = computed(() => this.user()?.roles ?? []);
  readonly permissions = computed(() => this.user()?.permissions ?? []);

  ngOnInit() {
    for (const feature of this.available) this.loadCount(feature.key);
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
