export interface ElementInfo<T = HTMLElement> {
    id: string;
    el: T;
    type: string;
    enterTime: number;
    operating?: boolean;
    waitDeleteAfterOperate?: boolean;
    elTopWhenOperate?: number;
}

export interface TmplConfig {
    id: string;
    parseId: string;
    [tmplElId: string]: Record<string, string | number> | string;
};

export interface PageConfig {
    id: string;
    tmplId: string;
    tmplParseId: string;
    [tmplElId: string]: Record<string, string | number> | string;
};

export interface SetModify {
    type: 'set';
    value: string | number;
}
export interface RemoveModify {
    type: 'remove';
    /**
     * 与已保存配置对比后得到的实际移除值(非当前操作移除的值，当前移除值可能是上一次的草稿)
     */
    value?: string | number;
}

export type Modify = SetModify | RemoveModify;

export type ElementModifys = Record<string, Modify>

export type PageModifys = Record<string, ElementModifys>
