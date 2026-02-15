'use server';
/**
 * @fileOverview A flow for summarizing AI chat conversations into contextual memories.
 *
 * - summarizeConversation - A function that handles the conversation summarization process.
 * - SummarizeConversationInput - The input type for the summarization function.
 * - SummarizeConversationOutput - The return type for the summarization function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const SummarizeConversationInputSchema = z.object({
  conversationMessages: z.string().describe('The concatenated messages of the conversation.'),
});
export type SummarizeConversationInput = z.infer<typeof SummarizeConversationInputSchema>;

const SummarizeConversationOutputSchema = z.object({
  summary: z.string().describe('The concise contextual memory of the conversation.'),
});
export type SummarizeConversationOutput = z.infer<typeof SummarizeConversationOutputSchema>;

const summarizeConversationPrompt = ai.definePrompt({
  name: 'summarizeConversationPrompt',
  input: { schema: SummarizeConversationInputSchema },
  output: { schema: SummarizeConversationOutputSchema },
  prompt: `Summarize the following conversation into a short contextual memory.
Preserve user intent, key decisions, and unresolved items.
Keep under 200 words.
Do not add extra commentary.

Conversation:
{{{conversationMessages}}}`,
});

const summarizeConversationFlow = ai.defineFlow(
  {
    name: 'summarizeConversationFlow',
    inputSchema: SummarizeConversationInputSchema,
    outputSchema: SummarizeConversationOutputSchema,
  },
  async (input) => {
    const { output } = await summarizeConversationPrompt(input);
    if (!output) throw new Error('Failed to generate conversation summary');
    return output;
  }
);

export async function summarizeConversation(input: SummarizeConversationInput): Promise<SummarizeConversationOutput> {
  return summarizeConversationFlow(input);
}
