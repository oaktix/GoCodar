export interface ModelMetaData {
  id: string;
  name: string;
  provider: string;
  contextWindow?: number;
  supportsVision?: boolean;
  supportsTools?: boolean;
  supportsReasoning?: boolean;
  approximateCost?: {
    promptPer1k?: number;
    completionPer1k?: number;
  };
}

export interface AIRequest {
  model: string;
  messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
  temperature?: number;
  maxTokens?: number;
}

export interface AIResponse {
  id: string;
  model: string;
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface AIStreamEvent {
  type: 'chunk' | 'done' | 'error';
  content?: string;
  error?: string;
}

export interface AIProviderAdapter {
  validateCredential(apiKey: string): Promise<boolean>;
  listModels(apiKey?: string): Promise<ModelMetaData[]>;
  chat(apiKey: string, request: AIRequest): Promise<AIResponse>;
  stream(apiKey: string, request: AIRequest): AsyncIterable<AIStreamEvent>;
}
