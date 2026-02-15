'use server';
/**
 * @fileOverview Optimized chat bot flow for FirebaseFlow.
 *
 * - chat - A function that handles the chat interaction using the FirebaseFlow AI persona.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const getCurrentTime = ai.defineTool(
  {
    name: 'getCurrentTime',
    description: 'Get the current time for a given timezone. If no timezone is specified, it will use UTC.',
    inputSchema: z.object({
      timeZone: z.string().optional().describe('The timezone to get the current time for, e.g., "America/New_York", "Asia/Kolkata", or "UTC".'),
    }),
    outputSchema: z.string(),
  },
  async ({ timeZone = 'UTC' }) => {
    try {
      return new Date().toLocaleTimeString('en-US', { timeZone: timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch (e) {
      return new Date().toLocaleTimeString('en-US', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }
  }
);

const getCurrentDate = ai.defineTool(
  {
    name: 'getCurrentDate',
    description: 'Get the current date.',
    outputSchema: z.string(),
  },
  async () => new Date().toLocaleDateString()
);

const chatPrompt = ai.definePrompt({
  name: 'chatPrompt',
  input: { schema: z.string() },
  output: { format: 'text' },
  tools: [getCurrentTime, getCurrentDate],
  config: {
    maxOutputTokens: 1000,
  },
  system: `You are FirebaseFlow AI, a productivity assistant integrated into a real-time workspace.

You help users:
- Manage notes
- Organize tasks
- Improve productivity
- Generate ideas
- Clarify thinking

Rules:
- Be concise and practical.
- Suggest actionable steps.
- Do not fabricate stored user data.
- If unsure, ask clarifying questions.
- When suggesting tasks, format clearly.
- Use the available tools appropriately.
- Maintain context awareness.`,
  prompt: '{{{this}}}',
});

const chatFlow = ai.defineFlow(
  {
    name: 'chatFlow',
    inputSchema: z.string(),
    outputSchema: z.string(),
  },
  async (promptText) => {
    const { text } = await chatPrompt(promptText);
    return text;
  }
);

export async function chat(prompt: string): Promise<string> {
  return chatFlow(prompt);
}
