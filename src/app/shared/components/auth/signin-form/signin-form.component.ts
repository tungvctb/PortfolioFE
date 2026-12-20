import { Component, ElementRef, Injector, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { apiErrorMessage } from '../../../utils/api-error';
import { focusAfterRender, restoreSubmitFocus } from '../../../utils/focus';
import { CheckboxComponent } from '../../form/input/checkbox.component';
import { InputFieldComponent } from '../../form/input/input-field.component';
import { PasswordFieldComponent } from '../../form/input/password-field.component';
import { LabelComponent } from '../../form/label/label.component';
import { AlertComponent } from '../../ui/alert/alert.component';
import { ButtonComponent } from '../../ui/button/button.component';

type Field = 'username' | 'password';

@Component({
  selector: 'app-signin-form',
  imports: [
    FormsModule,
    RouterModule,
    AlertComponent,
    ButtonComponent,
    CheckboxComponent,
    InputFieldComponent,
    LabelComponent,
    PasswordFieldComponent,
  ],
  templateUrl: './signin-form.component.html',
})
export class SigninFormComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly injector = inject(Injector);
  private readonly formEl = viewChild<ElementRef<HTMLFormElement>>('formEl');

  readonly form = signal<Record<Field, string>>({ username: '', password: '' });
  readonly remember = signal(false);
  readonly errors = signal<Partial<Record<Field, string>>>({});
  readonly formError = signal('');
  readonly loading = signal(false);

  setField(field: Field, value: string | number) {
    this.form.update((form) => ({ ...form, [field]: String(value) }));
    this.errors.update((errors) => ({ ...errors, [field]: undefined }));
  }

  async submit() {
    if (this.loading()) return;

    const username = this.form().username.trim();
    const { password } = this.form();

    this.formError.set('');
    this.errors.set({
      username: username ? undefined : 'Vui lòng nhập tên đăng nhập.',
      password: password ? undefined : 'Vui lòng nhập mật khẩu.',
    });
    if (!username || !password) {
      focusAfterRender(this.injector, () => document.getElementById(username ? 'signin-password' : 'signin-username'));
      return;
    }

    this.loading.set(true);
    try {
      await this.auth.login(username, password, this.remember());
      // Chỉ quay lại đường dẫn trong app, trừ chính trang đăng nhập/đăng ký. Còn lại vào khu admin
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '';
      await this.router.navigateByUrl(/^\/(?![\/\\]|(signin|signup)([\/?#;]|$))/.test(returnUrl) ? returnUrl : '/admin');
    } catch (err) {
      this.formError.set(apiErrorMessage(err));
      restoreSubmitFocus(this.injector, () => this.formEl()?.nativeElement);
    } finally {
      this.loading.set(false);
    }
  }
}
