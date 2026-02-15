'use server';
/**
 * @fileOverview A flow for rewriting user notes in a professional tone.
 *
 * - rewriteNote - A function that handles the rewriting process.
 * - RewriteNoteInput - The input type for the rewriting function.
 * - RewriteNoteOutput - The return type for the rewriting function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const RewriteNoteInputSchema = z.object({
  title: z.string().describe('The title of the note.'),
  content: z.string().describe('The content of the note.'),
});
export type RewriteNoteInput = z.infer<typeof RewriteNoteInputSchema>;

const RewriteNoteOutputSchema = z.object({
  rewrittenContent: z.string().describe('The note rewritten in a professional and structured tone.'),
});
export type RewriteNoteOutput = z.infer<typeof RewriteNoteOutputSchema>;

const rewriteNotePrompt = ai.definePrompt({
  name: 'rewriteNotePrompt',
  input: { schema: RewriteNoteInputSchema },
  output: { schema: RewriteNoteOutputSchema },
  prompt: `You are an expert professional editor.
Rewrite the following note in a professional and structured tone.
Improve clarity and organization.
Do not change the meaning.
Ensure the output is concise yet comprehensive.

Note Title: {{{title}}}
Note Content: {{{content}}}`,
});

const rewriteNoteFlow = ai.defineFlow(
  {
    name: 'rewriteNoteFlow',
    inputSchema: RewriteNoteInputSchema,
    outputSchema: RewriteNoteOutputSchema,
  },
  async (input) => {
    const { output } = await rewriteNotePrompt(input);
    if (!output) throw new Error('Failed to generate professional rewrite');
    return output;
  }
);

export async function rewriteNote(input: RewriteNoteInput): Promise<RewriteNoteOutput> {
  return rewriteNoteFlow(input);
}
