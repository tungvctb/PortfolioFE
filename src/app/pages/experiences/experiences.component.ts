import { Component, Injector, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { TranslatePipe, TranslateSlotDirective, TranslateSlotsComponent } from '@ngx-translate/core';
import { UiText, UiTextPipe } from '../../i18n/ui-text';
import { PageBreadcrumbComponent } from '../../shared/components/common/page-breadcrumb/page-breadcrumb.component';
import { AlertComponent } from '../../shared/components/ui/alert/alert.component';
import { ButtonComponent } from '../../shared/components/ui/button/button.component';
import { ModalComponent } from '../../shared/components/ui/modal/modal.component';
import { AuthService } from '../../shared/services/auth.service';
import {
  Experience,
  ExperienceService,
  experiencePeriod,
  experienceTypeLabel,
} from '../../shared/services/experience.service';
import { apiErrorMessage, isNotFound } from '../../shared/utils/api-error';
import { focusAfterRender } from '../../shared/utils/focus';
import { ExperienceFormComponent } from './experience-form/experience-form.component';

interface Notice {
  variant: 'success' | 'warning';
  title: UiText;
  message: UiText;
}

@Component({
  selector: 'app-experiences',
  imports: [
    AlertComponent,
    ButtonComponent,
    ModalComponent,
    PageBreadcrumbComponent,
    ExperienceFormComponent,
    TranslatePipe,
    TranslateSlotDirective,
    TranslateSlotsComponent,
    UiTextPipe,
  ],
  templateUrl: './experiences.component.html',
})
export class ExperiencesComponent {
  private readonly experienceService = inject(ExperienceService);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);

  private readonly permissions = computed(() => this.auth.user()?.permissions ?? []);
  readonly canRead = computed(() => this.permissions().includes('experiences.read'));
  readonly canCreate = computed(() => this.permissions().includes('experiences.create'));
  readonly canUpdate = computed(() => this.permissions().includes('experiences.update'));
  readonly canDelete = computed(() => this.permissions().includes('experiences.delete'));

  readonly experiences = signal<Experience[]>([]);
  /** Đã tải xong ít nhất một lần: tải lại thì giữ danh sách cũ trên màn hình. */
  readonly loaded = signal(false);
  readonly loading = signal(false);
  readonly loadError = signal<UiText | null>(null);
  readonly notice = signal<Notice | null>(null);

  readonly formOpen = signal(false);
  /** Kinh nghiệm đang sửa, null = thêm mới. */
  readonly editing = signal<Experience | null>(null);

  readonly deleteTarget = signal<Experience | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal<UiText | null>(null);

  readonly typeLabel = experienceTypeLabel;
  readonly period = experiencePeriod;

  /** Số thứ tự lượt tải, để bỏ kết quả của lượt cũ. */
  private seq = 0;

  constructor() {
    // Thiếu quyền đọc (kể cả token cấp trước khi có quyền mới) thì không gọi API, trang tự báo.
    // Quyền có lại về sau (refresh token ở tab khác) mà chưa tải lần nào thì tải
    effect(() => {
      if (this.canRead() && !this.loaded() && !this.loading() && !this.loadError()) untracked(() => this.load());
    });
  }

  async load() {
    const mySeq = ++this.seq;
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const list = await this.experienceService.getAll();
      if (mySeq !== this.seq) return;
      this.experiences.set(list);
      this.loaded.set(true);
    } catch (err) {
      if (mySeq !== this.seq) return;
      this.loadError.set(apiErrorMessage(err));
    } finally {
      if (mySeq === this.seq) this.loading.set(false);
    }
  }

  private modalOpen(): boolean {
    return this.formOpen() || this.deleteTarget() !== null;
  }

  openForm(experience: Experience | null) {
    if (this.modalOpen()) return;

    this.notice.set(null);
    this.editing.set(experience);
    this.formOpen.set(true);
  }

  onSaved(saved: Experience) {
    const isNew = this.editing() === null;
    this.formOpen.set(false);
    this.notice.set({
      variant: 'success',
      title: { key: isNew ? 'experiences.notice.added' : 'common.changesSaved' },
      message: { text: `${saved.title} – ${saved.organization}` },
    });
    // Vị trí phụ thuộc ngày do server sắp, nên tải lại thay vì tự chèn
    this.load();
  }

  onEditNotFound(experience: Experience) {
    this.formOpen.set(false);
    this.focusListTitle();
    this.reloadMissing(experience);
  }

  askDelete(experience: Experience) {
    if (this.modalOpen()) return;

    this.notice.set(null);
    this.deleteError.set(null);
    this.deleteTarget.set(experience);
    // Chờ Angular vẽ xong hộp thoại rồi mới đưa focus vào
    afterNextRender(() => document.getElementById('experience-delete-dialog')?.focus(), {
      injector: this.injector,
    });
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
      await this.experienceService.delete(target.id);
      this.deleteTarget.set(null);
      this.experiences.update((list) => list.filter((e) => e.id !== target.id));
      this.focusListTitle();
      this.notice.set({
        variant: 'success',
        title: { key: 'experiences.notice.deleted' },
        message: { text: `${target.title} – ${target.organization}` },
      });
      this.load();
    } catch (err) {
      if (isNotFound(err)) {
        this.deleteTarget.set(null);
        this.focusListTitle();
        this.reloadMissing(target);
      } else {
        this.deleteError.set(apiErrorMessage(err));
      }
    } finally {
      this.deleting.set(false);
    }
  }

  /** Nút Xóa đã mất cùng dòng của nó: đưa focus về tiêu đề danh sách thay vì để rơi về đầu trang. */
  private focusListTitle() {
    focusAfterRender(this.injector, () => document.getElementById('experiences-list-title'));
  }

  /** Người khác đã xóa mục này: báo và tải lại danh sách. */
  private reloadMissing(experience: Experience) {
    this.notice.set({
      variant: 'warning',
      title: { key: 'experiences.notice.notFound' },
      message: {
        key: 'experiences.notice.missing',
        params: { name: `${experience.title} – ${experience.organization}` },
      },
    });
    this.load();
  }
}
