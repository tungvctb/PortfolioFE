import { Component, ElementRef, Injector, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { UiText, UiTextPipe } from '../../../../i18n/ui-text';
import { AuthService } from '../../../services/auth.service';
import { apiErrorMessage, apiFieldErrors } from '../../../utils/api-error';
import { focusAfterRender, restoreSubmitFocus } from '../../../utils/focus';
import { InputFieldComponent } from '../../form/input/input-field.component';
import { LabelComponent } from '../../form/label/label.component';
import { AlertComponent } from '../../ui/alert/alert.component';
import { ButtonComponent } from '../../ui/button/button.component';

@Component({
  selector: 'app-forgot-password-form',
  imports: [
    FormsModule,
    RouterModule,
    AlertComponent,
    ButtonComponent,
    InputFieldComponent,
    LabelComponent,
    TranslatePipe,
    UiTextPipe,
  ],
  templateUrl: './forgot-password-form.component.html',
})
export class ForgotPasswordFormComponent {
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly formEl = viewChild<ElementRef<HTMLFormElement>>('formEl');

  readonly email = signal('');
  readonly emailError = signal<UiText | null>(null);
  readonly formError = signal<UiText | null>(null);
  readonly loading = signal(false);
  /** Câu của API sau khi gửi xong */
  readonly done = signal<UiText | null>(null);

  setEmail(value: string | number) {
    this.email.set(String(value));
    this.emailError.set(null);
  }

  async submit() {
    if (this.loading()) return;

    const email = this.email().trim();
    this.formError.set(null);
    // Như EmailAddress của backend (đúng một @, không ở đầu hay cuối), thêm: không có khoảng trắng ở giữa
    this.emailError.set(
      !email ? { key: 'auth.forgotPassword.emailRequired' }
      : email.length > 255 ? { key: 'validation.email.maxLength' }
      : !/^[^\s@]+@[^\s@]+$/.test(email) ? { key: 'validation.email.format' }
      : null
    );
    if (this.emailError()) {
      focusAfterRender(this.injector, () => document.getElementById('forgot-email'));
      return;
    }

    this.loading.set(true);
    try {
      this.done.set({ text: await this.auth.forgotPassword(email) });
      // Form bị gỡ cùng nút đang giữ focus: chuyển focus sang khối thông báo khi đã render
      focusAfterRender(this.injector, () => document.getElementById('forgot-done'));
    } catch (err) {
      const fieldError = apiFieldErrors(err).find((e) => e.field.toLowerCase() === 'email');
      if (fieldError) {
        this.emailError.set(fieldError.error);
        focusAfterRender(this.injector, () => document.getElementById('forgot-email'));
      } else {
        this.formError.set(apiErrorMessage(err));
        restoreSubmitFocus(this.injector, () => this.formEl()?.nativeElement);
      }
    } finally {
      this.loading.set(false);
    }
  }
}
