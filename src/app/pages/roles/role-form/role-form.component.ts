import { Component, ElementRef, Injector, OnInit, ViewChild, inject, input, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { UiText, UiTextPipe } from '../../../i18n/ui-text';
import { InputFieldComponent } from '../../../shared/components/form/input/input-field.component';
import { LabelComponent } from '../../../shared/components/form/label/label.component';
import { AlertComponent } from '../../../shared/components/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/components/ui/button/button.component';
import { ModalComponent } from '../../../shared/components/ui/modal/modal.component';
import { Role, RoleDetail, RoleInput, RoleService } from '../../../shared/services/role.service';
import { apiErrorCode, apiErrorMessage, apiFieldErrors, isNotFound, joinFieldErrors } from '../../../shared/utils/api-error';
import { focusAfterRender, restoreSubmitFocus } from '../../../shared/utils/focus';

type Field = 'name' | 'description';
type FieldErrors = Partial<Record<Field, UiText>>;

// Thứ tự = thứ tự Tab, và là ô được đưa con trỏ tới khi có lỗi
const FIELDS: Field[] = ['name', 'description'];

// Cùng luật với SaveRoleValidator của backend (tính sau khi bỏ khoảng trắng đầu cuối)
export const MIN_NAME = 2;
export const MAX_NAME = 50;
export const MAX_DESCRIPTION = 200;

/** Modal tạo hoặc sửa tên, mô tả của role tùy chỉnh. Trang cha tạo mới component này mỗi lần mở. */
@Component({
  selector: 'app-role-form',
  imports: [AlertComponent, ButtonComponent, InputFieldComponent, LabelComponent, ModalComponent, TranslatePipe, UiTextPipe],
  templateUrl: './role-form.component.html',
})
export class RoleFormComponent implements OnInit {
  private readonly roleService = inject(RoleService);
  private readonly injector = inject(Injector);

  /** null = tạo mới. */
  readonly role = input<Role | null>(null);
  readonly saved = output<RoleDetail>();
  /** Role đang sửa không còn (404). */
  readonly notFound = output<Role>();
  readonly closed = output<void>();

  @ViewChild('formEl') private formEl?: ElementRef<HTMLFormElement>;

  readonly minName = MIN_NAME;
  readonly maxName = MAX_NAME;
  readonly maxDescription = MAX_DESCRIPTION;

  /** Role chốt lúc mở form. Lưu theo biến này, không đọc lại input. */
  target: Role | null = null;

  readonly name = signal('');
  readonly description = signal('');
  readonly errors = signal<FieldErrors>({});
  readonly formError = signal<UiText | null>(null);
  readonly saving = signal(false);

  ngOnInit() {
    this.target = this.role();
    this.name.set(this.target?.name ?? '');
    this.description.set(this.target?.description ?? '');
    this.focus('name');
  }

  setName(value: string) {
    this.name.set(value);
    this.errors.update((errors) => ({ ...errors, name: undefined }));
  }

  setDescription(value: string) {
    this.description.set(value);
    this.errors.update((errors) => ({ ...errors, description: undefined }));
  }

  close() {
    if (!this.saving()) this.closed.emit();
  }

  async submit() {
    if (this.saving()) return;

    const description = this.description().trim();
    const input: RoleInput = { name: this.name().trim(), description: description || null };

    this.formError.set(null);
    if (this.showErrors(this.validate(input))) return;

    const target = this.target;
    this.saving.set(true);
    try {
      const saved = target ? await this.roleService.update(target.id, input) : await this.roleService.create(input);
      this.saving.set(false);
      this.saved.emit(saved);
    } catch (err) {
      this.saving.set(false);
      if (target && isNotFound(err)) {
        this.notFound.emit(target);
        return;
      }
      this.showServerError(err);
    }
  }

  private validate(input: RoleInput): FieldErrors {
    const errors: FieldErrors = {};
    if (!input.name) errors.name = { key: 'roles.errors.nameRequired' };
    else if (input.name.length < MIN_NAME || input.name.length > MAX_NAME)
      errors.name = { key: 'roles.errors.nameLength', params: { min: MIN_NAME, max: MAX_NAME } };

    if ((input.description ?? '').length > MAX_DESCRIPTION)
      errors.description = { key: 'roles.errors.descriptionTooLong', params: { max: MAX_DESCRIPTION } };
    return errors;
  }

  private showServerError(err: unknown) {
    // Tên trùng role khác hoặc trùng tên role hệ thống: báo ngay dưới ô tên
    if (apiErrorCode(err) === 'roles.name_taken') { // i18n-ignore: mã lỗi của API, không phải khóa dịch
      this.showErrors({ name: apiErrorMessage(err) });
      return;
    }

    const errors: FieldErrors = {};
    const others: UiText[] = [];
    for (const { field, error } of apiFieldErrors(err)) {
      // Server trả field viết hoa chữ đầu (Name), so không phân biệt hoa thường
      const key = field.toLowerCase();
      const name = FIELDS.find((f) => f === key);
      if (name) errors[name] ??= error;
      else others.push(error);
    }

    const hasFieldError = this.showErrors(errors);
    this.formError.set(joinFieldErrors(others) ?? (hasFieldError ? null : apiErrorMessage(err)));
    if (!hasFieldError) restoreSubmitFocus(this.injector, () => this.formEl?.nativeElement);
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
    focusAfterRender(this.injector, () => document.getElementById(`role-${field}`));
  }
}
