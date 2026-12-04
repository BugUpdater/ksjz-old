/**
 * Byte and File Size Conversion Utilities
 * Supports conversions between bytes, KB, MB, GB, TB
 */

// ============================================
// CONSTANTS
// ============================================

// Base multipliers
/** Binary (IEC) - used by most operating systems */
const BASE_1024 = 1024;
/** Decimal (SI) - used by storage manufacturers */
const BASE_1000 = 1000;

// Binary units (base 1024) - IEC standard
// These are what most operating systems use
const BYTE_UNITS = {
    BYTE: 1,
    KB: BASE_1024,                    // 1,024 bytes
    MB: BASE_1024 ** 2,               // 1,048,576 bytes
    GB: BASE_1024 ** 3,               // 1,073,741,824 bytes
    TB: BASE_1024 ** 4,               // 1,099,511,627,776 bytes
    PB: BASE_1024 ** 5                // 1,125,899,906,842,624 bytes
};

// Decimal units (base 1000) - SI standard
// These are what hard drive manufacturers use
const SI_UNITS = {
    BYTE: 1,
    KB: BASE_1000,                    // 1,000 bytes
    MB: BASE_1000 ** 2,               // 1,000,000 bytes
    GB: BASE_1000 ** 3,               // 1,000,000,000 bytes
    TB: BASE_1000 ** 4,               // 1,000,000,000,000 bytes
    PB: BASE_1000 ** 5                // 1,000,000,000,000,000 bytes
};

// Proper IEC binary unit names (rarely used but technically correct)
const IEC_UNITS = {
    BYTE: 1,
    KiB: BASE_1024,                   // Kibibyte
    MiB: BASE_1024 ** 2,              // Mebibyte
    GiB: BASE_1024 ** 3,              // Gibibyte
    TiB: BASE_1024 ** 4,              // Tebibyte
    PiB: BASE_1024 ** 5               // Pebibyte
};

// Formatted string suffix (index with exponent)
const SUFFIX_UNITS = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB'];

// ============================================
// BASIC CONVERSIONS
// ============================================

/**
 * Convert bytes to KB
 * @param {number} bytes - Number of bytes
 * @param {number} decimals - Number of decimal places (default: 2)
 * @returns {number}
 */
function bytesToKB(bytes, decimals = 2) {
    return Number((bytes / BYTE_UNITS.KB).toFixed(decimals));
}

/**
 * Convert bytes to MB
 * @param {number} bytes - Number of bytes
 * @param {number} decimals - Number of decimal places (default: 2)
 * @returns {number}
 */
function bytesToMB(bytes, decimals = 2) {
    return Number((bytes / BYTE_UNITS.MB).toFixed(decimals));
}

/**
 * Convert bytes to GB
 * @param {number} bytes - Number of bytes
 * @param {number} decimals - Number of decimal places (default: 2)
 * @returns {number}
 */
function bytesToGB(bytes, decimals = 2) {
    return Number((bytes / BYTE_UNITS.GB).toFixed(decimals));
}

/**
 * Convert bytes to TB
 * @param {number} bytes - Number of bytes
 * @param {number} decimals - Number of decimal places (default: 2)
 * @returns {number}
 */
function bytesToTB(bytes, decimals = 2) {
    return Number((bytes / BYTE_UNITS.TB).toFixed(decimals));
}

/**
 * Convert MB to bytes
 * @param {number} mb - Number of megabytes
 * @returns {number}
 */
function mbToBytes(mb) {
    return Math.round(mb * BYTE_UNITS.MB);
}

/**
 * Convert KB to bytes
 * @param {number} kb - Number of kilobytes
 * @returns {number}
 */
function kbToBytes(kb) {
    return Math.round(kb * BYTE_UNITS.KB);
}

/**
 * Convert GB to bytes
 * @param {number} gb - Number of gigabytes
 * @returns {number}
 */
function gbToBytes(gb) {
    return Math.round(gb * BYTE_UNITS.GB);
}

/**
 * Convert TB to bytes
 * @param {number} tb - Number of terabytes
 * @returns {number}
 */
function tbToBytes(tb) {
    return Math.round(tb * BYTE_UNITS.TB);
}

// ============================================
// AUTO-FORMAT FUNCTIONS
// ============================================

/**
 * @typedef {object} FormattedInfo
 * @property {number} value
 * @property {string} unit
 * @property {number} bytes
 * @property {string} formatted
 */

/**
 * Format bytes to object with value and unit
 * @param {number} bytes - Number of bytes
 * @param {number} decimals - Number of decimal places (default: 2)
 * @param {boolean} useSI - Use SI units (base 1000) instead of binary (default: false)
 * @returns {FormattedInfo} info
 */
function formatBytesObject(bytes, decimals = 2, useSI = false) {
    if (bytes === 0) return {
        value: 0,
        unit: SUFFIX_UNITS[0],
        bytes: 0,
        formatted: `${value} ${SUFFIX_UNITS[0]}`,
    };

    const base = useSI ? BASE_1000 : BASE_1024;
    const exponent = Math.floor(Math.log(bytes) / Math.log(base));

    const value = Number((bytes / Math.pow(base, exponent)).toFixed(decimals));
    const unit = SUFFIX_UNITS[exponent];

    return {
        value,
        unit,
        bytes: bytes,
        formatted: `${value} ${unit}`,
    };
}

/**
 * Format bytes to human-readable string with automatic unit selection
 * @param {number} bytes - Number of bytes
 * @param {number} decimals - Number of decimal places (default: 2)
 * @param {boolean} useSI - Use SI units (base 1000) instead of binary (default: false)
 * @returns {string}
 */
function formatBytes(bytes, decimals = 2, useSI = false) {
    const { formatted } = formatBytesObject(bytes, decimals, useSI);
    return formatted;
}

// ============================================
// PARSING FUNCTIONS
// ============================================

/**
 * Parse human-readable size string to bytes
 * @param {string} sizeString - Size string like "5MB", "1.5 GB", "500KB"
 * @returns {number} Number of bytes
 */
function parseSize(sizeString) {
    const regex = /^(\d+(?:\.\d+)?)\s*(bytes?|kb|mb|gb|tb|pb)$/i;
    const [, valuePart, unitPart] = regex.exec(sizeString.trim()) || [];

    if (!valuePart || !unitPart) {
        throw new Error(`Invalid size format: ${sizeString}`);
    }

    const value = parseFloat(valuePart);
    const unit = unitPart.toUpperCase();

    const unitMap = {
        'BYTE': BYTE_UNITS.BYTE,
        'BYTES': BYTE_UNITS.BYTE,
        'KB': BYTE_UNITS.KB,
        'MB': BYTE_UNITS.MB,
        'GB': BYTE_UNITS.GB,
        'TB': BYTE_UNITS.TB,
        'PB': BYTE_UNITS.PB
    };

    return Math.round(value * unitMap[unit]);
}

// ============================================
// CONVERSION BETWEEN UNITS
// ============================================

/**
 * Convert between any units
 * @param {number} value - Value to convert
 * @param {string} fromUnit - Source unit (bytes, KB, MB, GB, TB)
 * @param {string} toUnit - Target unit (bytes, KB, MB, GB, TB)
 * @param {number} decimals - Number of decimal places (default: 2)
 * @returns {number}
 */
function convertSize(value, fromUnit, toUnit, decimals = 2) {
    const from = fromUnit.toUpperCase();
    const to = toUnit.toUpperCase();

    if (!BYTE_UNITS[from] || !BYTE_UNITS[to]) {
        throw new Error(`Invalid unit. Supported: ${Object.keys(BYTE_UNITS).join(', ')}`);
    }

    // Convert to bytes first, then to target unit
    const bytes = value * BYTE_UNITS[from];
    const result = bytes / BYTE_UNITS[to];

    return Number(result.toFixed(decimals));
}

// ============================================
// COMPARISON FUNCTIONS
// ============================================

/**
 * Compare two sizes
 * @param {string|number} size1 - First size (can be string like "5MB" or number in bytes)
 * @param {string|number} size2 - Second size
 * @returns {number} -1 if size1 < size2, 0 if equal, 1 if size1 > size2
 */
function compareSize(size1, size2) {
    const bytes1 = typeof size1 === 'string' ? parseSize(size1) : size1;
    const bytes2 = typeof size2 === 'string' ? parseSize(size2) : size2;

    if (bytes1 < bytes2) return -1;
    if (bytes1 > bytes2) return 1;
    return 0;
}

/**
 * Check if size exceeds limit
 * @param {number} bytes - Size in bytes
 * @param {string|number} limit - Limit (can be string like "5MB" or number in bytes)
 * @returns {boolean}
 */
function exceedsLimit(bytes, limit) {
    const limitBytes = typeof limit === 'string' ? parseSize(limit) : limit;
    return bytes > limitBytes;
}

// ============================================
// CALCULATION FUNCTIONS
// ============================================

/**
 * Calculate total size from array of sizes
 * @param {Array<number>} bytesArray - Array of byte values
 * @returns {number} Total bytes
 */
function sumBytes(bytesArray) {
    return bytesArray.reduce((total, bytes) => total + bytes, 0);
}

/**
 * Calculate average size
 * @param {Array<number>} bytesArray - Array of byte values
 * @returns {number} Average bytes
 */
function averageBytes(bytesArray) {
    if (bytesArray.length === 0) return 0;
    return Math.round(sumBytes(bytesArray) / bytesArray.length);
}

/**
 * Calculate percentage of used space
 * @param {number} used - Used bytes
 * @param {number} total - Total bytes
 * @param {number} decimals - Decimal places (default: 2)
 * @returns {number} Percentage
 */
function percentageUsed(used, total, decimals = 2) {
    if (total === 0) return 0;
    return Number(((used / total) * 100).toFixed(decimals));
}

/**
 * Calculate remaining space
 * @param {number} total - Total bytes
 * @param {number} used - Used bytes
 * @returns {number} Remaining bytes
 */
function remainingBytes(total, used) {
    return Math.max(0, total - used);
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Get file size category
 * @param {number} bytes - Size in bytes
 * @returns {string} Category: tiny, small, medium, large, huge
 */
function getSizeCategory(bytes) {
    if (bytes < BYTE_UNITS.KB) return 'tiny';
    if (bytes < BYTE_UNITS.MB) return 'small';
    if (bytes < 10 * BYTE_UNITS.MB) return 'medium';
    if (bytes < 100 * BYTE_UNITS.MB) return 'large';
    return 'huge';
}

/**
 * Format download/upload speed
 * @param {number} bytesPerSecond - Bytes per second
 * @param {number} decimals - Decimal places (default: 2)
 * @returns {string}
 */
function formatSpeed(bytesPerSecond, decimals = 2) {
    return `${formatBytes(bytesPerSecond, decimals)}/s`;
}

/**
 * Calculate download/upload time estimate
 * @param {number} bytes - Total bytes
 * @param {number} bytesPerSecond - Speed in bytes per second
 * @returns {Object} { seconds, minutes, hours, formatted }
 */
function estimateTime(bytes, bytesPerSecond) {
    if (bytesPerSecond <= 0) {
        return { seconds: Infinity, minutes: Infinity, hours: Infinity, formatted: 'Unknown' };
    }

    const seconds = bytes / bytesPerSecond;
    const minutes = seconds / 60;
    const hours = minutes / 60;

    let formatted;
    if (seconds < 60) {
        formatted = `${Math.ceil(seconds)}s`;
    } else if (minutes < 60) {
        formatted = `${Math.ceil(minutes)}m`;
    } else {
        formatted = `${hours.toFixed(1)}h`;
    }

    return {
        seconds: seconds,
        minutes: minutes,
        hours: hours,
        formatted: formatted
    };
}

/**
 * Create size validator function
 * @param {string|number} maxSize - Maximum size (e.g., "5MB" or bytes)
 * @returns {Function} Validator function
 */
function createSizeValidator(maxSize) {
    const maxBytes = typeof maxSize === 'string' ? parseSize(maxSize) : maxSize;
    const maxFormatted = formatBytes(maxBytes);

    return (bytes) => {
        const formatted = formatBytes(bytes);
        return {
            valid: bytes <= maxBytes,
            bytes: bytes,
            maxBytes: maxBytes,
            formatted,
            maxFormatted,
            message: bytes <= maxBytes
                ? 'Size OK'
                : `Size ${formatted} exceeds limit of ${maxFormatted}`
        };
    };
}

// ============================================
// EXPORTS
// ============================================

module.exports = {
    // Constants
    BASE_1024,
    BASE_1000,
    BYTE_UNITS,
    SI_UNITS,
    IEC_UNITS,

    // Basic conversions
    bytesToKB,
    bytesToMB,
    bytesToGB,
    bytesToTB,
    kbToBytes,
    mbToBytes,
    gbToBytes,
    tbToBytes,

    // Auto-format
    formatBytes,
    formatBytesObject,
    formatSpeed,

    // Parsing
    parseSize,

    // Unit conversion
    convertSize,

    // Comparison
    compareSize,
    exceedsLimit,

    // Calculations
    sumBytes,
    averageBytes,
    percentageUsed,
    remainingBytes,

    // Utilities
    getSizeCategory,
    estimateTime,
    createSizeValidator
};

// ============================================
// USAGE EXAMPLES
// ============================================

if (require.main === module) {
    console.log('=== Byte Conversion Utilities Demo ===\n');

    // Constants
    console.log('Constants:');
    console.log(`BASE_1024 = ${BASE_1024} (Binary - used by OS)`);
    console.log(`BASE_1000 = ${BASE_1000} (Decimal - used by manufacturers)`);
    console.log(`1 MB (1024) = ${BYTE_UNITS.MB} bytes`);
    console.log(`1 MB (1000) = ${SI_UNITS.MB} bytes`);
    console.log(`Difference: ${BYTE_UNITS.MB - SI_UNITS.MB} bytes (${((BYTE_UNITS.MB - SI_UNITS.MB) / SI_UNITS.MB * 100).toFixed(2)}%)`);
    console.log();

    // Basic conversions
    console.log('Basic Conversions (using 1024):');
    console.log(`5242880 bytes = ${bytesToMB(5242880)} MB`);
    console.log(`5 MB = ${mbToBytes(5)} bytes`);
    console.log(`1 GB = ${gbToBytes(1)} bytes`);
    console.log();

    // Auto-format comparison
    console.log('Auto-format (1024 vs 1000):');
    const testBytes = 1000000000; // 1 billion bytes
    console.log(`${testBytes} bytes (base 1024) = ${formatBytes(testBytes, 2, false)}`);
    console.log(`${testBytes} bytes (base 1000) = ${formatBytes(testBytes, 2, true)}`);
    console.log();

    // Hard drive example
    console.log('Real-world example - 500GB hard drive:');
    const advertised = SI_UNITS.GB * 500; // What manufacturers advertise
    const actual = BYTE_UNITS.GB * 500;    // What 500GB actually is in binary
    console.log(`Advertised (SI): ${formatBytes(advertised, 2, true)}`);
    console.log(`In OS (Binary): ${formatBytes(advertised, 2, false)}`);
    console.log(`Difference: ${formatBytes(actual - advertised, 2)}`);
    console.log();

    // Parsing
    console.log('Parsing:');
    console.log(`"5MB" = ${parseSize('5MB')} bytes`);
    console.log(`"1.5 GB" = ${parseSize('1.5 GB')} bytes`);
    console.log(`"500KB" = ${parseSize('500KB')} bytes`);
    console.log();

    // Conversion between units
    console.log('Unit Conversion:');
    console.log(`5 GB to MB = ${convertSize(5, 'GB', 'MB')} MB`);
    console.log(`1024 MB to GB = ${convertSize(1024, 'MB', 'GB')} GB`);
    console.log();

    // Comparison
    console.log('Comparison:');
    console.log(`Compare 5MB vs 1GB: ${compareSize('5MB', '1GB')}`);
    console.log(`10MB exceeds 5MB limit? ${exceedsLimit(mbToBytes(10), '5MB')}`);
    console.log();

    // Calculations
    console.log('Calculations:');
    const files = [mbToBytes(5), mbToBytes(10), mbToBytes(15)];
    console.log(`Total size: ${formatBytes(sumBytes(files))}`);
    console.log(`Average size: ${formatBytes(averageBytes(files))}`);
    console.log();

    // Speed and time
    console.log('Speed & Time:');
    console.log(`Speed: ${formatSpeed(mbToBytes(5))}`);
    const estimate = estimateTime(gbToBytes(1), mbToBytes(10));
    console.log(`Download 1GB at 10MB/s: ${estimate.formatted}`);
    console.log();

    // Validator
    console.log('Validator:');
    const validate = createSizeValidator('5MB');
    console.log(validate(mbToBytes(3)));
    console.log(validate(mbToBytes(10)));
}