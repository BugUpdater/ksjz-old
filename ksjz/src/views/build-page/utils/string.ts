export function descSortStrings(strList: string[]) {
    return strList.sort((a, b) => b.localeCompare(a));
}
