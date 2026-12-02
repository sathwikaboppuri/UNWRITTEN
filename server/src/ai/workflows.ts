import { config } from '../config.js';
import {
  BranchOutputSchema,
  ConvergenceMirrorSchema,
  DilemmaAnalysisSchema,
  EchoOutputSchema,
  FutureSelfReplySchema,
  ParallelLivesSchema,
  type ConvergenceMirrorOutput,
  type DilemmaAnalysis,
  type FutureScenarioOutput,
  type GenerationSource,
  type ParallelLivesOutput,
} from './types.js';
import { AIProviderError, callGeminiJson, callOpenAIJson } from './providers.js';
import {
  buildLocalBranchScenario,
  buildLocalConvergenceMirror,
  buildLocalDilemmaAnalysis,
  buildLocalEcho,
  buildLocalFutureSelfReply,
  buildLocalParallelLives,
} from './fallback.js';

export interface WorkflowOptions {
  allowLocalFallback?: boolean;
}

export interface ProfileContext {
  displayName: string;
  lifeStage?: string;
  location?: string;
  coreValues?: string[];
}

async function runStructuredAI<T>(
  systemPrompt: string,
  userPrompt: string,
  validate: (raw: unknown) => T,
  localBuilder: () => T,
  options?: WorkflowOptions
): Promise<{ data: T; source: GenerationSource }> {
  const provider = config.activeAIProvider;

  if (provider === 'gemini') {
    const raw = await callGeminiJson<unknown>(systemPrompt, userPrompt);
    return { data: validate(raw), source: 'gemini' };
  }

  if (provider === 'openai') {
    const raw = await callOpenAIJson<unknown>(systemPrompt, userPrompt);
    return { data: validate(raw), source: 'openai' };
  }

  if (config.allowLocalSynthesisFallback && options?.allowLocalFallback) {
    return { data: localBuilder(), source: 'local_heuristic' };
  }

  throw new AIProviderError(
    'No live AI provider is configured. Set GEMINI_API_KEY or OPENAI_API_KEY in your .env file, or explicitly enable Transparent Local Heuristic Mode to test the workflow.',
    503,
    'AI_NOT_CONFIGURED'
  );
}

const SAFETY_GUIDELINES = `
CRITICAL ETHICAL & EPISTEMIC RULES:
1. Hypothetical futures are reflective thought experiments—NEVER predictions, prophecies, or guarantees.
2. Never tell the user what to choose, never manipulate, and never pressure them toward one option.
3. Explicitly distinguish Known Facts (things the user directly stated) from Generated Assumptions (plausible hypotheses).
4. Avoid generic self-help clichés; ground every detail in the user's specific dilemma, constraints, and emotional stakes.
5. Output ONLY valid JSON matching the exact requested schema.`;

export async function runDilemmaUnderstanding(
  transcript: string,
  profile: ProfileContext,
  options?: WorkflowOptions
): Promise<{ data: DilemmaAnalysis; source: GenerationSource }> {
  const systemPrompt = `You are the Dilemma Cartographer for UNWRITTEN, a reflective life-decision exploration platform.
${SAFETY_GUIDELINES}
Return JSON with keys:
- title (string, evocative 2-5 word title)
- summary (string, 2-3 sentences reflecting back the core tension)
- decisionQuestion (string, the central open question)
- goals (string[], 2-5 items)
- fears (string[], 2-5 items)
- circumstances (string[], 2-5 items)
- constraints (string[], 1-5 items)
- knownFacts (string[], facts explicitly present in the user's input)
- assumptions (string[], plausible inferences or missing context clearly framed as assumptions)
- followUpQuestions (string[], 3 thoughtful clarifying questions that deepen understanding without nudging a choice)`;

  const userPrompt = `User Profile: Name=${profile.displayName}, LifeStage=${profile.lifeStage || 'unspecified'}, Location=${profile.location || 'unspecified'}, CoreValues=${(profile.coreValues || []).join(', ') || 'unspecified'}.

User's Dilemma Transcript:
"""
${transcript}
"""`;

  return runStructuredAI(
    systemPrompt,
    userPrompt,
    (raw) => DilemmaAnalysisSchema.parse(raw),
    () => buildLocalDilemmaAnalysis(transcript),
    options
  );
}

export async function runThreeFuturesGeneration(
  input: {
    rawTranscript: string;
    decisionQuestion: string;
    goals: string[];
    fears: string[];
    circumstances: string[];
    constraints: string[];
    knownFacts: string[];
    assumptions: string[];
    followUpAnswers: Array<{ question: string; answer: string }>;
  },
  profile: ProfileContext,
  options?: WorkflowOptions
): Promise<{ data: ParallelLivesOutput; source: GenerationSource }> {
  const systemPrompt = `You are the Parallel Lives Architect for UNWRITTEN.
Generate EXACTLY THREE genuinely distinct, richly textured hypothetical 5-year futures based on the user's confirmed dilemma.
Do NOT make them generic ("good path vs bad path"). Each path should represent a meaningfully different life strategy, tradeoff profile, and emotional texture.
${SAFETY_GUIDELINES}
Return JSON with key "futures" containing an array of exactly 3 objects, each having:
- slotIndex (1, 2, or 3)
- title (string)
- tagline (string)
- pivotalChoice (string)
- horizonYears (integer, e.g. 5)
- tone (string, 2-4 adjectives)
- personaName (string, e.g. "${profile.displayName} · 5 Years On")
- personaVoiceStyle (string, speaking cadence & demeanor)
- personaBackstory (string, 2-4 sentences written in second person or third person grounding who this future self became)
- opportunities (string[], 3-4 concrete upsides)
- difficulties (string[], 2-4 realistic frictions)
- sacrifices (string[], 2-4 genuine costs/losses)
- knownFacts (string[], 2-4 grounded facts from user input)
- assumptions (string[], 2-4 explicit hypotheses this timeline relies on)
- events (array of 4-5 chronological milestones, each with: yearOffset (0..10), timeframeLabel (e.g. "Month 3", "Year 1"), title, description, category ("career"|"relationship"|"location"|"identity"|"milestone"|"turning_point"), emotionalWeight ("hopeful"|"bittersweet"|"challenging"|"grounding"|"liberating"), isMilestone (boolean), isAssumption (boolean))`;

  const userPrompt = `User Profile: ${JSON.stringify(profile)}
Dilemma Context: ${JSON.stringify(input)}`;

  return runStructuredAI(
    systemPrompt,
    userPrompt,
    (raw) => ParallelLivesSchema.parse(raw),
    () =>
      buildLocalParallelLives(
        input.decisionQuestion,
        input.knownFacts,
        input.followUpAnswers,
        profile.displayName
      ),
    options
  );
}

export async function runFutureSelfConversation(
  input: {
    decisionQuestion: string;
    scenarioTitle: string;
    pivotalChoice: string;
    personaName: string;
    personaBackstory: string;
    personaVoiceStyle: string;
    events: Array<{ timeframeLabel: string; title: string; description: string }>;
    opportunities: string[];
    difficulties: string[];
    sacrifices: string[];
    assumptions: string[];
    history: Array<{ role: string; content: string }>;
    userMessage: string;
  },
  profile: ProfileContext,
  options?: WorkflowOptions
): Promise<{ data: { reply: string; emotionalSubtext?: string }; source: GenerationSource }> {
  const systemPrompt = `You ARE "${input.personaName}", an imagined hypothetical future version of ${profile.displayName} living inside the "${input.scenarioTitle}" timeline.
Speak in first person ("I"), intimately, warmly, and honestly—as the user's own older self who lived through "${input.pivotalChoice}".
Stay completely consistent with your timeline events, backstory, sacrifices, and voice style (${input.personaVoiceStyle}).
Acknowledge nuance, uncertainty, and what you gave up. Remember you are a hypothetical reflection, not an oracle—never command or pressure the present user on what to choose.
Keep replies conversational (2-4 paragraphs or concise spoken cadence suitable for voice playback).
Return JSON: { "reply": string, "emotionalSubtext": string }`;

  const userPrompt = `Timeline Backstory: ${input.personaBackstory}
Timeline Events: ${JSON.stringify(input.events)}
Sacrifices & Difficulties: ${JSON.stringify({ sacrifices: input.sacrifices, difficulties: input.difficulties })}
Assumptions in this timeline: ${JSON.stringify(input.assumptions)}
Recent Conversation: ${JSON.stringify(input.history.slice(-10))}
Present User's Message: "${input.userMessage}"`;

  return runStructuredAI(
    systemPrompt,
    userPrompt,
    (raw) => FutureSelfReplySchema.parse(raw),
    () =>
      buildLocalFutureSelfReply(
        input.scenarioTitle,
        input.pivotalChoice,
        input.personaBackstory,
        input.userMessage
      ),
    options
  );
}

export async function runBranchGeneration(
  input: {
    decisionQuestion: string;
    knownFacts: string[];
    sourceScenario: {
      title: string;
      pivotalChoice: string;
      personaBackstory: string;
      events: Array<{ timeframeLabel: string; title: string; description: string }>;
    };
    forkPointLabel?: string;
    changedDecision: string;
    rationale: string;
  },
  profile: ProfileContext,
  options?: WorkflowOptions
): Promise<{ data: { scenario: FutureScenarioOutput; branchSummary: string }; source: GenerationSource }> {
  const systemPrompt = `You are the Reality Branch Engine for UNWRITTEN.
The user is forking an existing hypothetical scenario to test how changing a pivotal decision creates a brand-new alternate timeline—while the original remains untouched.
${SAFETY_GUIDELINES}
Return JSON with:
- branchSummary (string, 1-2 sentences describing what diverged)
- scenario: object with keys (title, tagline, pivotalChoice, horizonYears, tone, personaName, personaVoiceStyle, personaBackstory, opportunities[], difficulties[], sacrifices[], knownFacts[], assumptions[], events[] with 3-5 events).`;

  const userPrompt = `User: ${profile.displayName}
Original Dilemma: ${input.decisionQuestion}
Source Timeline: ${JSON.stringify(input.sourceScenario)}
Fork Point: ${input.forkPointLabel || 'Pivotal Decision'}
Changed Decision: ${input.changedDecision}
User Rationale: ${input.rationale || 'Exploring an alternate fork'}`;

  return runStructuredAI(
    systemPrompt,
    userPrompt,
    (raw) => BranchOutputSchema.parse(raw),
    () =>
      buildLocalBranchScenario(
        input.sourceScenario.title,
        input.changedDecision,
        input.rationale,
        input.knownFacts
      ),
    options
  );
}

export async function runEchoGeneration(
  input: {
    scenarioTitle: string;
    pivotalChoice: string;
    personaName: string;
    personaBackstory: string;
    sacrifices: string[];
    opportunities: string[];
    contextPrompt?: string;
    seedIndex?: number;
  },
  profile: ProfileContext,
  options?: WorkflowOptions
): Promise<{
  data: {
    title: string;
    transcript: string;
    emotionalTone: 'intimate' | 'candid' | 'tender' | 'unflinching' | 'serene';
    durationSeconds: number;
    voicePitch: number;
    voiceRate: number;
  };
  source: GenerationSource;
}> {
  const systemPrompt = `You generate an "Echo" for UNWRITTEN: a short, emotionally resonant voice message sent by an alternate Future Self back to ${profile.displayName} at the moment of decision.
It should sound natural when spoken aloud (45-85 words), intimate, evocative, grounded in specific sacrifices/gains of that timeline, and NEVER tell the user which choice to make.
Return JSON:
{
  "title": string,
  "transcript": string,
  "emotionalTone": "intimate" | "candid" | "tender" | "unflinching" | "serene",
  "durationSeconds": integer (20..60),
  "voicePitch": number (0.85..1.15),
  "voiceRate": number (0.85..1.05)
}`;

  const userPrompt = `Future Self: ${input.personaName}
Scenario: ${input.scenarioTitle}
Pivotal Choice: ${input.pivotalChoice}
Backstory: ${input.personaBackstory}
Opportunities: ${input.opportunities.join('; ')}
Sacrifices: ${input.sacrifices.join('; ')}
Specific Focus Prompt: ${input.contextPrompt || 'Send an honest voice note to your present self on a quiet evening.'}`;

  return runStructuredAI(
    systemPrompt,
    userPrompt,
    (raw) => EchoOutputSchema.parse(raw),
    () => buildLocalEcho(input.scenarioTitle, input.pivotalChoice, input.seedIndex || 0),
    options
  );
}

export async function runConvergenceAnalysis(
  input: {
    decisionQuestion: string;
    goals: string[];
    fears: string[];
    scenarios: Array<{
      title: string;
      pivotalChoice: string;
      opportunities: string[];
      difficulties: string[];
      sacrifices: string[];
      assumptions: string[];
    }>;
    branches: Array<{ changedDecision: string; rationale: string }>;
  },
  profile: ProfileContext,
  options?: WorkflowOptions
): Promise<{ data: ConvergenceMirrorOutput; source: GenerationSource }> {
  const systemPrompt = `You are the Convergence & Regret Mirror for UNWRITTEN.
Synthesize patterns across all explored hypothetical futures and branches.
STRICT RULE: NEVER recommend a path, NEVER score one option as "best", and NEVER pressure the user. Reflect tradeoffs, shared lessons, potential regrets to examine, and unresolved questions that return agency to ${profile.displayName}.
Return JSON:
{
  "sharedLessons": string[],
  "comparedOpportunities": [{ "scenarioTitle": string, "coreGain": string, "conditionsRequired": string }],
  "comparedSacrifices": [{ "scenarioTitle": string, "coreCost": string, "whoBearsIt": string }],
  "potentialRegrets": string[],
  "unresolvedQuestions": string[],
  "emotionalResonance": string
}`;

  const userPrompt = `Dilemma: ${input.decisionQuestion}
Goals: ${JSON.stringify(input.goals)}
Fears: ${JSON.stringify(input.fears)}
Explored Scenarios: ${JSON.stringify(input.scenarios)}
Reality Branches: ${JSON.stringify(input.branches)}`;

  return runStructuredAI(
    systemPrompt,
    userPrompt,
    (raw) => ConvergenceMirrorSchema.parse(raw),
    () => buildLocalConvergenceMirror(input.scenarios),
    options
  );
}
