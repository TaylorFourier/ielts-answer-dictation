import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(here, '..');
const downloadsRoot = resolve(projectRoot, '..', 'downloads');
const outputRoot = resolve(projectRoot, 'public', 'data');
const outputAudioRoot = resolve(projectRoot, 'public', 'audio');

const books = [
  ['high-frequency', 'ielts_high_frequency_answers_2026-08-24'],
  ['basic', 'ielts_basic_answers_2026-08-24'],
  ['advanced', 'ielts_advanced_answers_2026-08-24'],
];

await mkdir(outputRoot, { recursive: true });
await mkdir(outputAudioRoot, { recursive: true });

for (const [id, folder] of books) {
  const source = JSON.parse(
    await readFile(resolve(downloadsRoot, folder, 'manifest.json'), 'utf8'),
  );
  const bookAudioRoot = resolve(outputAudioRoot, id);
  await mkdir(bookAudioRoot, { recursive: true });
  const words = await Promise.all(
    source.items.map(async (item) => {
      const filename = basename(item.audio_file);
      await copyFile(
        resolve(downloadsRoot, folder, item.audio_file),
        resolve(bookAudioRoot, filename),
      );
      return {
        id: item.index,
        word: item.word,
        pronunciation: item.pronunciation,
        definition: item.definition,
        audioUrl: `/audio/${id}/${filename}`,
      };
    }),
  );
  await writeFile(resolve(outputRoot, `${id}.json`), JSON.stringify(words));
  console.log(`${id}: ${words.length}`);
}
