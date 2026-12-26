import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { UiText, UiTextPipe } from '../../../../i18n/ui-text';

export interface ImageSelection {
  /** File vừa chọn, chưa gửi lên server. */
  file: File | null;
  /** Người dùng muốn gỡ ảnh hiện có. */
  remove: boolean;
}

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Ô chọn ảnh bìa. Chỉ giữ lựa chọn, không gửi gì: trang cha gửi khi bấm Lưu.
 * Kiểm loại và dung lượng ở đây chỉ để báo sớm, server vẫn kiểm tra lại.
 */
@Component({
  selector: 'app-image-picker',
  imports: [TranslatePipe, UiTextPipe],
  templateUrl: './image-picker.component.html',
})
export class ImagePickerComponent implements OnChanges, OnDestroy {
  /** Ảnh hiện có của project, null = chưa có. */
  @Input() currentUrl: string | null = null;
  @Input() disabled = false;
  @Input() inputId = 'image-picker';
  /** Phần trăm tải lên; null = không tải. Đủ 100 thì báo đang xử lý. */
  @Input() progress: number | null = null;
  /** Lỗi từ server hoặc từ bước lưu. */
  @Input() error = '';

  @Output() selectionChange = new EventEmitter<ImageSelection>();

  readonly file = signal<File | null>(null);
  readonly previewUrl = signal<string | null>(null);
  readonly removed = signal(false);
  readonly localError = signal<UiText | null>(null);
  /** Ảnh hiện có bị lỗi tải (đã xóa, mạng): hiện khung trống. */
  readonly broken = signal(false);

  ngOnChanges(changes: SimpleChanges) {
    // Địa chỉ ảnh đổi thì thử tải lại, không giữ trạng thái lỗi của ảnh cũ
    if (changes['currentUrl']) this.broken.set(false);
  }

  ngOnDestroy() {
    this.revoke();
  }

  onPick(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = ''; // cho phép chọn lại đúng file đó
    if (!file) return;

    if (!ACCEPTED.includes(file.type)) {
      this.localError.set({ key: 'images.wrongType' });
      return;
    }
    if (file.size === 0) {
      this.localError.set({ key: 'images.emptyFile' });
      return;
    }
    if (file.size > MAX_BYTES) {
      this.localError.set({ key: 'errors.imageTooLarge' });
      return;
    }

    this.localError.set(null);
    this.revoke();
    this.previewUrl.set(URL.createObjectURL(file));
    this.file.set(file);
    this.removed.set(false);
    this.emit();
  }

  clearFile() {
    this.revoke();
    this.file.set(null);
    this.localError.set(null);
    this.emit();
  }

  markRemove(remove: boolean) {
    this.removed.set(remove);
    this.localError.set(null);
    this.emit();
  }

  formatSize(bytes: number): string {
    return bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  private emit() {
    this.selectionChange.emit({ file: this.file(), remove: this.removed() && !this.file() });
  }

  private revoke() {
    const url = this.previewUrl();
    if (url) URL.revokeObjectURL(url);
    this.previewUrl.set(null);
  }
}
