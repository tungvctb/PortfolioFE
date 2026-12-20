import { CommonModule } from '@angular/common';
import { Component, ElementRef, Input, OnChanges, Output, EventEmitter, SimpleChanges, ViewChild } from '@angular/core';

@Component({
  selector: 'app-input-field',
  imports: [CommonModule],
  template: `
    <div class="relative">
      <input
        #input
        [type]="type"
        [id]="id"
        [name]="name"
        [placeholder]="placeholder"
        [attr.autocomplete]="autocomplete"
        [min]="min"
        [max]="max"
        [step]="step"
        [disabled]="disabled"
        [attr.aria-required]="required || null"
        [attr.aria-invalid]="error || null"
        [attr.aria-describedby]="hint ? hintId : null"
        [ngClass]="inputClasses"
        (input)="onInput($event)"
      />

      @if (hint) {
      <p class="mt-1.5 text-xs"
        [attr.id]="hintId"
        [ngClass]="{
          'text-error-500': error,
          'text-success-500': success,
          'text-gray-500 dark:text-gray-400': !error && !success
        }">
        {{ hint }}
      </p>
      }
    </div>
  `,
})
export class InputFieldComponent implements OnChanges {

  @Input() type: string = 'text';
  @Input() id?: string = '';
  @Input() name?: string = '';
  @Input() placeholder?: string = '';
  @Input() autocomplete?: string;
  @Input() value: string | number = '';
  @Input() min?: string;
  @Input() max?: string;
  @Input() step?: number;
  @Input() disabled: boolean = false;
  /** Chỉ báo cho trình đọc màn hình (aria-required), không bật kiểm tra của trình duyệt. */
  @Input() required: boolean = false;
  @Input() success: boolean = false;
  @Input() error: boolean = false;
  @Input() hint?: string;
  @Input() className: string = '';

  @Output() valueChange = new EventEmitter<string | number>();

  @ViewChild('input', { static: true }) private inputRef!: ElementRef<HTMLInputElement>;

  /**
   * Không bind [value] trong template: ô email, url tự bỏ khoảng trắng hai đầu khi đọc value, ghi bản đã bỏ
   * ngược vào ô đang gõ làm con trỏ nhảy về đầu và đảo chữ. Chỉ ghi khi khác giá trị ô đang có.
   */
  ngOnChanges(changes: SimpleChanges) {
    if (!changes['value']) return;
    const input = this.inputRef.nativeElement;
    const value = String(this.value ?? '');
    // Ô số: 1.0 và 1 là cùng giá trị
    const same =
      input.value === value || (this.type === 'number' && input.value !== '' && +input.value === Number(value));
    if (!same) input.value = value;
  }

  /** id của dòng gợi ý, để trình đọc màn hình đọc cùng ô. Ô không có id thì bỏ qua. */
  get hintId(): string | null {
    return this.id ? `${this.id}-hint` : null;
  }

  get inputClasses(): string {
    let inputClasses = `h-11 w-full rounded-lg border appearance-none px-4 py-2.5 text-sm shadow-theme-xs placeholder:text-gray-400 focus:outline-hidden focus:ring-3 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30 ${this.className}`;

    if (this.disabled) {
      inputClasses += ` text-gray-500 border-gray-300 opacity-40 bg-gray-100 cursor-not-allowed dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700 opacity-40`;
    } else if (this.error) {
      inputClasses += ` border-error-500 focus:border-error-300 focus:ring-error-500/20 dark:text-error-400 dark:border-error-500 dark:focus:border-error-800`;
    } else if (this.success) {
      inputClasses += ` border-success-500 focus:border-success-300 focus:ring-success-500/20 dark:text-success-400 dark:border-success-500 dark:focus:border-success-800`;
    } else {
      inputClasses += ` bg-transparent text-gray-800 border-gray-300 focus:border-brand-300 focus:ring-brand-500/20 dark:border-gray-700 dark:text-white/90  dark:focus:border-brand-800`;
    }
    return inputClasses;
  }

  onInput(event: Event) {
    const input = event.target as HTMLInputElement;
    this.valueChange.emit(this.type === 'number' ? +input.value : input.value);
  }
}
