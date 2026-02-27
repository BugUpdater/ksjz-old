import { isDev } from './common';
import { EDIT_MODE_FLAG } from './const';

export function toAbsoluteUrl(url: string, baseUrl?: string): string {
  if (!url) {
    return '';
  }

  if (url.startsWith('http')) {
    return url;
  }
  if (url.startsWith('//')) {
    return `${window.location.protocol}${url}`;
  }
  if (isBlobUrl(url)) {
    return url;
  }
  return new URL(
    url,
    baseUrl ? toAbsoluteUrl(baseUrl) : window.location.href,
  ).toString();
}

export function isBlobUrl(url: string) {
  return !!(url && url.startsWith('blob:'));
}

/**
 * Adds or updates search parameters in the given URL.
 */
export function addSearchParams(
  url: string,
  params: Record<string, string | number | boolean>,
): string {
  const urlObj = new URL(url, window.location.href);

  Object.entries(params).forEach(([key, value]) => {
    // URLSearchParams requires strings, so we convert values to String
    urlObj.searchParams.set(key, String(value));
  });

  return urlObj.toString();
}

interface GetPageUrlOptions {
  isEditMode?: boolean;
  isProd?: boolean;
}

export function getPageUrl(id: string, options: GetPageUrlOptions = {}) {
  const { isEditMode = false, isProd = false } = options;
  const url =
    isDev && !isProd
      ? import.meta.env.VITE_LOCAL_TEST_PAGE
      : `${window.location.protocol}//page-${id}.ksjz.store`;

  // 编辑场景下添加时间戳参数，强制预览页面每次都能拿到最新的资源，避免浏览器缓存
  return addSearchParams(
    url,
    isEditMode ? { [EDIT_MODE_FLAG]: 1, _t: Date.now() } : {},
  );
}

export function getDomainUrl(domain: string) {
  return `${window.location.protocol}//${domain}`;
}

export function getTemplateUrl(id: string) {
  return `${window.location.protocol}//page-tmpl-${id}.ksjz.store`;
}

/**
 * Converts a Blob URL to a Base64 data string (data URL).
 * @param blobUrl The URL created by URL.createObjectURL().
 * @returns A promise that resolves with the Base64 data URL.
 */
export async function blobUrlToBase64(blobUrl: string): Promise<string> {
  // 1. Fetch the blob data from the object URL
  const response = await fetch(blobUrl);
  const blob = await response.blob();

  // 2. Use FileReader to convert the Blob to a Data URL (which contains Base64)
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      resolve(reader.result as string); // result is the data URL (e.g., data:image/png;base64,...)
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
