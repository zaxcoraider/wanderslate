import "server-only";

import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { AI_MODEL_ID, AI_PRICE_PER_1K, AI_REGION } from "./config";

// Amazon Bedrock through the AI SDK, as the Amplify Gen 3 docs recommend.
// Deployed: the bedrock integration pins the model (BEDROCK_MODEL_ID) and scopes the role to it.
const bedrock = createAmazonBedrock({ region: AI_REGION, credentialProvider: fromNodeProviderChain() });

export const storyModel = bedrock(AI_MODEL_ID);
export const MODEL_ID = AI_MODEL_ID;

export function estimateCost(usage: { inputTokens?: number; outputTokens?: number } | undefined) {
  if (!usage) return 0;
  return ((usage.inputTokens ?? 0) * AI_PRICE_PER_1K.input + (usage.outputTokens ?? 0) * AI_PRICE_PER_1K.output) / 1000;
}


export { aiResting, isServiceFailure, noteAiFailure, noteAiSuccess } from "@/lib/ai-health";
