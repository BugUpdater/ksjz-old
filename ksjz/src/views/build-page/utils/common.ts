import dayjs from 'dayjs';
import type { PageType, TmplConfig, PageConfig } from '@build-page/types';

export const isDev = process.env.NODE_ENV === 'development';

// dev edit-page
export const devPageId = getPageId(import.meta.env.VITE_LOCAL_TEST_PAGE);
export const devEditPagePath = `/build-page/edit-page?id=${devPageId}`;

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
 * 阻止冒泡
 */
export function makeStopPropagation<T = HTMLElement>(
  handler: React.MouseEventHandler<T>,
) {
  const wrappedHandler: React.MouseEventHandler<T> = (event) => {
    event.stopPropagation();
    handler(event);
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

export const formatTimestamp = (timestamp: number) => {
  return dayjs(timestamp).format('YYYY-MM-DD HH:mm');
};
