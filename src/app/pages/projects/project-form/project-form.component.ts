import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputFieldComponent } from '../../../shared/components/form/input/input-field.component';
import { TextAreaComponent } from '../../../shared/components/form/input/text-area.component';
import { LabelComponent } from '../../../shared/components/form/label/label.component';
import { AlertComponent } from '../../../shared/components/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/components/ui/button/button.component';
import { ModalComponent } from '../../../shared/components/ui/modal/modal.component';
import { Project, ProjectInput, ProjectService } from '../../../shared/services/project.service';
import { apiErrorMessage, apiFieldErrors, isNotFound } from '../../../shared/utils/api-error';
import { isHttpUrl } from '../../../shared/utils/url';

type Field = keyof ProjectInput;
type FieldErrors = Partial<Record<Field, string>>;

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
    InputFieldComponent,
    LabelComponent,
    ModalComponent,
    TextAreaComponent,
  ],
  templateUrl: './project-form.component.html',
})
export class ProjectFormComponent implements OnInit {
  private readonly projectService = inject(ProjectService);

  /** null = thêm mới. */
  @Input() project: Project | null = null;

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
  readonly formError = signal('');
  readonly saving = signal(false);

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

  close() {
    if (!this.saving()) this.closed.emit();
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

    this.formError.set('');
    if (this.showErrors(this.validate(input))) return;

    const target = this.target;
    this.saving.set(true);
    try {
      const saved = target
        ? await this.projectService.update(target.id, input)
        : await this.projectService.create(input);
      this.saved.emit(saved);
    } catch (err) {
      if (target && isNotFound(err)) this.notFound.emit(target);
      else this.showServerError(err);
    } finally {
      this.saving.set(false);
    }
  }

  private validate(input: ProjectInput): FieldErrors {
    const { title, description, githubUrl, demoUrl, technologies, sortOrder } = input;
    const errors: FieldErrors = {};
    if (!title) errors.title = 'Tiêu đề không được để trống.';
    else if (title.length > 100) errors.title = 'Tiêu đề không được vượt quá 100 ký tự.';

    if (description.length > 5000) errors.description = 'Mô tả không được vượt quá 5000 ký tự.';

    if (githubUrl.length > 500) errors.githubUrl = 'Link GitHub không được vượt quá 500 ký tự.';
    else if (githubUrl && !isHttpUrl(githubUrl))
      errors.githubUrl = 'Link GitHub phải là địa chỉ đầy đủ, bắt đầu bằng http:// hoặc https://.';

    if (demoUrl.length > 500) errors.demoUrl = 'Link demo không được vượt quá 500 ký tự.';
    else if (demoUrl && !isHttpUrl(demoUrl))
      errors.demoUrl = 'Link demo phải là địa chỉ đầy đủ, bắt đầu bằng http:// hoặc https://.';

    if (technologies.length > MAX_TECHNOLOGIES)
      errors.technologies = `Tối đa ${MAX_TECHNOLOGIES} công nghệ.`;
    else if (technologies.some((t) => t.length > 50))
      errors.technologies = 'Mỗi công nghệ không được vượt quá 50 ký tự.';
    else if (new Set(technologies.map((t) => t.toLowerCase())).size !== technologies.length)
      errors.technologies = 'Công nghệ không được trùng nhau.';

    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > MAX_SORT_ORDER)
      errors.sortOrder = `Thứ tự phải là số nguyên từ 0 đến ${MAX_SORT_ORDER}.`;
    return errors;
  }

  private showServerError(err: unknown) {
    const errors: FieldErrors = {};
    const others: string[] = [];
    for (const { field, error } of apiFieldErrors(err)) {
      // Lỗi từng phần tử có thể có field dạng "technologies[0]"
      const key = field?.toLowerCase().replace(/\[\d+\]$/, '');
      const name = FIELDS.find((f) => f.toLowerCase() === key);
      if (name) errors[name] ??= error;
      else others.push(error);
    }

    const hasFieldError = this.showErrors(errors);
    if (others.length) this.formError.set(others.join(' '));
    else if (!hasFieldError) this.formError.set(apiErrorMessage(err));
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
