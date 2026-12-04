import { isLocalBackend } from './common';
import { EDIT_MODE_FLAG } from './const';
import pagePortMap from 'virtual:page-port-map';
import tmplPortMap from 'virtual:tmpl-port-map';

export function toAbsoluteUrl(url: string, baseUrl?: string): string {
  if (!url || typeof url !== 'string') {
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
  return typeof url === 'string' && url.startsWith('blob:');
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
}

export function getPageUrl(id: string, options: GetPageUrlOptions = {}) {
  const { isEditMode = false } = options;
  // const localPort = __PAGE_PORT_MAP__[id] || 5380;
  const localPort = pagePortMap[id] || 5380;
  const url = isLocalBackend
    ? `http://localhost:${localPort}`
    : `https://page-${id}.ksjz.store`;

  // 编辑场景下添加时间戳参数，强制预览页面每次都能拿到最新的资源，避免浏览器缓存
  return addSearchParams(
    url,
    isEditMode ? { [EDIT_MODE_FLAG]: 1, _t: Date.now() } : {},
  );
}

export function getTemplateUrl(id: string) {
  const localPort = tmplPortMap[id] || 5480;
  return isLocalBackend
    ? `http://localhost:${localPort}`
    : `https://page-tmpl-${id}.ksjz.store`;
}

export function blobToFile(blob: Blob, fileName = 'file'): File {
  return new File([blob], fileName, {
    type: blob.type,
    // lastModified 不传默认 Date.now()，这里设置多余，保持默认行为即可
    // lastModified: Date.now(),
  });
}

/**
 * Use FileReader to convert the Blob or File data to a Data URL (which contains Base64)
 */
export async function blobOrFileToBase64(
  blobOrFile: Blob | File,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      resolve(reader.result as string); // result is the data URL (e.g., data:image/png;base64,...)
    };
    reader.onerror = reject;
    reader.readAsDataURL(blobOrFile);
  });
}

/**
 * Converts a Blob URL to a blob data
 * @param blobUrl The URL created by URL.createObjectURL().
 * @returns A promise that resolves with the blob data.
 */
export async function blobUrlToBlob(blobUrl: string): Promise<Blob> {
  const response = await fetch(blobUrl);
  return response.blob();
}

export async function blobUrlToArrayBuffer(
  blobUrl: string,
): Promise<ArrayBuffer> {
  const response = await fetch(blobUrl);
  return response.arrayBuffer();
}

/**
 * Converts a Blob URL to a Base64 data string (data URL).
 * @param blobUrl The URL created by URL.createObjectURL().
 * @returns A promise that resolves with the Base64 data URL.
 */
export async function blobUrlToBase64(blobUrl: string): Promise<string> {
  // 1. Fetch the blob data from the object URL
  const blob = await blobUrlToBlob(blobUrl);

  // 2. convert the Blob to a Data URL
  return blobOrFileToBase64(blob);
}

export async function blobUrlToFile(
  blobUrl: string,
  fileName = 'file',
): Promise<File> {
  const blob = await blobUrlToBlob(blobUrl);
  return blobToFile(blob, fileName || blobUrl.split('/').pop() || 'file');
}

/**
 * Parses a base64 string that may include a data URI prefix and extracts the MIME type and the actual base64 data.
 * @param base64String - The base64 encoded string, which may include a data URI prefix (e.g., 'data:image/png;base64,...').
 * @returns An object containing the MIME type and the base64 data.
 *
 * @example
 * parseBase64('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg...')
 * // returns { mime: 'image/png', base64Data: 'iVBORw0KGgoAAAANSUhEUg...' }
 *
 * parseBase64('iVBORw0KGgoAAAANSUhEUg...')
 * // returns { mime: 'application/octet-stream', base64Data: 'iVBORw0KGgoAAAANSUhEUg...' }
 */
export function parseBase64(base64String: string) {
  const DEFAULT_MIME = 'application/octet-stream';
  const [mime, base64Data] = (() => {
    if (base64String.includes(',')) {
      const [prefix, data] = base64String.split(',');
      const [, matchMime] = /:(.*?);/.exec(prefix) || [];
      return [matchMime || DEFAULT_MIME, data];
    }
    return [DEFAULT_MIME, base64String];
  })();
  return { mime, base64Data };
}

/**
 * Converts a base64 string to a File object.
 * @param base64String - The base64 encoded string, typically with a data URI prefix.
 * @param fileName - The desired name for the file.
 * @returns A File object.
 *
 * @example base64String:
 * - base64Image 'data:image/png;base64,xxx...'
 * - base64Text 'data:text/plain;base64,SGVsbG8gV29ybGQh' base64ToFile(base64Text, 'hello.txt')
 */
export function base64ToFile(base64String: string, fileName = 'file'): File {
  // 1. Separate the MIME type and the actual base64 data
  const { mime, base64Data } = parseBase64(base64String);

  // 2. Decode the base64 string using atob()
  const byteCharacters = atob(base64Data);

  // 3. Create a Uint8Array from the decoded binary string
  const byteArrays = [];
  for (let i = 0; i < byteCharacters.length; i++) {
    byteArrays.push(byteCharacters.charCodeAt(i));
  }
  const byteArray = new Uint8Array(byteArrays);

  // 4. Create a Blob object
  const blob = new Blob([byteArray], { type: mime });

  // 5. Create a File object from the Blob
  const file = blobToFile(blob, fileName);

  return file;
}
