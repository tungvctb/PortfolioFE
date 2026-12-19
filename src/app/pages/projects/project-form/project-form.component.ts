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

const FIELDS: Field[] = ['title', 'description', 'githubUrl'];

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

  readonly form = signal<ProjectInput>({ title: '', description: '', githubUrl: '' });
  readonly errors = signal<FieldErrors>({});
  readonly formError = signal('');
  readonly saving = signal(false);

  ngOnInit() {
    this.target = this.project;
    if (this.target) {
      const { title, description, githubUrl } = this.target;
      this.form.set({ title, description, githubUrl });
    }
    this.focus('title');
  }

  setField(field: Field, value: string | number) {
    this.form.update((form) => ({ ...form, [field]: String(value) }));
    this.errors.update((errors) => ({ ...errors, [field]: undefined }));
  }

  close() {
    if (!this.saving()) this.closed.emit();
  }

  async submit() {
    if (this.saving()) return;

    const form = this.form();
    const input: ProjectInput = {
      title: form.title.trim(),
      description: form.description.trim(),
      githubUrl: form.githubUrl.trim(),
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

  private validate({ title, description, githubUrl }: ProjectInput): FieldErrors {
    const errors: FieldErrors = {};
    if (!title) errors.title = 'Tiêu đề không được để trống.';
    else if (title.length > 100) errors.title = 'Tiêu đề không được vượt quá 100 ký tự.';

    if (description.length > 5000) errors.description = 'Mô tả không được vượt quá 5000 ký tự.';

    if (githubUrl.length > 500) errors.githubUrl = 'Link GitHub không được vượt quá 500 ký tự.';
    else if (githubUrl && !isHttpUrl(githubUrl))
      errors.githubUrl = 'Link GitHub phải là địa chỉ đầy đủ, bắt đầu bằng http:// hoặc https://.';
    return errors;
  }

  private showServerError(err: unknown) {
    const errors: FieldErrors = {};
    const others: string[] = [];
    for (const { field, error } of apiFieldErrors(err)) {
      const name = FIELDS.find((f) => f.toLowerCase() === field?.toLowerCase());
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
