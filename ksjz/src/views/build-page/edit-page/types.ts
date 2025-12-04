export interface ElementInfo<T = HTMLElement> {
    id: string;
    el: T;
    type: string;
    enterTime: number;
    operating?: boolean;
    waitDeleteAfterOperate?: boolean;
    elTopWhenOperate?: number;
}
