import { DestroyRef, Injector, afterNextRender } from '@angular/core';

/**
 * Focus sau khi Angular vẽ xong, để ô đã có dòng lỗi, aria-invalid và nút đã mở khóa lúc nhận focus.
 * Người dùng đã rời trang trong lúc chờ API thì bỏ qua: afterNextRender ném lỗi khi component đã bị hủy.
 */
export function focusAfterRender(injector: Injector, find: () => HTMLElement | null | undefined) {
  if (injector.get(DestroyRef).destroyed) return;
  afterNextRender(() => find()?.focus(), { injector });
}

/**
 * Trả focus về nút gửi sau khi API báo lỗi: nút bị khóa lúc đang gửi nên focus rơi về body.
 * Focus đang ở chỗ khác (gửi bằng Enter trong ô, người dùng đã chuyển đi) thì giữ nguyên.
 */
export function restoreSubmitFocus(injector: Injector, form: () => HTMLElement | undefined) {
  focusAfterRender(injector, () => {
    const active = document.activeElement;
    return !active || active === document.body
      ? form()?.querySelector<HTMLElement>('button[type="submit"]')
      : null;
  });
}
