const I18N_LANG_LIST = [
    { key: 'cn', label: '中文' },
    { key: 'en', label: 'English' },
];

const I18N_LANG_KEYS = I18N_LANG_LIST.map(lang => lang.key);

module.exports = {
    I18N_LANG_LIST,
    I18N_LANG_KEYS
};
