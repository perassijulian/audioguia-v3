// Emergency switch. With `false`, the next version replaces the worker of everyone who has one by
// another that deletes the saved tours and unregisters itself, and the download is not offered.
// Reverting the code is not enough: the devices would keep the worker they have. Do not remove the
// call to `register`: without it Next.js stops publishing the worker.
export const IS_OFFLINE_ENABLED: boolean = true;
