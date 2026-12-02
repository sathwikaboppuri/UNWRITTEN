import { z } from 'zod';

export type GenerationSource = 'gemini' | 'openai' | 'local_heuristic';

export const DilemmaAnalysisSchema = z.object({
  title: z.string().min(3),
  summary: z.string().min(10),
  decisionQuestion: z.string().min(5),
  goals: z.array(z.string()).min(1).max(6),
  fears: z.array(z.string()).min(1).max(6),
  circumstances: z.array(z.string()).min(1).max(6),
  constraints: z.array(z.string()).min(1).max(6),
  knownFacts: z.array(z.string()).min(1).max(8),
  assumptions: z.array(z.string()).min(1).max(8),
  followUpQuestions: z.array(z.string()).min(2).max(4),
});

export type DilemmaAnalysis = z.infer<typeof DilemmaAnalysisSchema>;

export const ScenarioEventOutputSchema = z.object({
  yearOffset: z.number().int().min(0).max(30),
  timeframeLabel: z.string().min(2),
  title: z.string().min(3),
  description: z.string().min(10),
  category: z.enum(['career', 'relationship', 'location', 'identity', 'milestone', 'turning_point']),
  emotionalWeight: z.enum(['hopeful', 'bittersweet', 'challenging', 'grounding', 'liberating']),
  isMilestone: z.boolean(),
  isAssumption: z.boolean(),
});

export const FutureScenarioOutputSchema = z.object({
  slotIndex: z.number().int().min(1).max(3).optional(),
  title: z.string().min(3),
  tagline: z.string().min(5),
  pivotalChoice: z.string().min(5),
  horizonYears: z.number().int().min(1).max(20),
  tone: z.string().min(2),
  personaName: z.string().min(2),
  personaVoiceStyle: z.string().min(3),
  personaBackstory: z.string().min(15),
  opportunities: z.array(z.string()).min(2).max(5),
  difficulties: z.array(z.string()).min(2).max(5),
  sacrifices: z.array(z.string()).min(2).max(5),
  knownFacts: z.array(z.string()).min(1).max(6),
  assumptions: z.array(z.string()).min(2).max(6),
  events: z.array(ScenarioEventOutputSchema).min(3).max(7),
});

export const ParallelLivesSchema = z.object({
  futures: z.array(FutureScenarioOutputSchema).length(3),
});

export type ParallelLivesOutput = z.infer<typeof ParallelLivesSchema>;
export type FutureScenarioOutput = z.infer<typeof FutureScenarioOutputSchema>;

export const FutureSelfReplySchema = z.object({
  reply: z.string().min(5),
  emotionalSubtext: z.string().optional(),
});

export const BranchOutputSchema = z.object({
  scenario: FutureScenarioOutputSchema,
  branchSummary: z.string().min(5),
});

export const EchoOutputSchema = z.object({
  title: z.string().min(3),
  transcript: z.string().min(20),
  emotionalTone: z.enum(['intimate', 'candid', 'tender', 'unflinching', 'serene']),
  durationSeconds: z.number().int().min(15).max(120),
  voicePitch: z.number().min(0.75).max(1.3),
  voiceRate: z.number().min(0.78).max(1.12),
});

export const ConvergenceMirrorSchema = z.object({
  sharedLessons: z.array(z.string()).min(2).max(6),
  comparedOpportunities: z.array(
    z.object({
      scenarioTitle: z.string(),
      coreGain: z.string(),
      conditionsRequired: z.string(),
    })
  ).min(2),
  comparedSacrifices: z.array(
    z.object({
      scenarioTitle: z.string(),
      coreCost: z.string(),
      whoBearsIt: z.string(),
    })
  ).min(2),
  potentialRegrets: z.array(z.string()).min(2).max(6),
  unresolvedQuestions: z.array(z.string()).min(2).max(6),
  emotionalResonance: z.string().min(10),
});

export type ConvergenceMirrorOutput = z.infer<typeof ConvergenceMirrorSchema>;
