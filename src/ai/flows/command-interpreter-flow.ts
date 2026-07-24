'use server';
/**
 * @fileOverview Optimized flow for interpreting natural language commands.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const CommandInterpreterInputSchema = z.object({
  commandInput: z.string().describe('The natural language instruction from the user.'),
});
export type CommandInterpreterInput = z.infer<typeof CommandInterpreterInputSchema>;

const CommandInterpreterOutputSchema = z.object({
  action: z.enum(['create_note', 'create_todo', 'open_ai', 'search', 'change_theme']).describe('The identified action to perform.'),
  title: z.string().nullable().describe('The title for the entity if applicable.'),
  content: z.string().nullable().describe('The body content for the entity if applicable.'),
});
export type CommandInterpreterOutput = z.infer<typeof CommandInterpreterOutputSchema>;

const commandInterpreterPrompt = ai.definePrompt({
  name: 'commandInterpreterPrompt',
  input: { schema: CommandInterpreterInputSchema },
  output: { schema: CommandInterpreterOutputSchema },
  config: {
    maxOutputTokens: 300,
  },
  system: 'You are a command interpreter for a productivity app. Convert user instructions into structured actions.',
  prompt: `Interpret this user command: {{{commandInput}}}`,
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
