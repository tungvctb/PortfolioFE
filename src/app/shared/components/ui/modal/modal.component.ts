import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Injector,
  Input,
  Output,
  ViewChild,
  afterNextRender,
  signal
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-modal',
  imports: [
    CommonModule,
    TranslatePipe,
  ],
  templateUrl: './modal.component.html',
  styles: ``
})
export class ModalComponent {

  /** Các modal đang mở, cái mở sau cùng nằm trên. */
  private static readonly opened: ModalComponent[] = [];
  /** Các phần tử nền đang bị khóa. */
  private static locked: Element[] = [];

  @Input() isOpen = false;
  @Output() close = new EventEmitter<void>();
  @Input() className = '';
  @Input() showCloseButton = true;
  @Input() isFullscreen = false;
  /**
   * Form trong modal có thay đổi chưa lưu: bấm nền, Esc hay nút đóng thì hỏi lại trước khi đóng.
   * Nên truyền hàm (vd. signal computed) để lúc đóng đọc được giá trị mới nhất, không chờ change detection.
   */
  @Input() dirty: boolean | (() => boolean) = false;

  @ViewChild('panel') private panel?: ElementRef<HTMLElement>;
  @ViewChild('confirmBox') private confirmBox?: ElementRef<HTMLElement>;
  private returnFocusTo: Element | null = null;

  /** Đang hiện hộp hỏi có bỏ thay đổi không. */
  readonly confirming = signal(false);
  private confirmReturnFocusTo: Element | null = null;
  /** Ô nhập được focus sau cùng trong modal, để "Sửa tiếp" trả focus về đúng ô đang gõ. */
  private lastField: HTMLElement | null = null;

  constructor(private el: ElementRef<HTMLElement>, private injector: Injector) {}

  ngOnChanges() {
    this.setOpened(this.isOpen);
  }

  ngOnDestroy() {
    this.setOpened(false);
  }

  private setOpened(open: boolean) {
    const index = ModalComponent.opened.indexOf(this);
    if (open === index >= 0) return;

    if (open) {
      this.returnFocusTo = document.activeElement;
      this.lastField = null;
      ModalComponent.opened.push(this);
      // Chờ vẽ xong mới có nội dung modal để nhận focus
      afterNextRender(() => {
        ModalComponent.lockBackground();
        this.focusPanel();
      }, { injector: this.injector });
    } else {
      this.confirming.set(false);
      this.confirmReturnFocusTo = null;
      this.lastField = null;
      ModalComponent.opened.splice(index, 1);
      ModalComponent.lockBackground();
      this.restoreFocus();
    }
  }

  /** Khóa mọi thứ ngoài modal trên cùng bằng inert: không bấm, không Tab tới được. */
  private static lockBackground() {
    ModalComponent.locked.forEach((el) => el.removeAttribute('inert'));
    ModalComponent.locked = [];

    const top = ModalComponent.opened.at(-1);
    document.body.style.overflow = top ? 'hidden' : 'unset';

    let node: Element | null = top?.el.nativeElement ?? null;
    while (node && node !== document.body) {
      const parent: Element | null = node.parentElement;
      for (const sibling of Array.from(parent?.children ?? [])) {
        if (sibling === node || sibling.hasAttribute('inert')) continue;
        sibling.setAttribute('inert', '');
        ModalComponent.locked.push(sibling);
      }
      node = parent;
    }
  }

  /** Nội dung modal đã tự nhận focus thì giữ nguyên. */
  private focusPanel() {
    const panel = this.panel?.nativeElement;
    if (panel && !panel.contains(document.activeElement)) panel.focus();
  }

  /** Trả focus về nút đã mở modal, trừ khi focus đã chuyển đi nơi khác. */
  private restoreFocus() {
    const target = this.returnFocusTo;
    this.returnFocusTo = null;
    setTimeout(() => {
      if (document.activeElement !== document.body || ModalComponent.opened.length) return;
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    });
  }

  /**
   * Yêu cầu đóng: form đã sửa thì hỏi lại, chưa sửa thì đóng ngay.
   * Nút Hủy của form cũng nên gọi hàm này (qua biến template) để được hỏi như nút đóng.
   */
  requestClose() {
    if (!this.isOpen || this.confirming()) return;
    const dirty = typeof this.dirty === 'function' ? this.dirty() : this.dirty;
    if (!dirty) {
      this.close.emit();
      return;
    }
    // Về ô đang gõ sau cùng; chưa có ô nào thì về nút vừa bấm (X, Hủy)
    const panel = this.panel?.nativeElement;
    const active = document.activeElement;
    this.confirmReturnFocusTo =
      this.lastField?.isConnected && panel?.contains(this.lastField) ? this.lastField
        : active !== panel && panel?.contains(active) ? active : null;
    this.confirming.set(true);
    // Chờ vẽ xong hộp hỏi rồi mới đưa focus vào nút an toàn (ở lại sửa tiếp)
    afterNextRender(() => {
      this.confirmBox?.nativeElement.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    }, { injector: this.injector });
  }

  /** Ở lại sửa tiếp: tắt hộp hỏi, trả focus về ô đang sửa. */
  keepEditing() {
    if (!this.confirming()) return;
    const target = this.confirmReturnFocusTo;
    this.confirmReturnFocusTo = null;
    this.confirming.set(false);
    // Chờ bỏ inert khỏi nội dung modal rồi mới focus lại được
    afterNextRender(() => {
      const panel = this.panel?.nativeElement;
      if (target instanceof HTMLElement && panel?.contains(target)) target.focus({ preventScroll: true });
      else panel?.focus();
    }, { injector: this.injector });
  }

  /** Bỏ thay đổi và đóng. Focus trả về nút đã mở modal như khi đóng bình thường. */
  discardChanges() {
    this.confirming.set(false);
    this.confirmReturnFocusTo = null;
    this.close.emit();
  }

  /** Giữ Tab quay vòng trong modal trên cùng (hoặc trong hộp hỏi nếu đang hiện): ở cuối thì về đầu, Shift+Tab ở đầu thì về cuối. */
  onTab(event: Event) {
    const e = event as KeyboardEvent;
    const panel = (this.confirming() ? this.confirmBox : this.panel)?.nativeElement;
    if (!panel || ModalComponent.opened.at(-1) !== this) return;

    const items = Array.from(
      panel.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => !el.hasAttribute('disabled') && el.tabIndex >= 0 && el.getClientRects().length > 0);
    if (!items.length) {
      e.preventDefault();
      panel.focus();
      return;
    }

    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === panel || !panel.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !panel.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  }

  /** Ghi lại ô nhập vừa nhận focus (không đọc activeElement lúc đóng: bấm chuột đã làm ô mất focus). */
  onFocusIn(event: FocusEvent) {
    const el = event.target;
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement
      || (el instanceof HTMLElement && el.isContentEditable)) {
      this.lastField = el;
    }
  }

  onBackdropClick(event: MouseEvent) {
    if (!this.isFullscreen) {
      this.requestClose();
    }
  }

  onContentClick(event: MouseEvent) {
    event.stopPropagation();
  }

  @HostListener('document:keydown.escape', ['$event'])
  onEscape(event: Event) {
    // Đang ghép chữ (gõ tiếng Việt, IME) thì Esc là của bộ gõ
    if ((event as KeyboardEvent).isComposing) return;
    // Chỉ modal trên cùng nhận Esc; đang hỏi thì Esc = ở lại sửa tiếp
    if (!this.isOpen || ModalComponent.opened.at(-1) !== this) return;
    if (this.confirming()) this.keepEditing();
    else this.requestClose();
  }
}
