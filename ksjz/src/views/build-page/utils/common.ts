export const MAIN_DOMAIN = 'ksjz.store'

export const isDev = process.env.NODE_ENV === 'development'

// dev edit-page
export const devPageId = getPageId(import.meta.env.VITE_LOCAL_TEST_PAGE)
export const devEditPagePath = `/build-page/edit-page?id=${devPageId}`

export function getPageId(url: string = window.location.href) {
    const urlObj = new URL(url || '', window.location.href)
    const [, idFromDomain] = /^page-([^.]+)/.exec(urlObj.hostname) || []
    const idFromQuery = urlObj.searchParams.get('id')
    return idFromDomain || idFromQuery || ''
}

export function getMapKeyByValue<K, V>(map: Map<K, V>, searchValue: V) {
    for (const [key, value] of map) {
        if (value === searchValue)
            return key;
    }
}

/**
 * 阻止冒泡
 */
export function makeStopPropagation<T = HTMLElement>(handler: React.MouseEventHandler<T>) {
    const wrappedHandler: React.MouseEventHandler<T> = event => {
        event.stopPropagation();
        handler(event);
    }
    return wrappedHandler;
}

export function delay(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export function injectCSS(styleId: string, css: string, doc: Document = document) {
    const existStyle = doc.getElementById(styleId);
    if (existStyle) {
        return;
    }

    const style = doc.createElement('style');
    style.id = styleId;
    style.textContent = css;
    doc.head.appendChild(style);
}
