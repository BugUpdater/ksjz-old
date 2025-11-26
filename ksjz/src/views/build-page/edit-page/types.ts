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
}

export type Modify = SetModify | RemoveModify;

export type ElementModifys = Record<string, Modify>

export type PageModifys = Record<string, ElementModifys>
