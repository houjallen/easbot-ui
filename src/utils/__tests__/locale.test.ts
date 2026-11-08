/**
 * 语言环境工具测试（`utils/locale.ts`）。
 *
 * 契约要点：
 * 1. **cookie key = storage key**（`LOCALE_COOKIE_NAME === LOCALE_STORAGE_KEY`）；
 * 2. `getLocaleOnClient` 四层解析链：Cookie → localStorage → 浏览器语言 → 默认；
 * 3. `setLocaleOnClient` cookie + localStorage 双写（同 key）；
 * 4. `resolveLocale` 浏览器语言宽松归一（大小写 / 前缀容错）。
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_LOCALE, getLocaleOnClient, isSupportedLocale, LOCALE_COOKIE_NAME, LOCALE_STORAGE_KEY, resolveLocale, setLocaleOnClient, SUPPORTED_LOCALES } from '../locale';

describe('locale · 常量契约', () => {
  it('cookie 名与 storage key 一致（「cookie key = storage key」约定）', () => {
    expect(LOCALE_COOKIE_NAME).toBe(LOCALE_STORAGE_KEY);
    expect(LOCALE_STORAGE_KEY).toBe('eas-ui-locale');
  });

  it('SUPPORTED_LOCALES 只包含 zh-CN / en-US，DEFAULT_LOCALE 是其成员', () => {
    expect(SUPPORTED_LOCALES).toEqual(['zh-CN', 'en-US']);
    expect(SUPPORTED_LOCALES).toContain(DEFAULT_LOCALE);
    expect(isSupportedLocale('zh-CN')).toBe(true);
    expect(isSupportedLocale('fr-FR')).toBe(false);
  });
});

describe('locale · resolveLocale（浏览器语言宽松归一）', () => {
  it.each([
    ['zh-CN', 'zh-CN'],
    ['zh', 'zh-CN'],
    ['zh-TW', 'zh-CN'],
    ['ZH-CN', 'zh-CN'],
    ['en', 'en-US'],
    ['en-GB', 'en-US'],
    ['en-US', 'en-US'],
  ])('%j → %j（前缀 / 大小写容错）', (input, expected) => {
    expect(resolveLocale(input)).toBe(expected);
  });

  it('空值与不支持的语言走默认', () => {
    expect(resolveLocale(undefined)).toBe(DEFAULT_LOCALE);
    expect(resolveLocale('fr-FR')).toBe(DEFAULT_LOCALE);
  });
});

describe('locale · getLocaleOnClient 四层解析链', () => {
  /** 覆写 navigator 语言（jsdom 的 navigator.language 是原型 getter，spyOn 支持） */
  const stubNavigatorLanguage = (language: string) => {
    vi.spyOn(window.navigator, 'language', 'get').mockReturnValue(language);
  };

  afterEach(() => {
    vi.restoreAllMocks();
    // 清 storage 与 cookie（max-age=0 立即过期）
    try {
      window.localStorage.removeItem(LOCALE_STORAGE_KEY);
    } catch {
      // 忽略
    }
    document.cookie = `${LOCALE_COOKIE_NAME}=; path=/; max-age=0`;
  });

  it('cookie 优先于 localStorage', () => {
    document.cookie = `${LOCALE_COOKIE_NAME}=en-US; path=/`;
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'zh-CN');
    expect(getLocaleOnClient()).toBe('en-US');
  });

  it('无 cookie 时读 localStorage（此前漏掉的层 —— 用户本地偏好不被浏览器推断覆盖）', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en-US');
    stubNavigatorLanguage('zh-CN'); // 浏览器语言与 storage 不一致 → storage 必须赢
    expect(getLocaleOnClient()).toBe('en-US');
  });

  it('各层非法值视为未命中继续下一层（脏 cookie → storage 兜住）', () => {
    document.cookie = `${LOCALE_COOKIE_NAME}=fr-FR; path=/`;
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'zh-CN');
    expect(getLocaleOnClient()).toBe('zh-CN');
  });

  it('无任何持久化时按浏览器语言推断', () => {
    stubNavigatorLanguage('zh-TW');
    expect(getLocaleOnClient()).toBe('zh-CN');
  });

  it('全无 → 默认语言', () => {
    stubNavigatorLanguage('ja-JP');
    expect(getLocaleOnClient()).toBe(DEFAULT_LOCALE);
  });
});

describe('locale · setLocaleOnClient 双写', () => {
  afterEach(() => {
    try {
      window.localStorage.removeItem(LOCALE_STORAGE_KEY);
    } catch {
      // 忽略
    }
    document.cookie = `${LOCALE_COOKIE_NAME}=; path=/; max-age=0`;
  });

  it('cookie 与 localStorage 同 key 双写（reloadPage=false 不触发刷新）', () => {
    setLocaleOnClient('en-US', false);
    expect(document.cookie).toContain(`${LOCALE_COOKIE_NAME}=en-US`);
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en-US');
  });

  it('写入后 getLocaleOnClient 能立即读回（往返一致）', () => {
    setLocaleOnClient('zh-CN', false);
    expect(getLocaleOnClient()).toBe('zh-CN');
  });
});
