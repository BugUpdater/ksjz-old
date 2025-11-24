export function getPageUrl(id: string) {
    return `//page-${id}.ksjz.store`
}

export function toAbsoluteUrl(url: string, baseUrl?: string): string {
    !url && (url = '')

    if (url.startsWith('http') || url.startsWith('//')) {
        return url
    }
    return new URL(url, baseUrl ? toAbsoluteUrl(baseUrl) : window.location.href).toString()
}
