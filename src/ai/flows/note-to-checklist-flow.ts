'use server';
/**
 * @fileOverview A flow for converting note content into a structured checklist.
 *
 * - noteToChecklist - A function that handles the conversion process.
 * - NoteToChecklistInput - The input type for the conversion function.
 * - NoteToChecklistOutput - The return type for the conversion function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const NoteToChecklistInputSchema = z.object({
  title: z.string().describe('The title of the note.'),
  content: z.string().describe('The content of the note.'),
});
export type NoteToChecklistInput = z.infer<typeof NoteToChecklistInputSchema>;

const ChecklistItemSchema = z.object({
  label: z.string().describe('A single item in the checklist.'),
});

const NoteToChecklistOutputSchema = z.object({
  title: z.string().describe('The title for the checklist.'),
  items: z.array(ChecklistItemSchema).describe('The list of checklist items.'),
});
export type NoteToChecklistOutput = z.infer<typeof NoteToChecklistOutputSchema>;

const noteToChecklistPrompt = ai.definePrompt({
  name: 'noteToChecklistPrompt',
  input: { schema: NoteToChecklistInputSchema },
  output: { schema: NoteToChecklistOutputSchema },
  prompt: `You are a meticulous organizer.
Convert the following content into a structured checklist.
Return JSON in this format:

{
  "title": "string",
  "items": [
    { "label": "string" }
  ]
}

Note Title: {{{title}}}
Note Content: {{{content}}}`,
});

const noteToChecklistFlow = ai.defineFlow(
  {
    name: 'noteToChecklistFlow',
    inputSchema: NoteToChecklistInputSchema,
    outputSchema: NoteToChecklistOutputSchema,
  },
  async (input) => {
    const { output } = await noteToChecklistPrompt(input);
    if (!output) throw new Error('Failed to generate checklist');
    return output;
  }
);

export async function noteToChecklist(input: NoteToChecklistInput): Promise<NoteToChecklistOutput> {
  return noteToChecklistFlow(input);
}
