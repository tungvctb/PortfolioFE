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
  afterNextRender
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

  @ViewChild('panel') private panel?: ElementRef<HTMLElement>;
  private returnFocusTo: Element | null = null;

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
      ModalComponent.opened.push(this);
      // Chờ vẽ xong mới có nội dung modal để nhận focus
      afterNextRender(() => {
        ModalComponent.lockBackground();
        this.focusPanel();
      }, { injector: this.injector });
    } else {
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

  /** Giữ Tab quay vòng trong modal trên cùng: ở cuối thì về đầu, Shift+Tab ở đầu thì về cuối. */
  onTab(event: Event) {
    const e = event as KeyboardEvent;
    const panel = this.panel?.nativeElement;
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

  onBackdropClick(event: MouseEvent) {
    if (!this.isFullscreen) {
      this.close.emit();
    }
  }

  onContentClick(event: MouseEvent) {
    event.stopPropagation();
  }

 @HostListener('document:keydown.escape')
  onEscape() {
    if (this.isOpen) {
      this.close.emit();
    }
  }
}
