import { addDisplayName } from '@build-page/utils/common';
import type { ModuleConfig } from '../types';

// import styles from './VideoGlightbox.module.scss';

type VideoGlightboxConfig = ModuleConfig<{
  /**
   * 封面图片
   */
  cover: string;

  /**
   * 视频链接
   */
  video: string;
}>;

function VideoGlightbox(_config: ModuleConfig) {
  const config = _config as VideoGlightboxConfig;
  console.log('edit VideoGlightbox config:', config);

  return (
    <div>
      {config.moduleKey}--{config.video}--{config.cover}
    </div>
  );
}

addDisplayName(VideoGlightbox, 'VideoGlightbox');

export default VideoGlightbox;
