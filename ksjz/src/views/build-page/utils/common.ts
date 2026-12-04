import dayjs from 'dayjs';
import type { PageType, TmplConfig, PageConfig } from '@build-page/types';

export const isLocalDev = process.env.NODE_ENV === 'development';
export const isLocalBackend = import.meta.env.VITE_BACKEND_TYPE === 'local';

export function getPageId(url: string = window.location.href) {
  const urlObj = new URL(url || '', window.location.href);
  const [, idFromDomain] = /^page-([^.]+)/.exec(urlObj.hostname) || [];
  const idFromQuery = urlObj.searchParams.get('id');
  return idFromDomain || idFromQuery || '';
}

export function getMapKeyByValue<K, V>(map: Map<K, V>, searchValue: V) {
  for (const [key, value] of map) {
    if (value === searchValue) return key;
  }
}

/**
 * 生成随机字符串
 */
export const getRandomString = (length = 5) =>
  Math.random().toString(36).substring(2).slice(0, length);

/**
 * 类型更准确的 Object.entries
 */
export function objectEntries<T extends Record<PropertyKey, unknown>>(
  o: T,
): [keyof T, T[keyof T]][] {
  return Object.entries(o) as [keyof T, T[keyof T]][];
}

/**
 * 阻止冒泡
 */
export function makeStopPropagation<T = HTMLElement>(
  handler?: React.MouseEventHandler<T>,
) {
  const wrappedHandler: React.MouseEventHandler<T> = (event) => {
    event.stopPropagation();
    handler?.(event);
  };
  return wrappedHandler;
}

export function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function injectCSS(
  styleId: string,
  css: string,
  doc: Document = document,
) {
  const existStyle = doc.getElementById(styleId);
  if (existStyle) {
    return;
  }

  const style = doc.createElement('style');
  style.id = styleId;
  style.textContent = css;
  doc.head.appendChild(style);
}

export const copyToClipboard = async (text: string) => {
  // Try modern API first
  if (navigator.clipboard?.writeText) {
    try {
      // navigator.clipboard requires HTTPS or localhost
      await navigator.clipboard.writeText(text);
      return true;

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (err) {
      /* empty */
    }
  }

  // Fallback to execCommand
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();

  try {
    const success = document.execCommand('copy');
    document.body.removeChild(textarea);
    return success;
  } catch (err) {
    console.log('copyToClipboard document.execCommand err:', err);
    document.body.removeChild(textarea);
    return false;
  }
};

export function addDisplayName(
  funcComponent: (...args: any[]) => React.ReactNode,
  name: string,
) {
  const comp = funcComponent as unknown as { displayName: string };
  comp.displayName = name;
}

export function getRenderDataFromConfig(
  pageType: PageType,
  tmplConfig: TmplConfig,
  pageConfig: PageConfig,
) {
  if (pageType === 'tmpl' && tmplConfig) {
    return tmplConfig.data || {};
  }
  return pageConfig.data || {};
}

export function isPageModule(moduleKey: string) {
  return moduleKey.includes('__');
}

export function isTextElId(tmplElId: string) {
  const [type] = tmplElId.split('-');
  return type === 'txt';
}

export const formatTimestamp = (timestamp: number) => {
  return dayjs(timestamp).format('YYYY-MM-DD HH:mm');
};

/**
 * 提取对象中的某个key (取值并删除key)
 */
export const extractKey = (obj: Record<PropertyKey, any>, key: PropertyKey) => {
  const value = obj[key];
  delete obj[key];
  return value;
};

interface RecurseConvertObjectOptions {
  convertCase: (
    key: string,
    value: any,
    obj: Record<PropertyKey, any>,
  ) => boolean;
  keyConverter?: (
    key: string,
    value: any,
    obj: Record<PropertyKey, any>,
  ) => string | Promise<string>;
  valueConverter?: (
    value: any,
    key: string,
    obj: Record<PropertyKey, any>,
    newKey: string,
  ) => any | Promise<any>;
  /** 新key已存在时，是否覆盖，默认 true */
  overrideExistKey?: boolean;
  // 以下4个参数可以传入空数组变量，以便外部获取转换结果
  beforeKeys?: string[];
  afterKeys?: string[];
  beforeValues?: any[];
  afterValues?: any[];
}

/**
 * 通用的递归转换对象数据方法
 * 
 * @example
 * // Rename all keys named "url" to "src", and resolve relative URLs to absolute
  recurseConvertObject(data, {
    convertCase: (key) => key === 'url',
    keyConverter: () => 'src',
    valueConverter: (val) => resolveUrl(val),
  });
 */
export async function recurseConvertObject(
  obj: any,
  options: RecurseConvertObjectOptions,
  _key: string = '',
  _obj: Record<PropertyKey, any> = {},
  _newKey: string = '',
): Promise<any> {
  const {
    convertCase,
    keyConverter,
    valueConverter,
    beforeKeys = [],
    afterKeys = [],
    beforeValues = [],
    afterValues = [],
    overrideExistKey = true,
  } = options;
  // convertCase 可能针对 object类型的 value，所以要放在 下面的 object递归判断前面
  if (valueConverter && convertCase(_key, obj, _obj)) {
    const newValue = await valueConverter(obj, _key, _obj, _newKey);
    afterValues.push(newValue);
    beforeValues.push(obj);
    return newValue;
  }

  if (typeof obj === 'object' && obj !== null) {
    for (const key in obj) {
      // 转换过程中可能删除key，已删除的跳过遍历防止重新生成
      if (!Object.hasOwn(obj, key)) {
        continue;
      }

      const value = obj[key];

      let newKey = '';
      if (keyConverter && convertCase(key, value, obj)) {
        newKey = await keyConverter(key, value, obj);
        afterKeys.push(newKey);
        beforeKeys.push(key);
        delete obj[key];
      }

      // 新key已存在时，可配置是否覆盖
      if (newKey && Object.hasOwn(obj, newKey) && !overrideExistKey) {
        continue;
      }

      obj[newKey || key] = await recurseConvertObject(
        value,
        options,
        key,
        obj,
        newKey,
      );
    }
    return obj;
  }

  return obj;
}
