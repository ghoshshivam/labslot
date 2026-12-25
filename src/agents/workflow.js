import { StateGraph, Annotation, START, END } from '@langchain/langgraph';
import { runFinder } from './finder.js';
import { runChecker } from './checker.js';

const State = Annotation.Root({
  userId: Annotation(), message: Annotation(), reply: Annotation(),
  proposal: Annotation(), review: Annotation(), attempts: Annotation(),
});

export function buildWorkflow({ finder = runFinder, checker = runChecker } = {}) {
  return new StateGraph(State)
    .addNode('finder', async (s) => {
      const note = s.review ? `\nThe checker rejected the last choice: ${s.review.reason}` : '';
      const result = await finder(s.userId, s.message + note);
      return { ...result, attempts: (s.attempts ?? 0) + 1 };
    })
    .addNode('checker', async (s) => ({ review: await checker(s.message, s.proposal) }))
    .addNode('reject', (s) => ({ proposal: null, reply: `I can't suggest this: ${s.review.reason}` }))
    .addEdge(START, 'finder')
    .addConditionalEdges('finder',
      (s) => (s.proposal ? 'checker' : s.review ? 'reject' : END), ['checker', 'reject', END])
    .addConditionalEdges('checker',
      (s) => (s.review.passed ? END : s.attempts < 2 ? 'finder' : 'reject'), [END, 'finder', 'reject'])
    .addEdge('reject', END)
    .compile();
}

const graph = buildWorkflow();

export async function runWorkflow(userId, message) {
  const { reply, proposal } = await graph.invoke({ userId, message });
  return { reply, proposal };
}