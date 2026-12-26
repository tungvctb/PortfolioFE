import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, Injector, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { UiText, UiTextPipe } from '../../../../i18n/ui-text';
import { AuthService } from '../../../services/auth.service';
import { apiErrorMessage, apiFieldErrors } from '../../../utils/api-error';
import { passwordError } from '../../../utils/auth-rules';
import { focusAfterRender, restoreSubmitFocus } from '../../../utils/focus';
import { PasswordFieldComponent } from '../../form/input/password-field.component';
import { LabelComponent } from '../../form/label/label.component';
import { AlertComponent } from '../../ui/alert/alert.component';
import { ButtonComponent } from '../../ui/button/button.component';

type Field = 'password' | 'confirm';

@Component({
  selector: 'app-reset-password-form',
  imports: [
    FormsModule,
    RouterModule,
    AlertComponent,
    ButtonComponent,
    LabelComponent,
    PasswordFieldComponent,
    TranslatePipe,
    UiTextPipe,
  ],
  templateUrl: './reset-password-form.component.html',
})
export class ResetPasswordFormComponent {
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly formEl = viewChild<ElementRef<HTMLFormElement>>('formEl');

  // email, token chỉ giữ trong bộ nhớ của trang
  private readonly email: string;
  private readonly token: string;
  readonly validLink: boolean;

  readonly form = signal<Record<Field, string>>({ password: '', confirm: '' });
  readonly errors = signal<Partial<Record<Field, UiText>>>({});
  readonly formError = signal<UiText | null>(null);
  /** Lỗi do link (token sai, hết hạn, đã dùng): kèm đường xin link mới */
  readonly linkError = signal(false);
  readonly loading = signal(false);
  readonly done = signal(false);

  constructor() {
    const route = inject(ActivatedRoute);
    const params = route.snapshot.queryParamMap;
    // Router đổi '+' thành dấu cách; email không có dấu cách nên đổi lại
    this.email = params.get('email')?.replace(/ /g, '+') ?? '';
    this.token = params.get('token') ?? '';
    this.validLink = !!this.email && !!this.token;

    // Xóa email, token khỏi thanh địa chỉ và lịch sử
    if (params.keys.length) {
      inject(Router).navigate([], { relativeTo: route, queryParams: {}, replaceUrl: true });
    }
  }

  setField(field: Field, value: string) {
    this.form.update((form) => ({ ...form, [field]: value }));
    // Đổi mật khẩu mới thì câu "không khớp" ở ô nhập lại cũng hết đúng
    this.errors.update((errors) => ({ ...errors, [field]: undefined, ...(field === 'password' && { confirm: undefined }) }));
  }

  async submit() {
    if (this.loading() || !this.validLink) return;

    const { password, confirm } = this.form();
    const errors: Partial<Record<Field, UiText>> = {
      password: passwordError(password) ?? undefined,
      confirm: !confirm ? { key: 'auth.resetPassword.confirmRequired' }
        : confirm !== password ? { key: 'auth.resetPassword.confirmMismatch' }
        : undefined,
    };
    this.formError.set(null);
    this.linkError.set(false);
    this.errors.set(errors);
    if (errors.password || errors.confirm) {
      focusAfterRender(this.injector, () =>
        document.getElementById(errors.password ? 'reset-password' : 'reset-confirm')
      );
      return;
    }

    this.loading.set(true);
    try {
      await this.auth.resetPassword(this.email, this.token, password);
      this.done.set(true);
      this.form.set({ password: '', confirm: '' });
      // Form bị gỡ cùng nút đang giữ focus: chuyển focus sang khối thông báo khi đã render
      focusAfterRender(this.injector, () => document.getElementById('reset-done'));
    } catch (err) {
      const fieldError = apiFieldErrors(err).find((e) => e.field.toLowerCase() === 'newpassword');
      if (fieldError) {
        this.errors.set({ password: fieldError.error });
        focusAfterRender(this.injector, () => document.getElementById('reset-password'));
      } else {
        this.formError.set(apiErrorMessage(err));
        // 400 không gắn với ô nào là lỗi của link
        this.linkError.set(err instanceof HttpErrorResponse && err.status === 400);
        restoreSubmitFocus(this.injector, () => this.formEl()?.nativeElement);
      }
    } finally {
      this.loading.set(false);
    }
  }
}
