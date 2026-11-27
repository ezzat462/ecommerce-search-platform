// ============================================================
// i18n.tsx — اللغة الحالية + زر التبديل (نفس فكرة auth.tsx)
// - اللغة الافتراضية إنجليزي، والاختيار بيتحفظ في localStorage
//   (مفتاح shop_lang) عشان يفضل زي ما هو بعد الـ reload.
// - كل ما اللغة تتغير بنحدّث dir و lang على <html> نفسه،
//   فالاتجاه بيقلب RTL/LTR والتنسيق بيتبعه (الـ CSS بيستخدم
//   خواص منطقية زي margin-inline-start و text-align: start).
// - أي صفحة بتستخدم useLanguage() عشان تجيب t() واللغة الحالية.
// ============================================================

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_LANG,
  LANG_STORAGE_KEY,
  translate,
  type Lang,
} from './i18n';

interface LanguageState {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  // دالة الترجمة: t('nav.home') أو t('shop.added', { name: '...' })
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageState | null>(null);

// بنقرا اللغة المحفوظة أول ما التطبيق يفتح، ولو مفيش نبدأ بالإنجليزي
function loadLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {
    // لو localStorage مش متاح، نكمّل بالافتراضي
  }
  return DEFAULT_LANG;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(loadLang);

  // كل ما اللغة تتغير: الاتجاه + لغة الصفحة + العنوان + الحفظ
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = translate(lang, 'app.title');
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // تجاهل أخطاء الحفظ — اللغة هتفضل شغالة في الجلسة دي
    }
  }, [lang]);

  const setLang = useCallback((next: Lang) => setLangState(next), []);
  const toggleLang = useCallback(
    () => setLangState((prev) => (prev === 'ar' ? 'en' : 'ar')),
    [],
  );
  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) =>
      translate(lang, key, vars),
    [lang],
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

// Hook عشان أي صفحة تقدر تجيب اللغة ودالة الترجمة بسهولة
export function useLanguage(): LanguageState {
  const ctx = useContext(LanguageContext);
  if (!ctx)
    throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
