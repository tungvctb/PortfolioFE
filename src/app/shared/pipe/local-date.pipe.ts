import { Pipe, PipeTransform, inject } from '@angular/core';
import { Lang, LanguageService } from '../../i18n/language.service';

const FORMATS: Record<Lang, Intl.DateTimeFormat> = {
  vi: new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }),
  en: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
};

/** Ngày theo ngôn ngữ đang hiện: vi "20/12/2026", en "20 Dec 2026". Giá trị trống hoặc sai ra chuỗi rỗng. */
// pure: false vì cùng một ngày phải ra chữ khác khi đổi ngôn ngữ
@Pipe({ name: 'localDate', pure: false })
export class LocalDatePipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(value: string | null | undefined): string {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : FORMATS[this.language.current()].format(date);
  }
}
