import { pool } from '../db/pool.js';
import { findFreeSlots } from '../modules/slots/slots.repository.js';
import { getBalance } from '../modules/credits/credits.repository.js';
import { generate as gemini } from './llm.js';

const timeZone = 'Asia/Kolkata';
const day = (d) => d.toLocaleDateString('en-CA', { timeZone });
const time = (d) => d.toLocaleString('en-IN', { timeZone });

const text = { type: 'string' };
const declare = (name, description, properties = {}, required = []) => ({
  name,
  description,
  parametersJsonSchema: { type: 'object', properties, required },
});

const functionDeclarations = [
  declare('find_slots', 'List free slots', { equipment: text, date: { ...text, description: 'YYYY-MM-DD' } }),
  declare('get_balance', 'Get the credit balance'),
  declare(
    'propose_booking',
    'Show one slot for the student to confirm',
    { slotId: { type: 'integer' } },
    ['slotId']
  ),
];

export async function runFinder(userId, message, generate = gemini) {
  let proposal = null;

  const tools = {
    async find_slots({ equipment = '', date }) {
      const slots = await findFreeSlots();
      return slots
        .filter((s) => s.equipment.toLowerCase().includes(equipment.toLowerCase()))
        .filter((s) => !date || day(s.starts_at) === date)
        .slice(0, 20)
        .map((s) => ({ slotId: s.id, equipment: s.equipment, cost: s.cost, starts: time(s.starts_at) }));
    },
    async get_balance() {
      return { balance: await getBalance(pool, userId) };
    },
    async propose_booking({ slotId }) {
      const slot = (await findFreeSlots()).find((s) => s.id === slotId);
      if (!slot) return { error: 'That slot is not free' };
      if ((await getBalance(pool, userId)) < slot.cost) return { error: 'Not enough credits' };
      proposal = { slotId, equipment: slot.equipment, cost: slot.cost, starts_at: slot.starts_at };
      return { ok: true, note: 'Not booked yet. The student must confirm.' };
    },
  };

  const systemInstruction = `You help students book lab equipment.
Today is ${day(new Date())} (${new Date().toLocaleDateString('en-US', { weekday: 'long', timeZone })}).
Use tools for all facts. To suggest a slot, call propose_booking.
You cannot book or cancel. Never say a slot is booked. Keep replies short.`;

  const contents = [{ role: 'user', parts: [{ text: message }] }];

  for (let turn = 0; turn < 5; turn++) {
    const res = await generate({
      contents,
      config: { systemInstruction, tools: [{ functionDeclarations }] },
    });
    if (!res.functionCalls?.length) return { reply: res.text, proposal };

    contents.push(res.candidates[0].content);
    const parts = [];
    for (const { id, name, args = {} } of res.functionCalls) {
      const result = Object.hasOwn(tools, name) ? await tools[name](args) : { error: 'Unknown tool' };
      parts.push({ functionResponse: { id, name, response: { result } } });
    }
    contents.push({ role: 'user', parts });
  }
  return { reply: 'I could not finish that. Please try a simpler request.', proposal };
}