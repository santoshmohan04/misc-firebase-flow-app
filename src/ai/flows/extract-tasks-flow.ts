'use server';
/**
 * @fileOverview A flow for extracting actionable tasks from user notes.
 *
 * - extractTasks - A function that handles the task extraction process.
 * - ExtractTasksInput - The input type for the extraction function.
 * - ExtractTasksOutput - The return type for the extraction function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const ExtractTasksInputSchema = z.object({
  title: z.string().describe('The title of the note.'),
  content: z.string().describe('The content of the note.'),
});
export type ExtractTasksInput = z.infer<typeof ExtractTasksInputSchema>;

const TaskSchema = z.object({
  title: z.string().describe('Short, clear task title.'),
  description: z.string().optional().describe('Optional additional context.'),
  priority: z.enum(['low', 'medium', 'high']).describe('Task priority level.'),
  dueSuggestion: z.string().nullable().describe('Suggested due date if mentioned.'),
});

const ExtractTasksOutputSchema = z.object({
  tasks: z.array(TaskSchema).describe('A list of actionable tasks extracted from the note.'),
});
export type ExtractTasksOutput = z.infer<typeof ExtractTasksOutputSchema>;

const extractTasksPrompt = ai.definePrompt({
  name: 'extractTasksPrompt',
  input: { schema: ExtractTasksInputSchema },
  output: { schema: ExtractTasksOutputSchema },
  prompt: `You are an AI productivity assistant.
Extract clear actionable tasks from the provided note.
Return structured JSON only.
Each task must include:
- title (short, clear)
- description (optional, if needed)
- priority (low | medium | high)
- dueSuggestion (nullable string, if mentioned)

Do not include any text outside JSON.

Note Title: {{{title}}}
Note Content: {{{content}}}`,
});

const extractTasksFlow = ai.defineFlow(
  {
    name: 'extractTasksFlow',
    inputSchema: ExtractTasksInputSchema,
    outputSchema: ExtractTasksOutputSchema,
  },
  async (input) => {
    const { output } = await extractTasksPrompt(input);
    if (!output) throw new Error('Failed to extract tasks');
    return output;
  }
);

export async function extractTasks(input: ExtractTasksInput): Promise<ExtractTasksOutput> {
  return extractTasksFlow(input);
}
