/**
 * 语言环境基础配置
 *
 * @description
 * 由 `hxsoft-js-framework/repository/i18n` 移植而来，
 * 去除 `i18next` / `react-i18next` / `js-cookie` 依赖 ——
 * 组件库只需要「当前是什么语言」与「切换语言」两项能力。
 */

/** 支持的语言标识 */
export const SUPPORTED_LOCALES = ['zh-CN', 'en-US'] as const;

/** 语言类型 */
export type Locale = (typeof SUPPORTED_LOCALES)[number];

/** 默认语言 */
export const DEFAULT_LOCALE: Locale = 'zh-CN';

/**
 * 语言持久化 key（localStorage）—— **本文件是真值源**。
 *
 * @description
 * `LocaleProvider`（providers 层）与本工具共用此 key，不各自定义 ——
 * 否则同一份语言偏好会出现两个存储值。
 * 消费方（如 @easbot/web）也从包根 re-export 此常量，不再另造 key。
 */
export const LOCALE_STORAGE_KEY = 'eas-ui-locale';

/**
 * 语言环境 Cookie 名 —— **与 `LOCALE_STORAGE_KEY` 一致**（「cookie key = storage key」约定）。
 *
 * @description
 * cookie 供服务端（网关 / SSR）读取语言（localStorage 服务端不可见），
 * 与 storage 统一 key 后双写语义一致、便于排查。
 * ⚠️ 变更此值属于破坏性变更 —— 已下发的旧 cookie 失效后回落浏览器推断。
 */
export const LOCALE_COOKIE_NAME = LOCALE_STORAGE_KEY;

/**
 * 语言 → 文案表 key 的映射
 *
 * @description
 * 语言项的**显示名**走 i18n 文案表（`locale` 域），以便消费方覆盖；
 * 本表只负责「哪个语言对应哪个 key」。
 *
 * ⚠️ 新增语言时**必须**同步：`SUPPORTED_LOCALES` + 本表 + `locale` 域文案表。
 */
export const LOCALE_MESSAGE_KEYS: Record<Locale, 'zhCN' | 'enUS'> = {
  'zh-CN': 'zhCN',
  'en-US': 'enUS',
};

/**
 * 判断字符串是否为受支持的语言
 *
 * @param locale 待判断的语言标识
 * @returns 是否受支持
 */
export function isSupportedLocale(locale: string): locale is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(locale);
}

/**
 * 从浏览器语言推断最匹配的语言
 *
 * @param navigatorLanguage 浏览器语言（如 `zh-CN`）
 * @returns 受支持的语言标识
 */
export function resolveLocale(navigatorLanguage?: string): Locale {
  if (!navigatorLanguage) return DEFAULT_LOCALE;

  if (isSupportedLocale(navigatorLanguage)) return navigatorLanguage;

  // `zh` / `zh-TW` → `zh-CN`；`en` / `en-GB` → `en-US`
  const short = navigatorLanguage.split('-')[0];
  if (short === 'zh') return 'zh-CN';
  if (short === 'en') return 'en-US';

  return DEFAULT_LOCALE;
}

/**
 * 读取客户端当前语言
 *
 * @description
 * 读取顺序：**Cookie → localStorage（`LOCALE_STORAGE_KEY`）→ 浏览器语言 → 默认语言**。
 * 此前漏读 localStorage —— 用户在本客户端切换过的偏好会被浏览器推断覆盖，本层补齐。
 * 非浏览器环境（SSR）直接返回默认语言。
 *
 * @returns 当前语言标识
 */
export function getLocaleOnClient(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;

  // ① Cookie（服务端写入 / setLocaleOnClient 写入；值按 encodeURIComponent 解码）
  try {
    const fromCookie = document.cookie
      .split('; ')
      .find((row) => row.startsWith(`${LOCALE_COOKIE_NAME}=`))
      ?.split('=');
    if (fromCookie && fromCookie.length >= 2) {
      const value = decodeURIComponent(fromCookie.slice(1).join('='));
      if (isSupportedLocale(value)) return value;
    }
  } catch {
    // Cookie 被禁用时忽略，走下面的回退逻辑
  }

  // ② localStorage（本客户端的持久化偏好 —— LocaleProvider.persistLocale / setLocaleOnClient 写入）
  try {
    const fromStorage = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (fromStorage && isSupportedLocale(fromStorage)) return fromStorage;
  } catch {
    // localStorage 被禁用时忽略，走下面的回退逻辑
  }

  // ③ 浏览器语言推断
  const navigatorLanguage = typeof navigator === 'undefined' ? undefined : navigator.language;
  return resolveLocale(navigatorLanguage);
}

/**
 * 设置客户端语言
 *
 * @description
 * **cookie + localStorage 双写**（同一 key，见 `LOCALE_COOKIE_NAME`）——
 * cookie 给服务端、storage 给客户端刷新恢复，语义一致。
 *
 * @param locale 目标语言
 * @param reloadPage 是否刷新页面（默认 `true`）
 */
export function setLocaleOnClient(locale: Locale, reloadPage = true): void {
  if (typeof window !== 'undefined') {
    // localStorage（与 LocaleProvider.persistLocale 同 key 同值 —— 幂等）
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // localStorage 被禁用时忽略 —— 仍可通过 Provider 上下文切换
    }
    try {
      // biome-ignore lint/suspicious/noDocumentCookie: 语言偏好需跨会话保持，cookie 是消费方服务端读取语言的标准载体；写入失败已被 try/catch 兜底
      document.cookie = `${LOCALE_COOKIE_NAME}=${encodeURIComponent(locale)}; path=/; max-age=31536000`;
    } catch {
      // Cookie 被禁用时忽略 —— 仍可通过 Provider 上下文切换
    }
  }

  if (reloadPage && typeof globalThis.location !== 'undefined') {
    globalThis.location.reload();
  }
}
