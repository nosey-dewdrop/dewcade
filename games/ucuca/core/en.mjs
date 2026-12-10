// Generated from src/sozluk/en.ts at 95a10342a83a02d8166b1c1ee604fe959459408b. See manifest and license notices.
import { decodeDictionary } from '../dictionary.mjs';
let cached;
export async function load(fetcher = globalThis.fetch) {
  if (!cached) cached = (async () => {
    const response = await fetcher(new URL('./en.txt', import.meta.url));
    if (!response.ok) throw new Error('Dictionary unavailable');
    return decodeDictionary(await response.text());
  })();
  try { return await cached; } catch (error) { cached = null; throw error; }
}
