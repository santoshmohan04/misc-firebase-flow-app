'use server';
/**
 * @fileOverview A flow for analyzing the urgency and priority of a to-do task.
 *
 * - analyzeTaskUrgency - A function that handles the urgency analysis process.
 * - AnalyzeTaskInput - The input type for the analysis function.
 * - AnalyzeTaskOutput - The return type for the analysis function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const AnalyzeTaskInputSchema = z.object({
  todoTitle: z.string().describe('The title or main content of the to-do task.'),
  todoDescription: z.string().optional().describe('Additional details or context for the task.'),
});
export type AnalyzeTaskInput = z.infer<typeof AnalyzeTaskInputSchema>;

const AnalyzeTaskOutputSchema = z.object({
  priority: z.enum(['low', 'medium', 'high']).describe('The determined urgency level.'),
  reason: z.string().describe('A short explanation for why this priority was chosen.'),
});
export type AnalyzeTaskOutput = z.infer<typeof AnalyzeTaskOutputSchema>;

const analyzeTaskUrgencyPrompt = ai.definePrompt({
  name: 'analyzeTaskUrgencyPrompt',
  input: { schema: AnalyzeTaskInputSchema },
  output: { schema: AnalyzeTaskOutputSchema },
  prompt: `You are an intelligent productivity assistant.
Analyze the following task and determine its urgency.

Task:
{{{todoTitle}}}
Description:
{{{todoDescription}}}

Return JSON:
{
  "priority": "low | medium | high",
  "reason": "short explanation"
}`,
});

const analyzeTaskUrgencyFlow = ai.defineFlow(
  {
    name: 'analyzeTaskUrgencyFlow',
    inputSchema: AnalyzeTaskInputSchema,
    outputSchema: AnalyzeTaskOutputSchema,
  },
  async (input) => {
    const { output } = await analyzeTaskUrgencyPrompt(input);
    if (!output) throw new Error('Failed to analyze task urgency');
    return output;
  }
);

export async function analyzeTaskUrgency(input: AnalyzeTaskInput): Promise<AnalyzeTaskOutput> {
  return analyzeTaskUrgencyFlow(input);
}
