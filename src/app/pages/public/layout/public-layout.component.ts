import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { filter } from 'rxjs';
import { AuthService } from '../../../shared/services/auth.service';
import { LanguageToggleComponent } from '../../../shared/components/common/language-toggle/language-toggle.component';
import { ThemeToggleButtonComponent } from '../../../shared/components/common/theme-toggle/theme-toggle-button.component';
import { SITE_INFO } from '../site-info';

@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LanguageToggleComponent, ThemeToggleButtonComponent, TranslatePipe],
  templateUrl: './public-layout.component.html',
  host: { '(document:keydown.escape)': 'closeMenu()' },
})
export class PublicLayoutComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly siteName = SITE_INFO.name;
  readonly year = new Date().getFullYear();
  readonly menuOpen = signal(false);

  private readonly mainEl = viewChild<ElementRef<HTMLElement>>('main');
  private readonly menuButton = viewChild<ElementRef<HTMLButtonElement>>('menuButton');
  private firstNavigation = true;

  constructor() {
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe(() => {
        this.menuOpen.set(false);
        // Chuyển trang SPA: đưa focus vào nội dung, trừ lần tải đầu
        if (this.firstNavigation) this.firstNavigation = false;
        else this.mainEl()?.nativeElement.focus({ preventScroll: true });
      });
  }

  toggleMenu() {
    this.menuOpen.update((v) => !v);
  }

  closeMenu() {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    this.menuButton()?.nativeElement.focus();
  }

  /** Chuyển focus vào nội dung chính (skip-link). */
  skipToMain(event: Event, main: HTMLElement) {
    event.preventDefault();
    main.focus();
  }
}
