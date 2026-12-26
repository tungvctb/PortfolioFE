import { Component, DestroyRef, ElementRef, Injector, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule, UrlSerializer, UrlTree } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { UiText, UiTextPipe } from '../../../../i18n/ui-text';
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

const AUTH_PAGES = ['signin', 'signup', 'forgot-password', 'reset-password'];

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
    TranslatePipe,
    UiTextPipe,
  ],
  templateUrl: './signin-form.component.html',
})
export class SigninFormComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly urlSerializer = inject(UrlSerializer);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formEl = viewChild<ElementRef<HTMLFormElement>>('formEl');

  readonly form = signal<Record<Field, string>>({ username: '', password: '' });
  readonly remember = signal(false);
  readonly errors = signal<Partial<Record<Field, UiText>>>({});
  readonly formError = signal<UiText | null>(null);
  readonly loading = signal(false);

  setField(field: Field, value: string | number) {
    this.form.update((form) => ({ ...form, [field]: String(value) }));
    this.errors.update((errors) => ({ ...errors, [field]: undefined }));
  }

  async submit() {
    if (this.loading()) return;

    const username = this.form().username.trim();
    const { password } = this.form();

    this.formError.set(null);
    this.errors.set({
      username: username ? undefined : { key: 'auth.signIn.usernameRequired' },
      password: password ? undefined : { key: 'auth.signIn.passwordRequired' },
    });
    if (!username || !password) {
      focusAfterRender(this.injector, () => document.getElementById(username ? 'signin-password' : 'signin-username'));
      return;
    }

    this.loading.set(true);
    try {
      await this.auth.login(username, password, this.remember());
      // Đã sang trang khác trong lúc chờ: phiên vẫn được lưu nhưng không kéo người dùng khỏi trang đó
      if (this.destroyRef.destroyed) return;
      await this.router.navigateByUrl(this.safeReturnUrl() ?? '/admin');
    } catch (err) {
      this.formError.set(apiErrorMessage(err));
      restoreSubmitFocus(this.injector, () => this.formEl()?.nativeElement);
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Chỉ nhận đường dẫn trong app, trừ các trang auth. So đoạn đầu sau khi giải mã %xx, để /%73ignin không lọt qua.
   * Không dùng router.parseUrl: URL hỏng (/%) thì hàm đó in cảnh báo ra console và trả về '/' thay vì ném lỗi.
   */
  private safeReturnUrl(): UrlTree | null {
    const url = this.route.snapshot.queryParamMap.get('returnUrl') ?? '';
    if (!/^\/(?![\/\\])/.test(url)) return null;
    try {
      const tree = this.urlSerializer.parse(url);
      const first = tree.root.children['primary']?.segments[0]?.path ?? '';
      return AUTH_PAGES.includes(first) ? null : tree;
    } catch {
      return null;
    }
  }
}
