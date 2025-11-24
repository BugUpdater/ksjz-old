export interface ElementInfo {
    id: string;
    el: HTMLElement;
    type: string;
}

export interface Modify {
    type: 'set' | 'remove';
    value: string | number;
}

export type ElementModifys = Record<string, Modify>

export type PageModifys = Record<string, ElementModifys>
