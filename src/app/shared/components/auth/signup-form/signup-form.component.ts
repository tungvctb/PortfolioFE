import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { InputFieldComponent } from '../../form/input/input-field.component';
import { PasswordFieldComponent } from '../../form/input/password-field.component';
import { LabelComponent } from '../../form/label/label.component';
import { AlertComponent } from '../../ui/alert/alert.component';
import { ButtonComponent } from '../../ui/button/button.component';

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
  ],
  templateUrl: './signup-form.component.html',
})
export class SignupFormComponent {}
