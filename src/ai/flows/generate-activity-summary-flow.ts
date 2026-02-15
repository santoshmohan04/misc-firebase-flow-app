'use server';
/**
 * @fileOverview A flow for generating concise, human-readable activity summaries.
 *
 * - generateActivitySummary - A function that handles the summary generation process.
 * - ActivitySummaryInput - The input type for the summary function.
 * - ActivitySummaryOutput - The return type for the summary function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const ActivitySummaryInputSchema = z.object({
  eventType: z.string().describe('The type of event that occurred (e.g., "create_note", "update_todo").'),
  eventMetadata: z.string().describe('Additional JSON or text metadata about the event.'),
});
export type ActivitySummaryInput = z.infer<typeof ActivitySummaryInputSchema>;

const ActivitySummaryOutputSchema = z.object({
  summary: z.string().describe('A human-readable summary of the activity, under 20 words.'),
});
export type ActivitySummaryOutput = z.infer<typeof ActivitySummaryOutputSchema>;

const activitySummaryPrompt = ai.definePrompt({
  name: 'activitySummaryPrompt',
  input: { schema: ActivitySummaryInputSchema },
  output: { schema: ActivitySummaryOutputSchema },
  prompt: `Generate a short human-readable activity summary based on this event:

Event Type: {{{eventType}}}
Metadata: {{{eventMetadata}}}

Keep it under 20 words.
Be direct and professional.`,
});

const generateActivitySummaryFlow = ai.defineFlow(
  {
    name: 'generateActivitySummaryFlow',
    inputSchema: ActivitySummaryInputSchema,
    outputSchema: ActivitySummaryOutputSchema,
  },
  async (input) => {
    const { output } = await activitySummaryPrompt(input);
    if (!output) throw new Error('Failed to generate activity summary');
    return output;
  }
);

export async function generateActivitySummary(input: ActivitySummaryInput): Promise<ActivitySummaryOutput> {
  return generateActivitySummaryFlow(input);
}
