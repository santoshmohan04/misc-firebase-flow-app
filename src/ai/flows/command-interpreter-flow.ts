'use server';
/**
 * @fileOverview A flow for interpreting natural language commands into structured actions.
 *
 * - interpretCommand - A function that handles the command interpretation process.
 * - CommandInterpreterInput - The input type for the interpretation function.
 * - CommandInterpreterOutput - The return type for the interpretation function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const CommandInterpreterInputSchema = z.object({
  commandInput: z.string().describe('The natural language instruction from the user.'),
});
export type CommandInterpreterInput = z.infer<typeof CommandInterpreterInputSchema>;

const CommandInterpreterOutputSchema = z.object({
  action: z.enum(['create_note', 'create_todo', 'open_ai', 'search', 'change_theme']).describe('The identified action to perform.'),
  title: z.string().nullable().describe('The title for the entity if applicable (e.g., note title, task name).'),
  content: z.string().nullable().describe('The body content for the entity if applicable.'),
});
export type CommandInterpreterOutput = z.infer<typeof CommandInterpreterOutputSchema>;

const commandInterpreterPrompt = ai.definePrompt({
  name: 'commandInterpreterPrompt',
  input: { schema: CommandInterpreterInputSchema },
  output: { schema: CommandInterpreterOutputSchema },
  prompt: `You are a command interpreter for a productivity app.
Convert the user instruction into structured command JSON.

User input:
{{{commandInput}}}

Return JSON in this format:
{
  "action": "create_note | create_todo | open_ai | search | change_theme",
  "title": "string | null",
  "content": "string | null"
}`,
});

const commandInterpreterFlow = ai.defineFlow(
  {
    name: 'commandInterpreterFlow',
    inputSchema: CommandInterpreterInputSchema,
    outputSchema: CommandInterpreterOutputSchema,
  },
  async (input) => {
    const { output } = await commandInterpreterPrompt(input);
    if (!output) throw new Error('Failed to interpret command');
    return output;
  }
);

export async function interpretCommand(input: CommandInterpreterInput): Promise<CommandInterpreterOutput> {
  return commandInterpreterFlow(input);
}
