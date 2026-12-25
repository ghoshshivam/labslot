import { readdir, readFile } from 'node:fs/promises';
import { GoogleGenAI } from '@google/genai';

const folder = 'docs/lab-rules';

async function geminiEmbed(texts) {
  const ai = new GoogleGenAI({});
  const res = await ai.models.embedContent({
    model: process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001',
    contents: texts,
  });
  return res.embeddings.map((e) => e.values);
}

const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const cosine = (a, b) => dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b));

export function createRetriever(embed = geminiEmbed) {
  let index;

  async function build() {
    const chunks = [];
    for (const file of await readdir(folder)) {
      const [title, ...parts] = (await readFile(`${folder}/${file}`, 'utf8'))
        .trim()
        .split(/\r?\n\r?\n/);
      const equipment = title.replace('# ', '').trim();
      parts.forEach((text) => chunks.push({ equipment, text, source: file }));
    }
    const vectors = await embed(chunks.map((c) => `${c.equipment}: ${c.text}`));
    return chunks.map((c, i) => ({ ...c, vector: vectors[i] }));
  }

  return async function retrieve(equipment, query) {
    index ||= await build();
    const [q] = await embed([query]);
    return index
      .filter((c) => c.equipment === equipment)
      .sort((a, b) => cosine(q, b.vector) - cosine(q, a.vector))
      .slice(0, 2)
      .map(({ text, source }) => ({ text, source }));
  };
}

export const retrieve = createRetriever();