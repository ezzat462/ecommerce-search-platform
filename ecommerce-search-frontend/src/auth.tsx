// ============================================================
// auth.tsx — إدارة تسجيل الدخول في كل التطبيق
// الفكرة: التوكن (JWT) بيعيش في HttpOnly cookie (اسمها shop_token)
// السيرفر بيحطها في الرد بتاع login/register، والمتصفح بيبعتها
// لوحده مع كل طلب (credentials: 'include' في api.ts). جافاسكريبت
// الصفحة مش بتقدر تقرا الكوكي ولا تكتبها — ده الفرق عن localStorage
// اللي كان أي كود يقدر يسرق منه التوكن.
// أول ما التطبيق يفتح بننادي GET /auth/me عشان نعرف مين المسجّل
// دلوقتي من الكوكي؛ لو رد 401 يبقى مفيش حد مسجّل.
// سلة الضيف (guestCart.ts) بتفضل في localStorage زي ما هي — دي مش
// بيانات دخول، فمفيش داعي نغيّرها.
// ============================================================

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { authApi, type User } from './api';
import { mergeGuestCartIntoServer } from './guestCart';

interface AuthState {
  user: User | null;
  // true لحد ما نعرف من /auth/me مين المسجّل — عشان الهيدر ميعرضش
  // أزرار الدخول لحظة وبعدين يقلبها لاسم المستخدم.
  loading: boolean;
  // تسجيل دخول: بيبعت للـ API والسيرفر بيحط الكوكي
  login: (email: string, password: string) => Promise<void>;
  // تسجيل حساب جديد
  register: (name: string, email: string, password: string) => Promise<void>;
  // تسجيل خروج: بينادي السيرفر يمسح الكوكي وبيمسح المستخدم من الحالة
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // استعادة الجلسة أول ما التطبيق يفتح + تنظيف بقايا النسخة القديمة
  // (التوكن والمستخدم اللي كانوا في localStorage — مبقوش مستخدمين).
  useEffect(() => {
    try {
      localStorage.removeItem('shop_token');
      localStorage.removeItem('shop_user');
    } catch {
      // لو localStorage مش متاح نكمّل عادي
    }
    authApi
      .me()
      .then((me) => setUser(me))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string) {
    const res = await authApi.login({ email, password });
    setUser(res.user);
    // لو الضيف كان حاطط حاجة في السلة قبل الدخول، بننقلها لسلته.
    void mergeGuestCartIntoServer();
  }

  async function register(name: string, email: string, password: string) {
    const res = await authApi.register({ name, email, password });
    setUser(res.user);
    // لو الضيف كان حاطط حاجة في السلة قبل التسجيل، بننقلها لسلته.
    void mergeGuestCartIntoServer();
  }

  async function logout() {
    try {
      await authApi.logout();
    } catch {
      // لو النداء فشل (الكوكي منتهية مثلا) بنمسح الحالة المحلية برضه
    }
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// Hook صغير عشان أي صفحة تقدر تعرف المستخدم الحالي بسهولة
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
