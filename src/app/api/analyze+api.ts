/**
 * POST /api/analyze (PLANO §7.2). Roda só no servidor: as chaves (ANTHROPIC_API_KEY,
 * USDA_API_KEY) e o APP_TOKEN vêm do ambiente do servidor e nunca entram no app.
 */
import { analyzeDepsFromEnv, createAnalyzeHandler } from '@/server/analyze';

let handler: ((request: Request) => Promise<Response>) | undefined;

export function POST(request: Request): Promise<Response> {
  handler ??= createAnalyzeHandler(analyzeDepsFromEnv());
  return handler(request);
}
