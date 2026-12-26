import { Component } from '@angular/core';
import { SidebarService } from '../../services/sidebar.service';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageToggleComponent } from '../../components/common/language-toggle/language-toggle.component';
import { ThemeToggleButtonComponent } from '../../components/common/theme-toggle/theme-toggle-button.component';
import { UserDropdownComponent } from '../../components/header/user-dropdown/user-dropdown.component';
import { ADMIN_HOME } from '../../admin-features';

@Component({
  selector: 'app-header',
  imports: [
    CommonModule,
    RouterModule,
    LanguageToggleComponent,
    ThemeToggleButtonComponent,
    UserDropdownComponent,
    TranslatePipe,
  ],
  templateUrl: './app-header.component.html',
})
export class AppHeaderComponent {
  readonly homePath = ADMIN_HOME;
  isApplicationMenuOpen = false;
  readonly isMobileOpen$;

  constructor(public sidebarService: SidebarService) {
    this.isMobileOpen$ = this.sidebarService.isMobileOpen$;
  }

  handleToggle() {
    if (window.innerWidth >= 1280) {
      this.sidebarService.toggleExpanded();
    } else {
      this.sidebarService.toggleMobileOpen();
    }
  }

  toggleApplicationMenu() {
    this.isApplicationMenuOpen = !this.isApplicationMenuOpen;
  }
}
