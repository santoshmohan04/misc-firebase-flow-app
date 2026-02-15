'use server';
/**
 * @fileOverview A flow for parsing natural language search queries into structured filters.
 *
 * - parseSearchQuery - A function that handles the query parsing process.
 * - ParseSearchInput - The input type for the parsing function.
 * - ParseSearchOutput - The return type for the parsing function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const ParseSearchInputSchema = z.object({
  searchQuery: z.string().describe('The natural language search query from the user.'),
});
export type ParseSearchInput = z.infer<typeof ParseSearchInputSchema>;

const ParseSearchOutputSchema = z.object({
  keywords: z.array(z.string()).describe('List of extracted keywords.'),
  tags: z.array(z.string()).describe('List of extracted tags or categories.'),
  priority: z.enum(['low', 'medium', 'high']).nullable().describe('Extracted priority level.'),
  entityType: z.enum(['note', 'todo', 'conversation', 'all']).describe('The type of data to search for.'),
});
export type ParseSearchOutput = z.infer<typeof ParseSearchOutputSchema>;

const parseSearchQueryPrompt = ai.definePrompt({
  name: 'parseSearchQueryPrompt',
  input: { schema: ParseSearchInputSchema },
  output: { schema: ParseSearchOutputSchema },
  prompt: `You are an intelligent search assistant.
Convert the following natural language search query into structured filters.

Search Query:
{{{searchQuery}}}

Return JSON in this format:
{
  "keywords": ["word1", "word2"],
  "tags": ["tag1"],
  "priority": "low | medium | high | null",
  "entityType": "note | todo | conversation | all"
}`,
});

const parseSearchQueryFlow = ai.defineFlow(
  {
    name: 'parseSearchQueryFlow',
    inputSchema: ParseSearchInputSchema,
    outputSchema: ParseSearchOutputSchema,
  },
  async (input) => {
    const { output } = await parseSearchQueryPrompt(input);
    if (!output) throw new Error('Failed to parse search query');
    return output;
  }
);

export async function parseSearchQuery(input: ParseSearchInput): Promise<ParseSearchOutput> {
  return parseSearchQueryFlow(input);
}
