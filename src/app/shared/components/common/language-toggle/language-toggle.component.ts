import { Component, computed, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Lang, LanguageService } from '../../../../i18n/language.service';

/** Nút đổi ngôn ngữ: hiện mã của ngôn ngữ kia, tên đọc được viết bằng chính ngôn ngữ đó. */
@Component({
  selector: 'app-language-toggle',
  imports: [TranslatePipe],
  templateUrl: './language-toggle.component.html',
  host: { class: 'block shrink-0' },
})
export class LanguageToggleComponent {
  private readonly language = inject(LanguageService);
  readonly other = computed<Lang>(() => (this.language.current() === 'vi' ? 'en' : 'vi'));

  toggle() {
    this.language.set(this.other());
  }
}
