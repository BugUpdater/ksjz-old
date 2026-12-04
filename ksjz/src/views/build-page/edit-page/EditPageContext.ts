import { createContext, useContext } from 'react';
import type {
  GetPreviewPageRenderData,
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
  handleRenderDataChange: (renderData: RenderData) => Promise<PageModifys>;
  handleSavePage: (modifys?: PageModifys, data?: RenderData) => Promise<void>;
  setPreviewPageElAttribute: (
    tmplElId: string,
    attr: string,
    value: any,
    blobUrlMimeType?: string,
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
  getPreviewPageRenderData: GetPreviewPageRenderData;
}

export const EditPageContext = createContext<IEditPageContext>(
  {} as IEditPageContext,
);

export const useEditPageContext = () => useContext(EditPageContext);
