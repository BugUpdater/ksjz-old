export type ElementType = 'img' | 'txt' | 'link';

export type PageType = 'tmpl' | 'page';

export type ModuleType = 'video-glightbox';
export type ModuleKey = `${ModuleType}__${string}`;

export type ModuleConfig<T extends Record<PropertyKey, any> = object> = {
  // ---- common keys ----
  [prop: PropertyKey]: any;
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
  domains: string[];
  modified: boolean;
  title?: string;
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

export interface GetPreviewPageRenderData {
  (): Promise<RenderData>;
  (moduleKey: string): Promise<ModuleConfig>;
}

export interface SetPreviewPageRenderData {
  (renderData: RenderData): Promise<void>;
  (moduleKey: string, moduleConfig: ModuleConfig): Promise<void>;
}

export interface ModuleProps<C extends ModuleConfig = ModuleConfig> {
  moduleKey: string;
  config: C;
  tmplConfig?: C;
  modifys: ModuleModifys;
  updateConfig: <T extends C = C>(
    newConfig: Partial<T>,
    baseConfig?: T,
  ) => Promise<readonly [ModuleModifys, T]>;
  saveModify: <T extends C = C>(
    modifyToSave?: ModuleModifys,
    configToSave?: T,
  ) => Promise<void>;
  setHighlightRect: (textNodeIndex?: number) => Promise<void>;
  removeHighlightRect: () => Promise<void>;
}
