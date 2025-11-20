import { useState } from 'react';
// import { createPortal } from 'react-dom';
import { Button } from 'antd';
import { useMount } from 'ahooks';

import styles from './ElementIndicator.module.scss'

interface ElementIndicatorProps {
    showDrawer: () => void
}

function ElementIndicator(props: ElementIndicatorProps) {
    const { showDrawer } = props

    //   const [imgContainer, setImgContainer] = useState<HTMLDivElement | null>(null)

    const [hoveredImg, setHoveredImg] = useState<string | null>(null);
    const [hoverCount, setHoverCount] = useState(0);
    const [imageCount, setImageCount] = useState(0);


    useMount(() => {
        const allImages = document.querySelectorAll('img');
        setImageCount(allImages.length);

        // Handler functions
        const handleMouseEnter = (e: any) => {
            const imgSrc = e.target.src;
            setHoveredImg(imgSrc);
            setHoverCount(prev => prev + 1);
            console.log('Mouse entered image:', imgSrc);

            // Add your custom JavaScript code here
            e.target.style.opacity = '0.7';
        };

        const handleMouseLeave = (e: any) => {
            setHoveredImg(null);
            console.log('Mouse left image');

            // Add your custom JavaScript code here
            e.target.style.opacity = '1';
        };

        // Attach event listeners to all images
        allImages.forEach((img) => {
            img.addEventListener('mouseenter', handleMouseEnter);
            img.addEventListener('mouseleave', handleMouseLeave);
        });

        // Cleanup: remove event listeners when component unmounts
        return () => {
            allImages.forEach((img) => {
                img.removeEventListener('mouseenter', handleMouseEnter);
                img.removeEventListener('mouseleave', handleMouseLeave);
            });
        };


        // setTimeout(() => {
        //     let imgEls: HTMLImageElement[] | null = [...document.querySelectorAll<HTMLImageElement>('img[data-tmpl-el-id]')]
        //     if (imgEls.length) {
        //         console.log('imgEls.length:', imgEls.length)
        //         imgEls.forEach(imgEl => {
        //             imgEl.addEventListener('mouseenter', event => {
        //                 console.log('111event.pageX:', event.pageX)
        //                 console.log('111event.pageY:', event.pageY)
        //             })
        //         })
        //     }

        //     imgEls = null
        // }, 0);

        // eslint-disable-next-line @typescript-eslint/no-unused-expressions, react-hooks/set-state-in-effect
        // imgEl && setImgContainer(imgEl.parentElement as HTMLDivElement)
    })

    return (
        <div>
            <div className={styles.testBtn}>
                <Button type="primary" onClick={showDrawer}>
                    Open666
                </Button>

                <p className="text-slate-300 mb-8">
                    Detecting hover on <span className="text-green-400 font-bold">{imageCount}</span> images on the page.
                    Total hovers: <span className="text-blue-400 font-bold">{hoverCount}</span>
                </p>
                <p className="text-slate-300 mb-2">
                    {hoveredImg
                        ? `Currently hovering on: ${hoveredImg.substring(0, 60)}...`
                        : 'No image is being hovered'}
                </p>
            </div>

            {/* {imgContainer !== null && createPortal(
        (
          <Button className={styles.editBtn} type="primary" onClick={showDrawer}>
            Open
          </Button>
        ),
        imgContainer
      )} */}
        </div>
    )
}

export default ElementIndicator
