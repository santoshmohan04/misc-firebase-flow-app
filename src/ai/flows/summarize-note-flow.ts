'use server';
/**
 * @fileOverview A flow for summarizing user notes.
 *
 * - summarizeNote - A function that handles the summarization process.
 * - SummarizeNoteInput - The input type for the summarization function.
 * - SummarizeNoteOutput - The return type for the summarization function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const SummarizeNoteInputSchema = z.object({
  title: z.string().describe('The title of the note.'),
  content: z.string().describe('The content of the note.'),
});
export type SummarizeNoteInput = z.infer<typeof SummarizeNoteInputSchema>;

const SummarizeNoteOutputSchema = z.object({
  summary: z.string().describe('The concise summary of the note.'),
});
export type SummarizeNoteOutput = z.infer<typeof SummarizeNoteOutputSchema>;

const summarizeNotePrompt = ai.definePrompt({
  name: 'summarizeNotePrompt',
  input: { schema: SummarizeNoteInputSchema },
  output: { schema: SummarizeNoteOutputSchema },
  prompt: `You are an intelligent productivity assistant.
Summarize the provided note clearly and concisely.
Preserve important facts, dates, and action items.
Do not invent information.

Note Title: {{{title}}}
Note Content: {{{content}}}`,
});

const summarizeNoteFlow = ai.defineFlow(
  {
    name: 'summarizeNoteFlow',
    inputSchema: SummarizeNoteInputSchema,
    outputSchema: SummarizeNoteOutputSchema,
  },
  async (input) => {
    const { output } = await summarizeNotePrompt(input);
    if (!output) throw new Error('Failed to generate summary');
    return output;
  }
);

export async function summarizeNote(input: SummarizeNoteInput): Promise<SummarizeNoteOutput> {
  return summarizeNoteFlow(input);
}
