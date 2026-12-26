import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { MissingTranslationHandler, MissingTranslationHandlerParams, TranslateService } from '@ngx-translate/core';
import en from './en.json';
import type { UiText } from './ui-text';
import vi from './vi.json';

export type Lang = 'vi' | 'en';

const STORAGE_KEY = 'lang';
const DEFAULT_LANG: Lang = 'vi';

// Kiểu này làm build báo lỗi khi en.json thiếu khóa có ở vi.json
const DICTIONARIES: Record<Lang, typeof vi> = { vi, en };

const isLang = (value: unknown): value is Lang => value === 'vi' || value === 'en';

// Trình duyệt có thể chặn localStorage: chỉ cần đụng tới là ném lỗi
function readSaved(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return isLang(saved) ? saved : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}

/** Ngôn ngữ của giao diện: vi hoặc en, chưa chọn thì vi. Không đoán theo trình duyệt. */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly translate = inject(TranslateService);
  private readonly document = inject(DOCUMENT);

  private readonly lang = signal<Lang>(readSaved());
  /** Ngôn ngữ đang hiện. */
  readonly current = this.lang.asReadonly();

  constructor() {
    for (const [lang, dictionary] of Object.entries(DICTIONARIES)) this.translate.setTranslation(lang, dictionary);
    this.apply(this.lang());
  }

  /** Đổi ngôn ngữ ngay, không tải lại trang, và nhớ cho lần sau. */
  set(lang: Lang) {
    this.apply(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Trình duyệt chặn lưu trữ: vẫn đổi được, chỉ không nhớ
    }
  }

  /** Đổi UiText ra chữ theo ngôn ngữ đang hiện. */
  text(value: UiText | null | undefined): string {
    if (!value) return '';
    return 'text' in value ? value.text : this.translate.instant(value.key, value.params);
  }

  private apply(lang: Lang) {
    this.translate.use(lang);
    this.document.documentElement.lang = lang;
    this.lang.set(lang);
  }
}

/** Khóa không có trong file dịch: báo ra console và hiện chính khóa đó. */
export class LogMissingTranslation implements MissingTranslationHandler {
  handle({ key }: MissingTranslationHandlerParams): string {
    console.error(`Thiếu câu dịch: ${key}`);
    return key;
  }
}
