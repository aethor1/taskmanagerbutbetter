// Language of the development scripts' console messages: always English, as
// Argus itself ships only English. Callers still pass a Chinese and an English
// message (`t(zh, en)`); only the English one is shown.

/** The English message. */
export const t = (_zh, en) => en;
