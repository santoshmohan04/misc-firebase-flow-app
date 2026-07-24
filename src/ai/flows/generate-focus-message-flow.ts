'use server';
/**
 * @fileOverview A flow for generating short, motivational focus messages.
 *
 * - generateFocusMessage - A function that handles the message generation process.
 * - FocusMessageInput - The input type for the generation function.
 * - FocusMessageOutput - The return type for the generation function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const FocusMessageInputSchema = z.object({
  currentTask: z.string().describe('The task the user is currently focused on.'),
});
export type FocusMessageInput = z.infer<typeof FocusMessageInputSchema>;

const FocusMessageOutputSchema = z.object({
  message: z.string().describe('A short motivational message under 15 words.'),
});
export type FocusMessageOutput = z.infer<typeof FocusMessageOutputSchema>;

const generateFocusMessagePrompt = ai.definePrompt({
  name: 'generateFocusMessagePrompt',
  input: { schema: FocusMessageInputSchema },
  output: { schema: FocusMessageOutputSchema },
  prompt: `You are an encouraging productivity coach.
Generate a short motivational focus message for someone working on:
{{{currentTask}}}

Rules:
- Keep it under 15 words.
- Be encouraging but not cheesy.
- Focus on the progress and importance of the task.`,
});

const generateFocusMessageFlow = ai.defineFlow(
  {
    name: 'generateFocusMessageFlow',
    inputSchema: FocusMessageInputSchema,
    outputSchema: FocusMessageOutputSchema,
  },
  async (input) => {
    const { output } = await generateFocusMessagePrompt(input);
    if (!output) throw new Error('Failed to generate focus message');
    return output;
  }
);

export async function generateFocusMessage(input: FocusMessageInput): Promise<FocusMessageOutput> {
  return generateFocusMessageFlow(input);
}
