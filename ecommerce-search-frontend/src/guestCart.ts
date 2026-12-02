// ============================================================
// guestCart.ts — سلة الضيف (من غير تسجيل دخول)
// الفكرة: الضيف يقدر يضيف للسلة ويغيّر الكميات من غير ما يتسجّل،
// والسلة بتتحفظ في localStorage (مفتاح shop_guest_cart) عشان تفضل
// موجودة بعد الـ reload. أول ما الضيف يسجّل دخول، العناصر دي
// بتتنقل لسلة حسابه على السيرفر (POST لكل عنصر) وبتتمسح من هنا.
// كل تغيير بيبعت حدث 'guest-cart-changed' عشان الهيدر يحدّث عدّاد
// السلة فورا من غير reload.
// ============================================================

import { cartApi } from './api';

export interface GuestCartItem {
  productId: string;
  quantity: number;
}

export const GUEST_CART_KEY = 'shop_guest_cart';
export const GUEST_CART_CHANGED_EVENT = 'guest-cart-changed';
export const SERVER_CART_CHANGED_EVENT = 'server-cart-changed';

// بنقرا سلة الضيف من localStorage — لو البيانات بايظة بنرجّع فاضية.
export function getGuestCart(): GuestCartItem[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (it): it is GuestCartItem =>
          !!it &&
          typeof (it as GuestCartItem).productId === 'string' &&
          Number((it as GuestCartItem).quantity) > 0,
      )
      .map((it) => ({ productId: it.productId, quantity: Math.floor(it.quantity) }));
  } catch {
    return [];
  }
}

function saveGuestCart(items: GuestCartItem[]) {
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    // تجاهل أخطاء الحفظ — السلة هتفضل شغالة في الجلسة دي
  }
  window.dispatchEvent(new Event(GUEST_CART_CHANGED_EVENT));
}

/** عدد القطع الكلي في سلة الضيف (لعدّاد الهيدر). */
export function guestCartCount(): number {
  return getGuestCart().reduce((sum, it) => sum + it.quantity, 0);
}

// إضافة منتج لسلة الضيف — لو موجود بنزوّد الكمية.
export function addGuestItem(productId: string, quantity = 1) {
  const items = getGuestCart();
  const existing = items.find((it) => it.productId === productId);
  if (existing) {
    existing.quantity += quantity;
  } else {
    items.push({ productId, quantity });
  }
  saveGuestCart(items);
}

// تغيير كمية منتج في سلة الضيف (كمية 0 = حذف).
export function updateGuestQty(productId: string, quantity: number) {
  let items = getGuestCart();
  if (quantity < 1) {
    items = items.filter((it) => it.productId !== productId);
  } else {
    const existing = items.find((it) => it.productId === productId);
    if (existing) existing.quantity = quantity;
  }
  saveGuestCart(items);
}

// حذف منتج من سلة الضيف.
export function removeGuestItem(productId: string) {
  saveGuestCart(getGuestCart().filter((it) => it.productId !== productId));
}

// تفريغ سلة الضيف.
export function clearGuestCart() {
  saveGuestCart([]);
}

/**
 * نقل سلة الضيف لسلة السيرفر بعد تسجيل الدخول: POST لكل عنصر،
 * وبعدين مسح localStorage. لو السلة فاضية مبيعملش حاجة.
 */
export async function mergeGuestCartIntoServer(): Promise<void> {
  const items = getGuestCart();
  if (items.length === 0) return;
  for (const item of items) {
    try {
      await cartApi.add(item.productId, item.quantity);
    } catch {
      // لو منتج خلص من المخزون أو اتحذف بنكمّل باقي العناصر
    }
  }
  clearGuestCart();
  window.dispatchEvent(new Event(SERVER_CART_CHANGED_EVENT));
}
