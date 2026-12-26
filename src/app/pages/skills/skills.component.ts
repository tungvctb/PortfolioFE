import { Component, Injector, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { TranslatePipe, TranslateSlotDirective, TranslateSlotsComponent } from '@ngx-translate/core';
import { UiText, UiTextPipe } from '../../i18n/ui-text';
import { PageBreadcrumbComponent } from '../../shared/components/common/page-breadcrumb/page-breadcrumb.component';
import { AlertComponent } from '../../shared/components/ui/alert/alert.component';
import { ButtonComponent } from '../../shared/components/ui/button/button.component';
import { ModalComponent } from '../../shared/components/ui/modal/modal.component';
import { AuthService } from '../../shared/services/auth.service';
import { Skill, SkillService, skillLevelLabel } from '../../shared/services/skill.service';
import { apiErrorMessage, isNotFound } from '../../shared/utils/api-error';
import { focusAfterRender } from '../../shared/utils/focus';
import { SkillFormComponent } from './skill-form/skill-form.component';

interface Notice {
  variant: 'success' | 'warning';
  title: UiText;
  message: UiText;
}

const MAX_SORT_ORDER = 9999;

@Component({
  selector: 'app-skills',
  imports: [
    AlertComponent,
    ButtonComponent,
    ModalComponent,
    PageBreadcrumbComponent,
    SkillFormComponent,
    TranslatePipe,
    TranslateSlotDirective,
    TranslateSlotsComponent,
    UiTextPipe,
  ],
  templateUrl: './skills.component.html',
})
export class SkillsComponent {
  private readonly skillService = inject(SkillService);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);

  private readonly permissions = computed(() => this.auth.user()?.permissions ?? []);
  readonly canRead = computed(() => this.permissions().includes('skills.read'));
  readonly canCreate = computed(() => this.permissions().includes('skills.create'));
  readonly canUpdate = computed(() => this.permissions().includes('skills.update'));
  readonly canDelete = computed(() => this.permissions().includes('skills.delete'));

  readonly skills = signal<Skill[]>([]);
  /** Đã tải xong ít nhất một lần: tải lại thì giữ danh sách cũ trên màn hình. */
  readonly loaded = signal(false);
  readonly loading = signal(false);
  readonly loadError = signal<UiText | null>(null);
  readonly notice = signal<Notice | null>(null);

  readonly formOpen = signal(false);
  /** Kỹ năng đang sửa, null = thêm mới. */
  readonly editing = signal<Skill | null>(null);

  readonly deleteTarget = signal<Skill | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal<UiText | null>(null);

  /** Thứ tự điền sẵn khi thêm mới: số lớn nhất + 10. */
  readonly nextSortOrder = computed(() => {
    const max = this.skills().reduce((m, s) => Math.max(m, s.sortOrder), 0);
    return Math.min(MAX_SORT_ORDER, max + 10);
  });

  /** Các nhóm đang có, để gợi ý khi nhập. */
  readonly categories = computed(() => [
    ...new Set(this.skills().map((s) => s.category.trim()).filter((c) => c.length > 0)),
  ]);

  readonly levelLabel = skillLevelLabel;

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
      const list = await this.skillService.getAll();
      if (mySeq !== this.seq) return;
      this.skills.set(list);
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

  openForm(skill: Skill | null) {
    if (this.modalOpen()) return;

    this.notice.set(null);
    this.editing.set(skill);
    this.formOpen.set(true);
  }

  onSaved(saved: Skill) {
    const isNew = this.editing() === null;
    this.formOpen.set(false);
    this.notice.set({
      variant: 'success',
      title: { key: isNew ? 'skills.notice.added' : 'common.changesSaved' },
      message: { text: saved.name },
    });
    // Vị trí phụ thuộc thứ tự do server sắp, nên tải lại thay vì tự chèn
    this.load();
  }

  onEditNotFound(skill: Skill) {
    this.formOpen.set(false);
    this.focusListTitle();
    this.reloadMissing(skill);
  }

  askDelete(skill: Skill) {
    if (this.modalOpen()) return;

    this.notice.set(null);
    this.deleteError.set(null);
    this.deleteTarget.set(skill);
    // Chờ Angular vẽ xong hộp thoại rồi mới đưa focus vào
    afterNextRender(() => document.getElementById('skill-delete-dialog')?.focus(), { injector: this.injector });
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
      await this.skillService.delete(target.id);
      this.deleteTarget.set(null);
      this.skills.update((list) => list.filter((s) => s.id !== target.id));
      this.notice.set({
        variant: 'success',
        title: { key: 'skills.notice.deleted' },
        message: { text: target.name },
      });
      this.focusListTitle();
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
    focusAfterRender(this.injector, () => document.getElementById('skills-list-title'));
  }

  /** Người khác đã xóa kỹ năng này: báo và tải lại danh sách. */
  private reloadMissing(skill: Skill) {
    this.notice.set({
      variant: 'warning',
      title: { key: 'skills.notice.notFound' },
      message: { key: 'skills.notice.missing', params: { name: skill.name } },
    });
    this.load();
  }
}
