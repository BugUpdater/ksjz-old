export function getPageUrl(id: string, isEditMode = false) {
  const editModeSuffix = isEditMode ? '?ksjz_edit_mode=1' : '';
  if (process.env.NODE_ENV === 'production') {
    return `${window.location.protocol}//page-${id}.ksjz.store${editModeSuffix}`;
  }
  return `/test-edit-page/${editModeSuffix}`;
  // return `http://localhost:5256/${editModeSuffix}`;
}

export function getDomainUrl(domain: string) {
  return `${window.location.protocol}//${domain}`;
}

export function getEditPageUrl(id: string) {
  return `${window.location.protocol}//page-${id}.ksjz.store/build-page/edit-page/`;
}

export function getTemplateUrl(id: string) {
  return `${window.location.protocol}//page-tmpl-${id}.ksjz.store`;
}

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
