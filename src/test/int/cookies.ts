/** A fake browser cookie jar. `next/headers` is mocked to read and write this, so real session code runs unchanged. */
export const jar = new Map<string, string>();
export const clearCookies = () => jar.clear();
