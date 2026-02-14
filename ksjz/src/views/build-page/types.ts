export interface ElementInfo<T = HTMLElement> {
  id: string;
  el: T;
  type: 'img' | 'txt' | 'link';
  operating?: boolean;
  waitDeleteAfterOperate?: boolean;
  cardIndexWhenOperate?: number;
}

export type PageType = 'tmpl' | 'page';

export type ModuleType = 'video-glightbox';
export type ModuleKey = `${ModuleType}__${string}`;

export type ModuleConfig<T extends Record<string, any> = object> = {
  // ---- common keys ----
  [prop: string]: any;
  /**
   * 模块唯一标识，格式: 模块类型__唯一id
   */
  moduleKey: string;
  /**
   * 是否移除该模块
   */
  remove?: boolean;
} & {
  // ---- component prop keys ----
  /**
   * 模块配置项
   */
  [P in keyof T]: T[P];
};

export type RenderData = Record<string, ModuleConfig>;

export interface TmplBaseConfig {
  id: string;
  name: string;
  createTime: number;
  updateTime: number;
}

export interface TmplConfig extends TmplBaseConfig {
  data: RenderData;
}

export interface PageBaseConfig {
  id: string;
  name: string;
  tmplId: string;
  tmplName: string;
  userId: string;
  createTime: number;
  updateTime: number;
  title?: string;
  domain?: string;
  modified?: boolean;
}

export interface PageConfig extends PageBaseConfig {
  data: RenderData;
}

export interface SetModify {
  type: 'set';
  value: any;
}
export interface RemoveModify {
  type: 'remove';
  value: any;
}

export type Modify = SetModify | RemoveModify;

export type ModuleModifys = Record<string, Modify>;

export type PageModifys = Record<string, ModuleModifys>;

export interface ModuleProps<C extends ModuleConfig = ModuleConfig> {
  config: C;
  updateConfig: <T = C>(newConfig: Partial<T>) => Promise<void>;
  saveModify: () => Promise<void>;
}
