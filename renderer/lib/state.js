// The saved settings (what the main process keeps in settings.json), as the page last read them.
// `S` is a live binding: whoever imports it sees the new object when initSettings reads it, so a module can use `S.x` without being handed it.
export let S = {};
export const setSettings = (settings) => { S = settings; };
