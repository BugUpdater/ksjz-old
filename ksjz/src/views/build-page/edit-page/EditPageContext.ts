import { createContext, useContext } from 'react';
import type {
  ModuleConfig,
  PageConfig,
  PageModifys,
  PageType,
  RenderData,
  TmplConfig,
} from '@build-page/edit-page/types';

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
}

export const EditPageContext = createContext<IEditPageContext>(
  {} as IEditPageContext,
);

export const useEditPageContext = () => useContext(EditPageContext);
