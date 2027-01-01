import { Component, EventEmitter, Input, OnInit, Output, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../../i18n/language.service';
import { UiText, UiTextPipe } from '../../../i18n/ui-text';
import { InputFieldComponent } from '../../../shared/components/form/input/input-field.component';
import { TextAreaComponent } from '../../../shared/components/form/input/text-area.component';
import { ImagePickerComponent, ImageSelection } from '../../../shared/components/form/image-picker/image-picker.component';
import { LabelComponent } from '../../../shared/components/form/label/label.component';
import { AlertComponent } from '../../../shared/components/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/components/ui/button/button.component';
import { ModalComponent } from '../../../shared/components/ui/modal/modal.component';
import { Project, ProjectInput, ProjectService } from '../../../shared/services/project.service';
import { apiErrorMessage, apiFieldErrors, isNotFound, joinFieldErrors } from '../../../shared/utils/api-error';
import { isHttpUrl } from '../../../shared/utils/url';

type Field = keyof ProjectInput;
type FieldErrors = Partial<Record<Field, UiText>>;

/** Giá trị các ô nhập: công nghệ và thứ tự giữ dạng chữ cho tới lúc lưu. */
interface FormState {
  title: string;
  description: string;
  githubUrl: string;
  demoUrl: string;
  technologies: string;
  sortOrder: string;
  isPublished: boolean;
}

type TextField = Exclude<keyof FormState, 'isPublished'>;

// Thứ tự = thứ tự Tab, và là ô được đưa con trỏ tới khi có lỗi
const FIELDS: Field[] = [
  'title',
  'description',
  'githubUrl',
  'demoUrl',
  'technologies',
  'sortOrder',
  'isPublished',
];

const MAX_TECHNOLOGIES = 20;
const MAX_SORT_ORDER = 100000;

/** Modal thêm hoặc sửa project. Trang cha tạo mới component này mỗi lần mở. */
@Component({
  selector: 'app-project-form',
  imports: [
    FormsModule,
    AlertComponent,
    ButtonComponent,
    ImagePickerComponent,
    InputFieldComponent,
    LabelComponent,
    ModalComponent,
    TextAreaComponent,
    TranslatePipe,
    UiTextPipe,
  ],
  templateUrl: './project-form.component.html',
})
export class ProjectFormComponent implements OnInit {
  private readonly projectService = inject(ProjectService);
  private readonly language = inject(LanguageService);

  /** null = thêm mới. */
  @Input() project: Project | null = null;

  /** Có quyền projects.update thì mới đổi được ảnh (PUT/DELETE ảnh cần quyền này). */
  @Input() canEditImage = false;

  @Output() saved = new EventEmitter<Project>();
  @Output() notFound = new EventEmitter<Project>();
  @Output() closed = new EventEmitter<void>();

  /** Project chốt lúc mở form. Lưu theo biến này, không đọc lại input. */
  target: Project | null = null;

  readonly form = signal<FormState>({
    title: '',
    description: '',
    githubUrl: '',
    demoUrl: '',
    technologies: '',
    sortOrder: '0',
    isPublished: false, // thêm mới mặc định là nháp
  });
  readonly errors = signal<FieldErrors>({});
  readonly formError = signal<UiText | null>(null);
  readonly saving = signal(false);

  readonly imageSelection = signal<ImageSelection>({ file: null, remove: false });
  /** null = không đang tải ảnh. */
  readonly imageProgress = signal<number | null>(null);
  readonly imageError = signal<UiText | null>(null);
  /** Lần lưu vừa rồi: thông tin đã lưu nhưng ảnh thì chưa. */
  private readonly imageFailure = signal<{ uploading: boolean; reason: UiText } | null>(null);

  /** Câu trong khung lỗi cuối form. Lý do nằm giữa câu nên phải đổi ra chữ lại mỗi khi đổi ngôn ngữ. */
  readonly alertMessage = computed<UiText | null>(() => {
    const failure = this.imageFailure();
    if (!failure) return this.formError();
    this.language.current();
    const params = { reason: this.language.text(failure.reason) };
    return failure.uploading
      ? { key: 'projects.form.imageUploadFailed', params }
      : { key: 'projects.form.imageRemoveFailed', params };
  });

  /** Project đã lưu nhưng ảnh chưa lên: đóng form thì vẫn báo trang cha. */
  private pendingSaved: Project | null = null;

  /** Giá trị các ô lúc mở form hoặc lần lưu gần nhất, để biết form đã bị sửa chưa. */
  private readonly savedForm = signal('');

  /** Có thay đổi chưa lưu (kể cả ảnh vừa chọn hoặc vừa gỡ): đóng modal thì hỏi lại. */
  readonly dirty = computed(() => {
    if (this.saving()) return false;
    const { file, remove } = this.imageSelection();
    return !!file || remove || JSON.stringify(this.form()) !== this.savedForm();
  });

  ngOnInit() {
    this.target = this.project;
    if (this.target) {
      const t = this.target;
      this.form.set({
        title: t.title,
        description: t.description,
        githubUrl: t.githubUrl,
        demoUrl: t.demoUrl ?? '',
        technologies: (t.technologies ?? []).join(', '),
        sortOrder: String(t.sortOrder ?? 0),
        isPublished: !!t.isPublished,
      });
    }
    this.savedForm.set(JSON.stringify(this.form()));
    this.focus('title');
  }

  setField(field: TextField, value: string | number) {
    this.form.update((form) => ({ ...form, [field]: String(value) }));
    this.errors.update((errors) => ({ ...errors, [field]: undefined }));
  }

  setPublished(checked: boolean) {
    this.form.update((form) => ({ ...form, isPublished: checked }));
    this.errors.update((errors) => ({ ...errors, isPublished: undefined }));
  }

  onImageChange(selection: ImageSelection) {
    this.imageSelection.set(selection);
    this.imageError.set(null);
  }

  close() {
    if (this.saving()) return;
    // Thông tin đã lưu mà ảnh lỗi: báo trang cha để danh sách đúng
    if (this.pendingSaved) this.saved.emit(this.pendingSaved);
    else this.closed.emit();
  }

  async submit() {
    if (this.saving()) return;

    const form = this.form();
    const sortText = form.sortOrder.trim();
    const input: ProjectInput = {
      title: form.title.trim(),
      description: form.description.trim(),
      githubUrl: form.githubUrl.trim(),
      demoUrl: form.demoUrl.trim(),
      technologies: form.technologies
        .split(',')
        .map((t) => t.trim())
        .filter((t) => t.length > 0),
      // Ô trống coi như 0; giá trị không phải số để NaN cho validate bắt
      sortOrder: sortText === '' ? 0 : Number(sortText),
      isPublished: form.isPublished,
    };

    this.formError.set(null);
    this.imageError.set(null);
    this.imageFailure.set(null);
    if (this.showErrors(this.validate(input))) return;

    const target = this.target;
    this.saving.set(true);
    let saved: Project;
    try {
      saved = target
        ? await this.projectService.update(target.id, input)
        : await this.projectService.create(input);
    } catch (err) {
      if (target && isNotFound(err)) this.notFound.emit(target);
      else this.showServerError(err);
      this.saving.set(false);
      return;
    }

    // Từ đây project đã có trên server: lần Lưu sau là sửa, không tạo thêm
    this.target = saved;
    this.savedForm.set(JSON.stringify(form));
    const { file, remove } = this.imageSelection();
    if (!this.canEditImage || (!file && !remove)) {
      this.saving.set(false);
      this.saved.emit(saved);
      return;
    }

    try {
      if (file) {
        this.imageProgress.set(0);
        saved = await this.projectService.uploadImage(saved.id, file, (p) => this.imageProgress.set(p));
      } else {
        await this.projectService.removeImage(saved.id);
        saved = { ...saved, imageUrl: null };
      }
      this.target = saved;
      this.saving.set(false);
      this.saved.emit(saved);
    } catch (err) {
      this.pendingSaved = saved;
      if (isNotFound(err)) {
        this.saving.set(false);
        this.notFound.emit(saved);
        return;
      }
      const fileError = apiFieldErrors(err).find((e) => e.field.toLowerCase() === 'file');
      const reason = fileError?.error ?? apiErrorMessage(err);
      this.imageError.set(reason);
      this.imageFailure.set({ uploading: !!file, reason });
      this.saving.set(false);
    } finally {
      this.imageProgress.set(null);
    }
  }

  private validate(input: ProjectInput): FieldErrors {
    const { title, description, githubUrl, demoUrl, technologies, sortOrder } = input;
    const errors: FieldErrors = {};
    if (!title) errors.title = { key: 'projects.errors.titleRequired' };
    else if (title.length > 100) errors.title = { key: 'projects.errors.titleTooLong' };

    if (description.length > 5000) errors.description = { key: 'projects.errors.descriptionTooLong' };

    if (githubUrl.length > 500) errors.githubUrl = { key: 'projects.errors.githubUrlTooLong' };
    else if (githubUrl && !isHttpUrl(githubUrl)) errors.githubUrl = { key: 'projects.errors.githubUrlInvalid' };

    if (demoUrl.length > 500) errors.demoUrl = { key: 'projects.errors.demoUrlTooLong' };
    else if (demoUrl && !isHttpUrl(demoUrl)) errors.demoUrl = { key: 'projects.errors.demoUrlInvalid' };

    if (technologies.length > MAX_TECHNOLOGIES)
      errors.technologies = { key: 'projects.errors.tooManyTechnologies', params: { max: MAX_TECHNOLOGIES } };
    else if (technologies.some((t) => t.length > 50))
      errors.technologies = { key: 'projects.errors.technologyTooLong' };
    else if (new Set(technologies.map((t) => t.toLowerCase())).size !== technologies.length)
      errors.technologies = { key: 'projects.errors.technologyDuplicate' };

    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > MAX_SORT_ORDER)
      errors.sortOrder = { key: 'projects.errors.sortOrderInvalid', params: { max: MAX_SORT_ORDER } };
    return errors;
  }

  private showServerError(err: unknown) {
    const errors: FieldErrors = {};
    const others: UiText[] = [];
    for (const { field, error } of apiFieldErrors(err)) {
      // Lỗi từng phần tử có thể có field dạng "technologies[0]"
      const key = field.toLowerCase().replace(/\[\d+\]$/, '');
      const name = FIELDS.find((f) => f.toLowerCase() === key);
      if (name) errors[name] ??= error;
      else others.push(error);
    }

    const hasFieldError = this.showErrors(errors);
    this.formError.set(joinFieldErrors(others) ?? (hasFieldError ? null : apiErrorMessage(err)));
  }

  /** Hiện lỗi dưới từng ô và đưa con trỏ tới ô sai đầu tiên. */
  private showErrors(errors: FieldErrors): boolean {
    this.errors.set(errors);
    const first = FIELDS.find((field) => errors[field]);
    if (first) this.focus(first);
    return first !== undefined;
  }

  // Chờ vẽ xong: lúc mới mở ô chưa có trong DOM, lúc đang lưu ô đang bị khóa
  private focus(field: Field) {
    setTimeout(() => document.getElementById(`project-${field}`)?.focus());
  }
}
