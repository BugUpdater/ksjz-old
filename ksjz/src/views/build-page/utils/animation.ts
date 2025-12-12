// @ts-nocheck

function getStopAnimateKey(element: HTMLElement) {
    const key = element.dataset.stopAnimateKey;
    if (key) {
        return key
    }

    const newKey = Math.random().toString(36).substring(2);
    element.dataset.stopAnimateKey = newKey;
    return newKey;

}

export function stopAllCSSAnimations(element?: HTMLElement) {
    const key = element ? getStopAnimateKey(element) : '';
    const root = element ? `[data-stop-animate-key="${key}"]` : '';
    const styleId = element ? `stop-animations-${key}` : 'stop-animations';

    // Create and inject CSS to stop all animations
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
        ${root} *,
        ${root} *::before,
        ${root} *::after {
            animation-play-state: paused !important;
            animation-duration: 0s !important;
            transition-duration: 0s !important;
            transition-delay: 0s !important;
        }
    `;
    document.head.appendChild(style);
}

// To resume animations
export function resumeAllCSSAnimations(element?: HTMLElement) {
    const key = element ? getStopAnimateKey(element) : '';
    const styleId = element ? `stop-animations-${key}` : 'stop-animations';

    const style = document.getElementById(styleId);
    if (style) {
        style.remove();
    }
}

export function stopAllJSAnimations() {
    // Stop all setInterval
    const highestIntervalId = setInterval(() => { }, 0) as unknown as number;
    for (let i = 0; i < highestIntervalId; i++) {
        clearInterval(i);
    }

    // Stop all setTimeout
    const highestTimeoutId = setTimeout(() => { }, 0) as unknown as number;
    for (let i = 0; i < highestTimeoutId; i++) {
        clearTimeout(i);
    }

    // Store original requestAnimationFrame and cancel all
    let rafId = requestAnimationFrame(() => { });
    while (rafId--) {
        cancelAnimationFrame(rafId);
    }
}

/** Stop Web Animations API */
export function stopAllWebAnimations(element?: HTMLElement) {
    // Get all animations
    const animations = element
        ? element.getAnimations({ subtree: true })
        : document.getAnimations();

    // Pause all animations
    animations.forEach(animation => {
        animation.pause();
    });
}

export function resumeAllWebAnimations(element?: HTMLElement) {
    // Get all animations
    const animations = element
        ? element.getAnimations({ subtree: true })
        : document.getAnimations();

    animations.forEach(animation => {
        // Only resume if animation was paused (not finished or cancelled)
        if (animation.playState === 'paused') {
            animation.play();
        }
    });
}

// To cancel them completely
export function cancelAllWebAnimations(element?: HTMLElement) {
    // Get all animations
    const animations = element
        ? element.getAnimations({ subtree: true })
        : document.getAnimations();

    animations.forEach(animation => {
        // After cancel():
        // - playState becomes 'idle'
        // - currentTime becomes null
        // - Animation effects are removed
        // - You CANNOT resume with play()
        animation.cancel();
    });
}

export function getTimerManager(window = window) {
    const intervals = new Map();
    const timeouts = new Map();
    const rafs = new Map();

    // Store original functions
    const originalSetInterval = window.setInterval;
    const originalSetTimeout = window.setTimeout;
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalClearInterval = window.clearInterval;
    const originalClearTimeout = window.clearTimeout;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;

    let isPaused = false;

    // Override setInterval
    window.setInterval = function (callback, delay, ...args) {
        const id = originalSetInterval.call(window, callback, delay, ...args);
        intervals.set(id, { callback, delay, args, paused: false });
        return id;
    };

    // Override setTimeout
    window.setTimeout = function (callback, delay, ...args) {
        const id = originalSetTimeout.call(window, callback, delay, ...args);
        timeouts.set(id, { callback, delay, args, paused: false });
        return id;
    };

    // Override requestAnimationFrame
    window.requestAnimationFrame = function (callback) {
        const id = originalRequestAnimationFrame.call(window, callback);
        rafs.set(id, { callback, paused: false });
        return id;
    };

    // Override clear functions to track removal
    window.clearInterval = function (id) {
        intervals.delete(id);
        originalClearInterval.call(window, id);
    };

    window.clearTimeout = function (id) {
        timeouts.delete(id);
        originalClearTimeout.call(window, id);
    };

    window.cancelAnimationFrame = function (id) {
        rafs.delete(id);
        originalCancelAnimationFrame.call(window, id);
    };

    return {
        pauseAll() {
            isPaused = true;

            // Clear all active timers
            intervals.forEach((data, id) => {
                originalClearInterval(id);
            });

            timeouts.forEach((data, id) => {
                originalClearTimeout(id);
            });

            rafs.forEach((data, id) => {
                originalCancelAnimationFrame(id);
            });

            console.log(`Paused ${intervals.size} intervals, ${timeouts.size} timeouts, ${rafs.size} RAFs`);
        },

        resumeAll() {
            isPaused = false;

            // Recreate intervals
            intervals.forEach((data, oldId) => {
                const newId = originalSetInterval(data.callback, data.delay, ...data.args);
                intervals.delete(oldId);
                intervals.set(newId, data);
            });

            // Recreate timeouts
            timeouts.forEach((data, oldId) => {
                const newId = originalSetTimeout(data.callback, data.delay, ...data.args);
                timeouts.delete(oldId);
                timeouts.set(newId, data);
            });

            // Recreate RAFs
            rafs.forEach((data, oldId) => {
                const newId = originalRequestAnimationFrame(data.callback);
                rafs.delete(oldId);
                rafs.set(newId, data);
            });

            console.log('Resumed all timers');
        },

        getStatus() {
            return {
                intervals: intervals,
                timeouts: timeouts,
                rafs: rafs,
                intervalsSize: intervals.size,
                timeoutsSize: timeouts.size,
                rafsSize: rafs.size,
                isPaused
            };
        }
    };
};

export type TimerManager = ReturnType<typeof getTimerManager>
