import { Component, Injector, OnInit, afterNextRender, computed, inject, signal } from '@angular/core';
import { TranslatePipe, TranslateSlotDirective, TranslateSlotsComponent } from '@ngx-translate/core';
import { UiText, UiTextPipe } from '../../i18n/ui-text';
import { PageBreadcrumbComponent } from '../../shared/components/common/page-breadcrumb/page-breadcrumb.component';
import { AlertComponent } from '../../shared/components/ui/alert/alert.component';
import { ButtonComponent } from '../../shared/components/ui/button/button.component';
import { ModalComponent } from '../../shared/components/ui/modal/modal.component';
import { LocalDatePipe } from '../../shared/pipe/local-date.pipe';
import { AuthService } from '../../shared/services/auth.service';
import { Project, ProjectService } from '../../shared/services/project.service';
import { apiErrorMessage, isNotFound } from '../../shared/utils/api-error';
import { isHttpUrl } from '../../shared/utils/url';
import { ProjectFormComponent } from './project-form/project-form.component';

interface Notice {
  variant: 'success' | 'warning';
  title: UiText;
  message: UiText;
}

@Component({
  selector: 'app-projects',
  imports: [
    AlertComponent,
    ButtonComponent,
    LocalDatePipe,
    ModalComponent,
    PageBreadcrumbComponent,
    ProjectFormComponent,
    TranslatePipe,
    TranslateSlotDirective,
    TranslateSlotsComponent,
    UiTextPipe,
  ],
  templateUrl: './projects.component.html',
})
export class ProjectsComponent implements OnInit {
  private readonly projectService = inject(ProjectService);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);

  private readonly permissions = computed(() => this.auth.user()?.permissions ?? []);
  readonly canCreate = computed(() => this.permissions().includes('projects.create'));
  readonly canUpdate = computed(() => this.permissions().includes('projects.update'));
  readonly canDelete = computed(() => this.permissions().includes('projects.delete'));

  readonly projects = signal<Project[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal<UiText | null>(null);
  readonly notice = signal<Notice | null>(null);

  readonly formOpen = signal(false);
  /** Project đang sửa, null = thêm mới. */
  readonly editing = signal<Project | null>(null);

  readonly deleteTarget = signal<Project | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal<UiText | null>(null);

  readonly isHttpUrl = isHttpUrl;

  ngOnInit() {
    this.load();
  }

  async load() {
    if (this.loading()) return;

    this.loading.set(true);
    this.loadError.set(null);
    try {
      this.projects.set(await this.projectService.getAll());
    } catch (err) {
      this.loadError.set(apiErrorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }

  private modalOpen(): boolean {
    return this.formOpen() || this.deleteTarget() !== null;
  }

  openForm(project: Project | null) {
    if (this.modalOpen()) return;

    this.notice.set(null);
    this.editing.set(project);
    this.formOpen.set(true);
  }

  onSaved(saved: Project) {
    const isNew = !this.projects().some((p) => p.id === saved.id);
    this.formOpen.set(false);
    this.projects.update((list) =>
      (isNew ? [saved, ...list] : list.map((p) => (p.id === saved.id ? saved : p))).sort(
        // Cùng thứ tự với server: sortOrder tăng dần, rồi createdAt giảm dần
        (a, b) => a.sortOrder - b.sortOrder || b.createdAt.localeCompare(a.createdAt)
      )
    );
    this.notice.set({
      variant: 'success',
      title: { key: isNew ? 'projects.notice.added' : 'common.changesSaved' },
      message: { text: saved.title },
    });
  }

  onEditNotFound(project: Project) {
    this.formOpen.set(false);
    this.reloadMissing(project);
  }

  askDelete(project: Project) {
    if (this.modalOpen()) return;

    this.notice.set(null);
    this.deleteError.set(null);
    this.deleteTarget.set(project);
    // Chờ Angular vẽ xong hộp thoại. Không dùng setTimeout: nó chạy trước lượt vẽ (eventCoalescing)
    afterNextRender(() => document.getElementById('delete-dialog')?.focus(), { injector: this.injector });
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
      await this.projectService.delete(target.id);
      this.deleteTarget.set(null);
      this.projects.update((list) => list.filter((p) => p.id !== target.id));
      this.notice.set({
        variant: 'success',
        title: { key: 'projects.notice.deleted' },
        message: { text: target.title },
      });
    } catch (err) {
      if (isNotFound(err)) {
        this.deleteTarget.set(null);
        this.reloadMissing(target);
      } else {
        this.deleteError.set(apiErrorMessage(err));
      }
    } finally {
      this.deleting.set(false);
    }
  }

  /** Người khác đã xóa project này: báo và tải lại danh sách. */
  private reloadMissing(project: Project) {
    this.notice.set({
      variant: 'warning',
      title: { key: 'projects.notice.notFound' },
      message: { key: 'projects.notice.missing', params: { name: project.title } },
    });
    this.load();
  }
}
