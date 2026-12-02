export type GenerationSource = 'gemini' | 'openai' | 'local_heuristic' | 'user' | 'pending';

export interface UserProfile {
  displayName: string;
  bio: string;
  lifeStage: string;
  location: string;
  coreValues: string[];
  voicePreference: string;
  updatedAt?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  createdAt: string;
  profile: UserProfile;
}

export interface SystemStatus {
  aiConfigured: boolean;
  activeAIProvider: 'gemini' | 'openai' | 'none';
  aiModel: string | null;
  allowLocalSynthesisFallback: boolean;
  smtpConfigured: boolean;
  voiceCapabilities: {
    browserSpeechRecognition: boolean;
    browserSpeechSynthesis: boolean;
    realtimeVoiceApiConfigured: boolean;
    architectureReadyForRealtime: boolean;
  };
  requiredEnvVars: Array<{
    key: string;
    configured: boolean;
    purpose: string;
    optionalIf?: string;
  }>;
}

export interface FollowUpAnswer {
  question: string;
  answer: string;
}

export interface Exploration {
  id: string;
  userId: string;
  title: string;
  rawTranscript: string;
  summary: string;
  status: string;
  decisionQuestion: string;
  goals: string[];
  fears: string[];
  circumstances: string[];
  constraints: string[];
  knownFacts: string[];
  assumptions: string[];
  followUpQuestions: string[];
  followUpAnswers: FollowUpAnswer[];
  generationSource: GenerationSource;
  isSaved: boolean;
  createdAt: string;
  updatedAt: string;
  scenarioCount?: number;
  branchCount?: number;
  echoCount?: number;
}

export interface ScenarioEvent {
  id: string;
  scenarioId: string;
  yearOffset: number;
  timeframeLabel: string;
  title: string;
  description: string;
  category: string;
  emotionalWeight: string;
  isMilestone: boolean;
  isAssumption: boolean;
  sortOrder: number;
}

export interface Scenario {
  id: string;
  explorationId: string;
  userId: string;
  parentScenarioId: string | null;
  branchId: string | null;
  slotIndex: number;
  title: string;
  tagline: string;
  pivotalChoice: string;
  horizonYears: number;
  tone: string;
  personaName: string;
  personaVoiceStyle: string;
  personaBackstory: string;
  opportunities: string[];
  difficulties: string[];
  sacrifices: string[];
  knownFacts: string[];
  assumptions: string[];
  generationSource: GenerationSource;
  isSaved: boolean;
  createdAt: string;
  events: ScenarioEvent[];
  explorationTitle?: string;
}

export interface RealityBranch {
  id: string;
  explorationId: string;
  sourceScenarioId: string;
  targetScenarioId: string;
  forkPointEventId: string | null;
  changedDecision: string;
  rationale: string;
  createdAt: string;
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'future_self' | 'system';
  content: string;
  inputMode: 'voice' | 'text';
  generationSource: GenerationSource;
  createdAt: string;
}

export interface Conversation {
  id: string;
  explorationId: string;
  scenarioId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface EchoMessage {
  id: string;
  explorationId: string;
  scenarioId: string;
  title: string;
  contextPrompt: string;
  transcript: string;
  emotionalTone: string;
  durationSeconds: number;
  voicePitch: number;
  voiceRate: number;
  playCount: number;
  lastPlayedAt: string | null;
  generationSource: GenerationSource;
  createdAt: string;
}

export interface ReflectionMirror {
  id: string;
  explorationId: string;
  sharedLessons: string[];
  comparedOpportunities: Array<{
    scenarioTitle: string;
    coreGain: string;
    conditionsRequired: string;
  }>;
  comparedSacrifices: Array<{
    scenarioTitle: string;
    coreCost: string;
    whoBearsIt: string;
  }>;
  potentialRegrets: string[];
  unresolvedQuestions: string[];
  userNotes: string;
  emotionalResonance: string;
  generationSource: GenerationSource;
  updatedAt: string;
}

export interface ExplorationBundle {
  exploration: Exploration;
  scenarios: Scenario[];
  branches: RealityBranch[];
  echoes: EchoMessage[];
  reflection: ReflectionMirror | null;
}
