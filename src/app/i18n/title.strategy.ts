import { Injectable, effect, inject, untracked } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from './language.service';

/** Tiêu đề tab: `title` của route là khóa trong nhóm "titles", đổi ngôn ngữ thì đổi theo. */
@Injectable()
export class TranslatedTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);

  private key?: string;
  /** Tiêu đề đặt lần gần nhất từ đây. */
  private shown?: string;

  constructor() {
    super();
    // Angular chỉ gọi updateTitle khi chuyển trang, nên lúc đổi ngôn ngữ phải tự đặt lại
    effect(() => {
      this.language.current();
      untracked(() => {
        // Trang đã tự đặt tiêu đề riêng (ví dụ tên project) thì giữ nguyên
        if (this.title.getTitle() === this.shown) this.show();
      });
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot) {
    this.key = this.buildTitle(snapshot);
    this.show();
  }

  private show() {
    if (!this.key) return;
    this.shown = this.translate.instant(this.key) as string;
    this.title.setTitle(this.shown);
  }
}
