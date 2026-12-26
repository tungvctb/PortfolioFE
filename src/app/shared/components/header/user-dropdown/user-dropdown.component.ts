import { Component, computed, inject } from '@angular/core';
import { DropdownComponent } from '../../ui/dropdown/dropdown.component';
import { CommonModule } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-user-dropdown',
  templateUrl: './user-dropdown.component.html',
  imports:[CommonModule, DropdownComponent, TranslatePipe]
})
export class UserDropdownComponent {
  private readonly auth = inject(AuthService);

  readonly user = this.auth.user;
  readonly initial = computed(() => this.user()?.username?.trim().charAt(0) || '?');
  isOpen = false;

  toggleDropdown() {
    this.isOpen = !this.isOpen;
  }

  closeDropdown() {
    this.isOpen = false;
  }

  /** Nút đang giữ focus trong menu sắp bị gỡ, nên đưa focus về nút mở menu. */
  closeByEscape(toggle: HTMLElement) {
    if (!this.isOpen) return;
    this.closeDropdown();
    toggle.focus();
  }

  signOut() {
    this.closeDropdown();
    this.auth.logout();
  }
}
