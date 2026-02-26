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

  return addSearchParams(url, isEditMode ? { [EDIT_MODE_FLAG]: 1 } : {});
}

export function getDomainUrl(domain: string) {
  return `${window.location.protocol}//${domain}`;
}

export function getTemplateUrl(id: string) {
  return `${window.location.protocol}//page-tmpl-${id}.ksjz.store`;
}
