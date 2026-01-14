
/**
 * Latin1 Encoding Detection and Conversion Utilities
 */

/**
 * Check if a string appears to be Latin1-encoded UTF-8
 * This happens when UTF-8 bytes are incorrectly interpreted as Latin1
 * @param {string} str - String to check
 * @returns {boolean}
 */
function isLatin1EncodedUTF8(str) {
    try {
        // If the string contains Latin1 characters that look like mojibake
        // (garbled UTF-8), then it's likely Latin1-encoded UTF-8

        // Common patterns of Latin1-encoded UTF-8:
        // - Chinese characters often appear as sequences like "ä¸­æ–‡"
        // - Accented characters appear doubled or garbled

        // Try to detect by checking for suspicious byte patterns
        const hasHighBytes = /[\x80-\xFF]/.test(str);
        console.log('hasHighBytes:', hasHighBytes)
        if (!hasHighBytes) {
            return false; // Pure ASCII, no need to convert
        }

        // Try converting and check if it produces valid UTF-8
        const converted = Buffer.from(str, 'latin1').toString('utf8');

        // Check if conversion produces valid characters
        // If the original has replacement characters or looks garbled,
        // but conversion fixes it, then it was Latin1-encoded
        // const hasReplacementChar = str.includes('�');
        const hasReplacementChar = /[^\u0000-\u007F\u4E00-\u9FA5\uFF00-\uFFEF]/.test(str);
        console.log('hasReplacementChar:', hasReplacementChar)
        const looksGarbled = /[À-ÿ]{2,}/.test(str); // Multiple accented chars in a row
        console.log('looksGarbled:', looksGarbled)

        // Check if converted string has valid UTF-8 sequences
        const buffer = Buffer.from(converted, 'utf8');
        const reconverted = buffer.toString('utf8');
        const isValidUTF8 = converted === reconverted;
        console.log('isValidUTF8:', isValidUTF8)

        return isValidUTF8 && (hasReplacementChar || looksGarbled);
    } catch (err) {
        return false;
    }
}

/**
 * More aggressive check - detects common mojibake patterns
 * @param {string} str - String to check
 * @returns {boolean}
 */
function detectMojibake(str) {
    // Common mojibake patterns for different languages
    const patterns = [
        // Chinese characters often appear as these patterns
        /ä¸[­Š]/,           // 中
        /æ–‡/,              // 文
        /[Ã¤Ã¥Ã¦]{2,}/,    // Common CJK patterns

        // Japanese
        /ã[^\x00-\x7F]{2}/,

        // Accented characters appearing doubled
        /Ã[¡-¿]/,

        // Cyrillic
        /Ð[ŸÐ±-Ñ]/,
    ];

    return patterns.some(pattern => pattern.test(str));
}

/**
 * 处理中文名称乱码问题
 * Smart conversion - only converts if needed
 * `Buffer.from(str, 'latin1').toString('utf8')`
 * @Ref
 * - https://zhuanlan.zhihu.com/p/710781189
 * - https://github.com/expressjs/multer/issues/1104#issuecomment-1196303460
 * - https://github.com/expressjs/multer/issues/962
 * - https://github.com/jhpung/multer-utf8/commit/5d4cdaae3cbc523e129f30dc7d60a8739a4a14db
 * @param {string} str - String to convert
 * @returns {string} Properly decoded string
 */
function convertToUtf8(str) {
    if (!str) return str;
    // if (str) return str;

    // Check if string is already valid UTF-8
    try {
        const buffer = Buffer.from(str, 'utf8');
        const decoded = buffer.toString('utf8');

        console.log('decoded === str:', decoded === str);
        console.log('detectMojibake(str):', detectMojibake(str));
        console.log('isLatin1EncodedUTF8(str):', isLatin1EncodedUTF8(str));

        // If it round-trips correctly and doesn't look garbled, it's fine
        if (decoded === str && !detectMojibake(str)) {
            return str;
        }
    } catch (err) {
        // Continue to conversion
    }

    // Check if it's Latin1-encoded UTF-8
    if (isLatin1EncodedUTF8(str) || detectMojibake(str)) {
        return Buffer.from(str, 'latin1').toString('utf8');
    }

    return str;
}

// ============================================
// EXPORTS
// ============================================

module.exports = {
    isLatin1EncodedUTF8,
    detectMojibake,
    convertToUtf8,
};
