export interface ElementInfo<T = HTMLElement> {
    id: string;
    el: T;
    type: 'img' | 'txt' | 'link';
    operating?: boolean;
    waitDeleteAfterOperate?: boolean;
    cardIndexWhenOperate?: number;
}
