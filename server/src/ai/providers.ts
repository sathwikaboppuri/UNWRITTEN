import { config } from '../config.js';

export class AIProviderError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 502, code = 'AI_PROVIDER_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fencedMatch) {
    return fencedMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export async function callGeminiJson<T>(
  systemInstruction: string,
  userPrompt: string
): Promise<T> {
  if (!config.geminiApiKey) {
    throw new AIProviderError('GEMINI_API_KEY is not configured.', 503, 'AI_NOT_CONFIGURED');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.geminiModel
  )}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.8,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new AIProviderError(
        `Gemini API request failed (${response.status}): ${errText.slice(0, 300)}`,
        response.status === 401 || response.status === 403 ? 502 : 502,
        'GEMINI_API_ERROR'
      );
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new AIProviderError('Gemini returned an empty response.', 502, 'GEMINI_EMPTY_RESPONSE');
    }

    return JSON.parse(extractJsonText(rawText)) as T;
  } catch (err) {
    if (err instanceof AIProviderError) throw err;
    if ((err as Error).name === 'AbortError') {
      throw new AIProviderError('Gemini API request timed out. Please retry.', 504, 'AI_TIMEOUT');
    }
    throw new AIProviderError(
      `Failed to parse Gemini JSON output: ${(err as Error).message}`,
      502,
      'AI_PARSE_ERROR'
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function callOpenAIJson<T>(
  systemInstruction: string,
  userPrompt: string
): Promise<T> {
  if (!config.openaiApiKey) {
    throw new AIProviderError('OPENAI_API_KEY is not configured.', 503, 'AI_NOT_CONFIGURED');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.openaiApiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: config.openaiModel,
        temperature: 0.8,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new AIProviderError(
        `OpenAI API request failed (${response.status}): ${errText.slice(0, 300)}`,
        502,
        'OPENAI_API_ERROR'
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const rawText = payload.choices?.[0]?.message?.content;
    if (!rawText) {
      throw new AIProviderError('OpenAI returned an empty response.', 502, 'OPENAI_EMPTY_RESPONSE');
    }

    return JSON.parse(extractJsonText(rawText)) as T;
  } catch (err) {
    if (err instanceof AIProviderError) throw err;
    if ((err as Error).name === 'AbortError') {
      throw new AIProviderError('OpenAI API request timed out. Please retry.', 504, 'AI_TIMEOUT');
    }
    throw new AIProviderError(
      `Failed to parse OpenAI JSON output: ${(err as Error).message}`,
      502,
      'AI_PARSE_ERROR'
    );
  } finally {
    clearTimeout(timer);
  }
}
