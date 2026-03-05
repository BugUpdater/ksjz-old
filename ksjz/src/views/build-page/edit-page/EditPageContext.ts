import { createContext, useContext } from 'react';
import type {
  ModuleConfig,
  PageConfig,
  PageModifys,
  PageType,
  RenderData,
  TmplConfig,
} from '@build-page/types';

export interface IEditPageContext {
  pageId: string;
  pageUrl: string;
  pageType: PageType;
  tmplConfig: TmplConfig;
  pageConfig: PageConfig;
  renderData: RenderData;
  pageModifys: PageModifys;
  handleModuleConfigChange: <T extends ModuleConfig = ModuleConfig>(
    moduleKey: string,
    moduleConfig: T,
  ) => Promise<void>;
  handleSavePage: (moduleKey?: string) => Promise<void>;
  setPreviewPageElAttribute: (
    tmplElId: string,
    attr: string,
    value: any,
    extra?: Record<PropertyKey, any>,
  ) => Promise<void>;
  setPreviewPageTextNodeValue: (
    tmplElId: string,
    index: number,
    text: string,
  ) => Promise<void>;
  setPreviewPageHighlightRect: (
    key: string,
    textNodeIndex?: number,
  ) => Promise<void>;
  removePreviewPageHighlightRect: () => Promise<void>;
  pausePreviewPageAnimation: () => Promise<void>;
  getPreviewPageModuleConfig: (moduleKey?: string) => Promise<any>;
}

export const EditPageContext = createContext<IEditPageContext>(
  {} as IEditPageContext,
);

export const useEditPageContext = () => useContext(EditPageContext);
