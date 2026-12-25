import { GoogleGenAI } from '@google/genai';

let ai;
export function generate(request) {
  ai ||= new GoogleGenAI({});
  return ai.models.generateContent({ model: process.env.GEMINI_MODEL, ...request });
}