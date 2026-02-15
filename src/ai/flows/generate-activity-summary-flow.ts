'use server';
/**
 * @fileOverview Optimized flow for activity summaries.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const ActivitySummaryInputSchema = z.object({
  eventType: z.string().describe('The type of event.'),
  eventMetadata: z.string().describe('Metadata about the event.'),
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
  config: {
    maxOutputTokens: 50,
  },
  system: 'Generate direct and professional activity summaries under 20 words based on system event data.',
  prompt: `Summarize this event:
Event Type: {{{eventType}}}
Metadata: {{{eventMetadata}}}`,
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
