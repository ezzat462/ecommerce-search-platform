// ============================================================
// auth.tsx — إدارة تسجيل الدخول في كل التطبيق
// الفكرة: التوكن (JWT) بيتخزّن في localStorage عشان يفضل موجود
// حتى لو المستخدم قفل المتصفح وفتحه تاني. كل طلب محمي بيقرا
// التوكن من هنا ويحطه في Header عن طريق apiFetch.
// ملحوظة أمان للمذاكرة: localStorage بسيط ومناسب لمشروع تعليمي،
// لكن في مشروع حقيقي يفضّل httpOnly cookie.
// ============================================================

import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { authApi, type User } from './api';
import { mergeGuestCartIntoServer } from './guestCart';

interface AuthState {
  user: User | null;
  token: string | null;
  // تسجيل دخول: بيبعت للـ API وبيحفظ التوكن والمستخدم
  login: (email: string, password: string) => Promise<void>;
  // تسجيل حساب جديد
  register: (name: string, email: string, password: string) => Promise<void>;
  // تسجيل خروج: بيمسح التوكن من localStorage
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

// بنقرا المستخدم المحفوظ من localStorage أول ما التطبيق يفتح
function loadUser(): User | null {
  try {
    const raw = localStorage.getItem('shop_user');
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(loadUser);
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem('shop_token'),
  );

  function saveSession(user: User, token: string) {
    localStorage.setItem('shop_token', token);
    localStorage.setItem('shop_user', JSON.stringify(user));
    setToken(token);
    setUser(user);
  }

  async function login(email: string, password: string) {
    const res = await authApi.login({ email, password });
    saveSession(res.user, res.accessToken);
    // لو الضيف كان حاطط حاجة في السلة قبل الدخول، بننقلها لسلته.
    void mergeGuestCartIntoServer();
  }

  async function register(name: string, email: string, password: string) {
    const res = await authApi.register({ name, email, password });
    saveSession(res.user, res.accessToken);
    // لو الضيف كان حاطط حاجة في السلة قبل التسجيل، بننقلها لسلته.
    void mergeGuestCartIntoServer();
  }

  function logout() {
    localStorage.removeItem('shop_token');
    localStorage.removeItem('shop_user');
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout }}>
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
