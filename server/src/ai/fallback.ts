import type {
  ConvergenceMirrorOutput,
  DilemmaAnalysis,
  FutureScenarioOutput,
  ParallelLivesOutput,
} from './types.js';

function cleanSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 8);
}

function summarizeSnippet(text: string, maxLen = 110): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLen) return normalized;
  return `${normalized.slice(0, maxLen - 1).trim()}…`;
}

function extractThemes(text: string) {
  const lower = text.toLowerCase();
  const hasCareer = /job|career|startup|company|quit|offer|promote|work|founder|business|switch/.test(lower);
  const hasRelocation = /move|city|country|abroad|relocat|home|stay|leave|london|new york|berlin|tokyo/.test(lower);
  const hasRelationship = /partner|marry|relationship|family|kids|parents|love|together|break/.test(lower);
  const hasCreative = /art|music|write|book|film|studio|design|teach|phd|degree|school/.test(lower);
  return { hasCareer, hasRelocation, hasRelationship, hasCreative };
}

export function buildLocalDilemmaAnalysis(transcript: string): DilemmaAnalysis {
  const sentences = cleanSentences(transcript);
  const themes = extractThemes(transcript);
  const firstSentence = sentences[0] || summarizeSnippet(transcript, 90);

  const goals: string[] = [];
  const fears: string[] = [];
  const circumstances: string[] = [];
  const constraints: string[] = [];
  const knownFacts: string[] = [];

  for (const s of sentences) {
    const l = s.toLowerCase();
    if (/want|hope|dream|excites|goal|looking for|aim/.test(l)) goals.push(s);
    else if (/afraid|fear|worry|scared|anxious|regret|risk|lose/.test(l)) fears.push(s);
    else if (/must|can't|cannot|budget|savings|visa|parents|rent|debt|deadline|time/.test(l))
      constraints.push(s);
    else circumstances.push(s);
    knownFacts.push(summarizeSnippet(s, 140));
  }

  if (goals.length === 0) {
    goals.push('Align your next chapter with what matters most rather than defaulting out of habit.');
    if (themes.hasCareer) goals.push('Build meaningful momentum in your work without burning out.');
    if (themes.hasRelocation) goals.push('Choose a place to live that supports both ambition and belonging.');
  }

  if (fears.length === 0) {
    fears.push('Wondering years from now what the unchosen path might have felt like.');
    fears.push('Trading away hard-won stability or closeness for an uncertain outcome.');
  }

  if (circumstances.length === 0) {
    circumstances.push(`Current situation described: "${summarizeSnippet(transcript, 130)}"`);
  }

  if (constraints.length === 0) {
    constraints.push('Limited time, emotional bandwidth, and real-world financial or relational commitments.');
  }

  if (knownFacts.length === 0) {
    knownFacts.push(`User stated dilemma: "${summarizeSnippet(transcript, 140)}"`);
  }

  const title = themes.hasRelocation
    ? 'Roots vs. Horizon'
    : themes.hasCareer
      ? 'The Pivot Point'
      : themes.hasRelationship
        ? 'Between Two Promises'
        : 'Crossroads of Becoming';

  return {
    title,
    summary: `Local synthesis of your dilemma centered on: ${summarizeSnippet(firstSentence, 120)}`,
    decisionQuestion: firstSentence.endsWith('?')
      ? firstSentence
      : `How should you navigate this crossroads: ${summarizeSnippet(firstSentence, 100)}?`,
    goals: goals.slice(0, 4),
    fears: fears.slice(0, 4),
    circumstances: circumstances.slice(0, 4),
    constraints: constraints.slice(0, 4),
    knownFacts: knownFacts.slice(0, 5),
    assumptions: [
      'Assumption (local synthesis): You have roughly a 3–5 year window where this choice compounds.',
      'Assumption (local synthesis): Both stability and growth carry non-obvious emotional tradeoffs.',
      'Note: Configure GEMINI_API_KEY or OPENAI_API_KEY in .env for deep AI reasoning.',
    ],
    followUpQuestions: [
      'If nobody whose opinion you respect were watching, which option feels quietly truer right now?',
      'What concrete boundary—financial, relational, or timeline—cannot be compromised in the next 12 months?',
      'Which regret feels heavier to carry five years from now: trying and stumbling, or staying safe and wondering?',
    ],
  };
}

export function buildLocalParallelLives(
  decisionQuestion: string,
  knownFacts: string[],
  followUpAnswers: Array<{ question: string; answer: string }>,
  displayName: string
): ParallelLivesOutput {
  const anchorFact = knownFacts[0] || decisionQuestion;
  const answerNote =
    followUpAnswers.find((a) => a.answer.trim().length > 0)?.answer ||
    'balancing courage with responsibility';

  const futures: FutureScenarioOutput[] = [
    {
      slotIndex: 1,
      title: 'The Audacious Leap',
      tagline: 'You commit decisively to the unfamiliar path within 90 days.',
      pivotalChoice: `Act boldly on "${summarizeSnippet(decisionQuestion, 75)}" and accept short-term turbulence.`,
      horizonYears: 5,
      tone: 'electric, candid, hard-won',
      personaName: `${displayName} · Five Years Out (Leap)`,
      personaVoiceStyle: 'direct, warm, slightly weathered, unafraid of truth',
      personaBackstory: `You took the leap despite ${summarizeSnippet(answerNote, 80)}. The first year stripped away illusions, forced new resilience, and rebuilt your daily rhythm from scratch.`,
      opportunities: [
        'Accelerated self-authorship and skills forged under real stakes',
        'A network and daily life shaped by deliberate choice rather than inertia',
        'Freedom from the haunting "what if I had tried?" loop',
      ],
      difficulties: [
        'Six to eighteen months of acute uncertainty and uneven footing',
        'Outgrowing familiar routines faster than people around you expect',
      ],
      sacrifices: [
        'Predictable comfort and near-term financial or social ease',
        'Easy proximity to the version of life you left behind',
      ],
      knownFacts: knownFacts.slice(0, 3),
      assumptions: [
        'Assumption: You tolerate a bumpy first year without abandoning the core bet.',
        'Assumption: New allies appear once you commit visibly to the path.',
      ],
      events: [
        {
          yearOffset: 0,
          timeframeLabel: 'Month 3',
          title: 'Crossing the Threshold',
          description: `You make the irrevocable move grounded in "${summarizeSnippet(anchorFact, 70)}" and feel both vertigo and relief.`,
          category: 'turning_point',
          emotionalWeight: 'challenging',
          isMilestone: true,
          isAssumption: true,
        },
        {
          yearOffset: 1,
          timeframeLabel: 'Year 1',
          title: 'The Quiet Valley',
          description: 'Early novelty fades; unexpected friction tests whether your conviction was real or romanticized.',
          category: 'identity',
          emotionalWeight: 'bittersweet',
          isMilestone: true,
          isAssumption: true,
        },
        {
          yearOffset: 3,
          timeframeLabel: 'Year 3',
          title: 'First Real Compounding',
          description: 'Hard-won competence turns into momentum; people begin seeking you out for what you built.',
          category: 'career',
          emotionalWeight: 'hopeful',
          isMilestone: true,
          isAssumption: true,
        },
        {
          yearOffset: 5,
          timeframeLabel: 'Year 5',
          title: 'Hard-Won Ownership',
          description: 'Your life looks visibly different from your starting point—imperfect, scarred, unmistakably yours.',
          category: 'milestone',
          emotionalWeight: 'liberating',
          isMilestone: true,
          isAssumption: true,
        },
      ],
    },
    {
      slotIndex: 2,
      title: 'The Deepened Anchor',
      tagline: 'You stay rooted where you are, transforming the soil rather than uprooting.',
      pivotalChoice: `Stay anchored around "${summarizeSnippet(anchorFact, 70)}" and redesign your reality from inside existing commitments.`,
      horizonYears: 5,
      tone: 'grounded, tender, reflective',
      personaName: `${displayName} · Five Years Out (Anchor)`,
      personaVoiceStyle: 'steady, thoughtful, observant, measured',
      personaBackstory: `You chose depth over disruption, honoring ${summarizeSnippet(answerNote, 80)}. Stability became a platform for quiet reinvention—though an occasional restlessness still visits.`,
      opportunities: [
        'Deepening trust with the people and community already in your corner',
        'Compounding financial and emotional steadiness without starting at zero',
        'Space to craft mastery and boundaries inside a known landscape',
      ],
      difficulties: [
        'Resisting quiet complacency when familiar habits pull you back to the old script',
        'Occasional late-night curiosity about the bolder path not taken',
      ],
      sacrifices: [
        'The electric jolt of a clean slate in an unfamiliar arena',
        'Rapid external reinvention that only upheaval forces',
      ],
      knownFacts: knownFacts.slice(0, 3),
      assumptions: [
        'Assumption: Your current environment has room for meaningful internal change.',
        'Assumption: You actively renegotiate boundaries rather than passively coasting.',
      ],
      events: [
        {
          yearOffset: 0,
          timeframeLabel: 'Month 2',
          title: 'Drawing New Boundaries',
          description: 'You stay put, but refuse to stay unchanged—renegotiating time, expectations, and priorities.',
          category: 'turning_point',
          emotionalWeight: 'grounding',
          isMilestone: true,
          isAssumption: true,
        },
        {
          yearOffset: 2,
          timeframeLabel: 'Year 2',
          title: 'The Anchor Bears Weight',
          description: 'When an unexpected life storm hits, the roots you protected hold firm and carry you through.',
          category: 'relationship',
          emotionalWeight: 'bittersweet',
          isMilestone: true,
          isAssumption: true,
        },
        {
          yearOffset: 4,
          timeframeLabel: 'Year 4',
          title: 'Craft Over Spectacle',
          description: 'Quiet consistency yields deep respect and autonomy inside your chosen community.',
          category: 'career',
          emotionalWeight: 'hopeful',
          isMilestone: true,
          isAssumption: true,
        },
        {
          yearOffset: 5,
          timeframeLabel: 'Year 5',
          title: 'Peace With a Question Mark',
          description: 'You live a rich, deeply connected life—grateful for what held, still mildly curious about the road unwalked.',
          category: 'milestone',
          emotionalWeight: 'grounding',
          isMilestone: true,
          isAssumption: true,
        },
      ],
    },
    {
      slotIndex: 3,
      title: 'The Staged Bridge',
      tagline: 'You reject the false binary and engineer a 14-month transitional bridge.',
      pivotalChoice: 'Design a deliberate experiment with clear milestones before burning bridges.',
      horizonYears: 5,
      tone: 'clear-eyed, inventive, pragmatic',
      personaName: `${displayName} · Five Years Out (Bridge)`,
      personaVoiceStyle: 'crisp, curious, balanced, pragmatic',
      personaBackstory: `Refusing all-or-nothing pressure, you built a runway first, honoring ${summarizeSnippet(answerNote, 80)}. It demanded double discipline for a year, yet unlocked a third path nobody saw at the start.`,
      opportunities: [
        'Testing real-world reality with prototypes instead of pure imagination',
        'Preserving core safety nets while gathering genuine signal on the new path',
        'Discovering a hybrid life model tailored specifically to you',
      ],
      difficulties: [
        'Managing cognitive load while straddling two worlds during the bridge year',
        'Feeling temporarily misunderstood by both purists and traditionalists',
      ],
      sacrifices: [
        'Spontaneity and instant clarity in year one',
        'Free evenings and weekends during the disciplined transition window',
      ],
      knownFacts: knownFacts.slice(0, 3),
      assumptions: [
        'Assumption: A phased transition remains viable without missing the key window.',
        'Assumption: You enforce a hard decision checkpoint rather than drifting indefinitely.',
      ],
      events: [
        {
          yearOffset: 0,
          timeframeLabel: 'Month 4',
          title: 'First Live Prototype',
          description: 'You launch a concrete small-scale test of the alternative path while keeping foundations intact.',
          category: 'career',
          emotionalWeight: 'hopeful',
          isMilestone: true,
          isAssumption: true,
        },
        {
          yearOffset: 1,
          timeframeLabel: 'Month 14',
          title: 'The Bridge Checkpoint',
          description: 'With real data and saved runway in hand, you make a calibrated transition without panic.',
          category: 'turning_point',
          emotionalWeight: 'liberating',
          isMilestone: true,
          isAssumption: true,
        },
        {
          yearOffset: 3,
          timeframeLabel: 'Year 3',
          title: 'Unexpected Synthesis',
          description: 'Elements from your old life and new venture fuse into a distinctive niche.',
          category: 'identity',
          emotionalWeight: 'hopeful',
          isMilestone: true,
          isAssumption: true,
        },
        {
          yearOffset: 5,
          timeframeLabel: 'Year 5',
          title: 'Designed Autonomy',
          description: 'You walk a custom-built life that neither pure leap nor pure caution could have predicted.',
          category: 'milestone',
          emotionalWeight: 'grounding',
          isMilestone: true,
          isAssumption: true,
        },
      ],
    },
  ];

  return { futures };
}

export function buildLocalFutureSelfReply(
  scenarioTitle: string,
  pivotalChoice: string,
  personaBackstory: string,
  userMessage: string
): { reply: string; emotionalSubtext: string } {
  const lower = userMessage.toLowerCase();
  let focusResponse =
    `From inside "${scenarioTitle}", what surprised me most wasn't the decision itself—it was how quickly ordinary Tuesdays reshaped around it. ${personaBackstory}`;

  if (/regret|miss|sorry|lose|wrong/.test(lower)) {
    focusResponse = `Do I feel moments of ache? Yes. Choosing "${pivotalChoice}" meant letting another believable version of us stay unwritten. Yet regret feels different when you actually lived through the cost with open eyes instead of wondering from the sidelines.`;
  } else if (/fear|scared|afraid|anxious|hard|difficult/.test(lower)) {
    focusResponse = `The fear you're feeling right now was right here in my chest too. In this timeline, the hard part wasn't one dramatic catastrophe—it was the quiet middle months before new habits caught up with the leap.`;
  } else if (/happy|worth|joy|proud|good/.test(lower)) {
    focusResponse = `What feels most alive here is alignment. Even on tired days, I recognize why I chose "${pivotalChoice}". Still, remember this timeline is only one lens—it doesn't mean another path couldn't also hold meaning.`;
  }

  return {
    reply: `${focusResponse} Ask me about any year on this timeline—or tell me what feels hardest to risk from where you're standing today. [Local Heuristic Synthesis]`,
    emotionalSubtext: 'grounded, reflective, non-prescriptive',
  };
}

export function buildLocalBranchScenario(
  sourceTitle: string,
  changedDecision: string,
  rationale: string,
  knownFacts: string[]
): { scenario: FutureScenarioOutput; branchSummary: string } {
  const cleanChange = summarizeSnippet(changedDecision, 75);
  return {
    branchSummary: `Forked from "${sourceTitle}" by changing the pivotal move to: ${cleanChange}`,
    scenario: {
      title: `${sourceTitle} · Rewritten`,
      tagline: `What shifts when you alter the inflection point: ${cleanChange}`,
      pivotalChoice: changedDecision,
      horizonYears: 5,
      tone: 'divergent, inquisitive, candid',
      personaName: `Alternate Self (Branch: ${summarizeSnippet(changedDecision, 28)})`,
      personaVoiceStyle: 'thoughtful, perceptive, slightly quieter',
      personaBackstory: `Instead of following the original "${sourceTitle}" arc, you intervened and chose "${cleanChange}" because ${summarizeSnippet(rationale || 'you wanted to protect what mattered most', 90)}.`,
      opportunities: [
        `Directly addresses the tension behind "${cleanChange}"`,
        'Preserves lessons from the original path while testing a sharper boundary',
        'Opens second-order options that were invisible before the fork',
      ],
      difficulties: [
        'Re-calibrating expectations with people invested in your previous trajectory',
        'Navigating the unfamiliar ripple effects of a mid-course pivot',
      ],
      sacrifices: [
        'The simpler momentum of the unbranched original timeline',
        'Short-term predictability while the new trajectory settles',
      ],
      knownFacts: knownFacts.slice(0, 3),
      assumptions: [
        `Assumption: Modifying "${cleanChange}" alters downstream commitments within 6–12 months.`,
        'Assumption: Core personal values remain steady even as external structure shifts.',
      ],
      events: [
        {
          yearOffset: 0,
          timeframeLabel: 'Fork Point',
          title: 'The Divergent Choice',
          description: `You step off the "${sourceTitle}" track and enact: ${changedDecision}.`,
          category: 'turning_point',
          emotionalWeight: 'challenging',
          isMilestone: true,
          isAssumption: true,
        },
        {
          yearOffset: 2,
          timeframeLabel: 'Year 2',
          title: 'Ripple Effects Surface',
          description: 'Second-order consequences of the changed decision reshape daily priorities and relationships.',
          category: 'identity',
          emotionalWeight: 'bittersweet',
          isMilestone: true,
          isAssumption: true,
        },
        {
          yearOffset: 4,
          timeframeLabel: 'Year 4',
          title: 'New Equilibrium',
          description: 'What initially felt like a detour becomes a coherent life chapter of its own.',
          category: 'milestone',
          emotionalWeight: 'hopeful',
          isMilestone: true,
          isAssumption: true,
        },
      ],
    },
  };
}

export function buildLocalEcho(
  scenarioTitle: string,
  pivotalChoice: string,
  toneSeed = 0
) {
  const tones = ['intimate', 'candid', 'tender', 'serene'] as const;
  const tone = tones[toneSeed % tones.length];
  const transcript = `Hey—it's me, calling from five years inside "${scenarioTitle}". I still remember how loud the silence felt the night you were weighing "${summarizeSnippet(pivotalChoice, 70)}". I'm not sending this to tell you what to pick. I just want you to know that whichever door you open, the version of you on the other side learns how to carry what was left behind—and still finds mornings worth waking up for. Trust what feels honest, not what merely looks impressive.`;

  return {
    title: `Echo from ${scenarioTitle}`,
    transcript,
    emotionalTone: tone,
    durationSeconds: 32,
    voicePitch: 0.96 + (toneSeed % 3) * 0.04,
    voiceRate: 0.91,
  };
}

export function buildLocalConvergenceMirror(
  scenarios: Array<{ title: string; opportunities: string[]; sacrifices: string[] }>
): ConvergenceMirrorOutput {
  return {
    sharedLessons: [
      'Every path carries an unavoidable shadow cost; certainty is never on the menu.',
      'Your daily habits and honest boundaries shape year five far more than the dramatic Day-1 announcement.',
      'The real tension is rarely between "good" and "bad"—it is between two incompatible goods you both care about.',
    ],
    comparedOpportunities: scenarios.map((s) => ({
      scenarioTitle: s.title,
      coreGain: s.opportunities[0] || 'Distinctive growth aligned with this path.',
      conditionsRequired: 'Sustained follow-through during the uncomfortable middle year.',
    })),
    comparedSacrifices: scenarios.map((s) => ({
      scenarioTitle: s.title,
      coreCost: s.sacrifices[0] || 'Leaving another plausible life unlived.',
      whoBearsIt: 'Primarily your near-term comfort and the version of routine you outgrow.',
    })),
    potentialRegrets: [
      'Delaying a clear choice until external circumstances decide by default.',
      'Choosing primarily to avoid temporary discomfort or someone else’s disappointment.',
      'Assuming a reversible experiment is permanent—or treating an irreversible commitment casually.',
    ],
    unresolvedQuestions: [
      'Which sacrifice can you live with peacefully even if the outcome takes twice as long as hoped?',
      'What small, concrete conversation or test in the next 14 days would turn one assumption into a known fact?',
      'If you woke up in each timeline five years from now, which morning feels most recognizably yours?',
    ],
    emotionalResonance:
      'Local synthesis complete: across all branches, your dilemma asks you to honor both courage and care without delegating the choice.',
  };
}
