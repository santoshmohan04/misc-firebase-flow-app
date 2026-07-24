'use server';
/**
 * @fileOverview A flow for suggesting a realistic due date for a to-do task.
 *
 * - suggestDueDate - A function that handles the due date suggestion process.
 * - SuggestDueDateInput - The input type for the suggestion function.
 * - SuggestDueDateOutput - The return type for the suggestion function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const SuggestDueDateInputSchema = z.object({
  todoTitle: z.string().describe('The title or main content of the to-do task.'),
  todoDescription: z.string().optional().describe('Additional details or context for the task.'),
  currentDate: z.string().describe('The current date in ISO format.'),
});
export type SuggestDueDateInput = z.infer<typeof SuggestDueDateInputSchema>;

const SuggestDueDateOutputSchema = z.object({
  dueSuggestion: z.string().describe('A realistic suggested due date in ISO format.'),
  reason: z.string().describe('A short explanation for why this date was suggested.'),
});
export type SuggestDueDateOutput = z.infer<typeof SuggestDueDateOutputSchema>;

const suggestDueDatePrompt = ai.definePrompt({
  name: 'suggestDueDatePrompt',
  input: { schema: SuggestDueDateInputSchema },
  output: { schema: SuggestDueDateOutputSchema },
  prompt: `You are an intelligent productivity assistant.
Based on the task details and today's date, suggest a realistic due date.
Consider typical productivity timelines and the complexity implied by the task.

Today's Date:
{{{currentDate}}}

Task:
{{{todoTitle}}}
Description:
{{{todoDescription}}}

Return JSON:
{
  "dueSuggestion": "ISO date format",
  "reason": "short explanation"
}`,
});

const suggestDueDateFlow = ai.defineFlow(
  {
    name: 'suggestDueDateFlow',
    inputSchema: SuggestDueDateInputSchema,
    outputSchema: SuggestDueDateOutputSchema,
  },
  async (input) => {
    const { output } = await suggestDueDatePrompt(input);
    if (!output) throw new Error('Failed to suggest a due date');
    return output;
  }
);

export async function suggestDueDate(input: SuggestDueDateInput): Promise<SuggestDueDateOutput> {
  return suggestDueDateFlow(input);
}
