import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from './language.service';
import type vi from './vi.json';

type Leaves<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${Prefix}${K}` : Leaves<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

/** Mọi khóa có trong vi.json, ví dụ "layout.toggleMenu". */
export type TextKey = Leaves<typeof vi>;

/**
 * Câu hiện cho người dùng, chưa đổi ra chữ: đổi ngôn ngữ thì câu đang hiện đổi theo.
 * - key: câu của giao diện, nằm trong file dịch.
 * - text: câu có sẵn, hiện nguyên văn (câu của backend, tên người dùng nhập).
 */
export type UiText = { key: TextKey; params?: Record<string, unknown> } | { text: string };

/** Hiện UiText trong template. Không có câu thì ra chuỗi rỗng. */
// pure: false vì cùng một giá trị phải ra chữ khác khi đổi ngôn ngữ
@Pipe({ name: 'uiText', pure: false })
export class UiTextPipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(value: UiText | null | undefined): string {
    return this.language.text(value);
  }
}
