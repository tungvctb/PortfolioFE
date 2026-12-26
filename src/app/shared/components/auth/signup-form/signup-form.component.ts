import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, Injector, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { UiText, UiTextPipe } from '../../../../i18n/ui-text';
import { AuthService } from '../../../services/auth.service';
import { apiErrorMessage, apiFieldErrors } from '../../../utils/api-error';
import { passwordError } from '../../../utils/auth-rules';
import { focusAfterRender, restoreSubmitFocus } from '../../../utils/focus';
import { InputFieldComponent } from '../../form/input/input-field.component';
import { PasswordFieldComponent } from '../../form/input/password-field.component';
import { LabelComponent } from '../../form/label/label.component';
import { AlertComponent } from '../../ui/alert/alert.component';
import { ButtonComponent } from '../../ui/button/button.component';

type Field = 'username' | 'fullName' | 'email' | 'password';
type Errors = Partial<Record<Field, UiText>>;

// Thứ tự trên form, để focus ô sai đầu tiên
const FIELDS: Field[] = ['username', 'fullName', 'email', 'password'];
const EMPTY: Record<Field, string> = { username: '', fullName: '', email: '', password: '' };

// Giống EmailAddress của FluentValidation: đúng một @, không nằm ở đầu hay cuối
const isEmail = (v: string) => {
  const i = v.indexOf('@');
  return i > 0 && i < v.length - 1 && i === v.lastIndexOf('@');
};

/** Tìm ô theo tên field của server ("Username", "$.fullName"...). */
const toField = (name: unknown): Field | undefined =>
  typeof name === 'string'
    ? FIELDS.find((f) => f.toLowerCase() === name.replace(/^\$\./, '').toLowerCase())
    : undefined;

// FormsModule chặn trình duyệt tự gửi form, tránh đưa mật khẩu lên URL
@Component({
  selector: 'app-signup-form',
  imports: [
    FormsModule,
    RouterModule,
    AlertComponent,
    ButtonComponent,
    InputFieldComponent,
    LabelComponent,
    PasswordFieldComponent,
    UiTextPipe,
  ],
  templateUrl: './signup-form.component.html',
})
export class SignupFormComponent {
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly formEl = viewChild<ElementRef<HTMLFormElement>>('formEl');

  readonly form = signal<Record<Field, string>>({ ...EMPTY });
  readonly errors = signal<Errors>({});
  readonly formError = signal<UiText | null>(null);
  readonly loading = signal(false);
  readonly done = signal(false);

  setField(field: Field, value: string | number) {
    this.form.update((form) => ({ ...form, [field]: String(value) }));
    this.errors.update((errors) => ({ ...errors, [field]: undefined }));
  }

  async submit() {
    if (this.loading()) return;

    // Backend không cắt khoảng trắng của username, nên cắt ở đây cho khớp form đăng nhập
    const { username, fullName, email, password } = this.form();
    const body = { username: username.trim(), fullName: fullName.trim(), email: email.trim(), password };

    this.formError.set(null);
    if (this.showErrors(this.validate(body))) return;

    this.loading.set(true);
    try {
      await this.auth.register(body);
      this.form.set({ ...EMPTY });
      this.done.set(true);
      // Form bị gỡ cùng nút đang giữ focus: chuyển focus sang khối thành công khi đã render
      focusAfterRender(this.injector, () => document.getElementById('signup-done'));
    } catch (err) {
      this.handleError(err);
    } finally {
      this.loading.set(false);
    }
  }

  private validate(v: Record<Field, string>): Errors {
    const text = (s: string, name: string): UiText | undefined =>
      !s ? { text: `${name} không được để trống.` }
      : s.length > 255 ? { text: `${name} không được vượt quá 255 ký tự.` }
      : undefined;
    return {
      username: text(v.username, 'Tên đăng nhập'),
      fullName: text(v.fullName, 'Họ tên'),
      email: text(v.email, 'Email') ?? (isEmail(v.email) ? undefined : { text: 'Email không đúng định dạng.' }),
      password: passwordError(v.password) ?? undefined,
    };
  }

  /** Hiện lỗi dưới từng ô, focus ô sai đầu tiên. Trả true nếu có lỗi. */
  private showErrors(errors: Errors): boolean {
    this.errors.set(errors);
    const first = FIELDS.find((f) => errors[f]);
    if (first) focusAfterRender(this.injector, () => document.getElementById(`signup-${first.toLowerCase()}`));
    return !!first;
  }

  private handleError(err: unknown) {
    const errors: Errors = {};
    const others: string[] = [];

    // 400 từ validator: mảng { field, error }, câu tiếng Việt nên hiện nguyên văn
    for (const { field, error } of apiFieldErrors(err)) {
      const key = toField(field);
      if (key) errors[key] ??= { text: error };
      else if (error) others.push(error);
    }
    // Field không khớp ô nào thì hiện câu của server ở vùng lỗi chung
    let message = others.join(' ');

    // 400 do ASP.NET tự bắt: errors là object, câu tiếng Anh nên thay bằng câu chung
    const raw = err instanceof HttpErrorResponse && err.status === 400 ? err.error?.errors : null;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      for (const key of Object.keys(raw)) {
        const f = toField(key);
        if (f) errors[f] = { text: 'Giá trị chưa hợp lệ.' };
      }
      message = 'Thông tin chưa hợp lệ. Vui lòng kiểm tra lại.';
    }

    // Trùng tài khoản (detail), 429, mất máy chủ: vùng lỗi chung, giữ dữ liệu đã nhập
    const hasFieldError = this.showErrors(errors);
    this.formError.set(message ? { text: message } : hasFieldError ? null : apiErrorMessage(err));
    if (!hasFieldError) restoreSubmitFocus(this.injector, () => this.formEl()?.nativeElement);
  }
}
