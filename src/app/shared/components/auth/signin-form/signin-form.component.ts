
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { LabelComponent } from '../../form/label/label.component';
import { CheckboxComponent } from '../../form/input/checkbox.component';
import { ButtonComponent } from '../../ui/button/button.component';
import { InputFieldComponent } from '../../form/input/input-field.component';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-signin-form',
  imports: [
    LabelComponent,
    CheckboxComponent,
    ButtonComponent,
    InputFieldComponent,
    RouterModule,
    FormsModule
],
  templateUrl: './signin-form.component.html',
  styles: ``
})
export class SigninFormComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  showPassword = false;
  isChecked = false;

  username = '';
  password = '';

  loading = false;
  errorMessage = '';

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
  }

  async onSignIn() {
    if (this.loading) return;

    const username = this.username.trim();
    if (!username || !this.password) {
      this.errorMessage = 'Vui lòng nhập tên đăng nhập và mật khẩu.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    try {
      await this.auth.login(username, this.password, this.isChecked);
      // Chỉ quay lại đường dẫn trong app, trừ chính trang đăng nhập/đăng ký. Còn lại vào khu admin
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '';
      await this.router.navigateByUrl(/^\/(?![\/\\]|(signin|signup)([\/?#;]|$))/.test(returnUrl) ? returnUrl : '/admin');
    } catch (err) {
      this.errorMessage = this.toMessage(err);
    } finally {
      this.loading = false;
    }
  }

  private toMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      // Backend trả problem+json, thông báo nằm ở detail
      if (typeof err.error?.detail === 'string') return err.error.detail;
      if (err.status === 0 || err.status >= 500) return 'Không kết nối được máy chủ. Vui lòng thử lại sau.';
    }
    return 'Đăng nhập không thành công. Vui lòng thử lại.';
  }
}
