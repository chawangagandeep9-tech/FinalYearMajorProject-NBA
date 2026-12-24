import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/storage';
import { hasServerAICredentials } from '@/lib/ai/ai-service';

export async function GET() {
  const ai = hasServerAICredentials();
  return NextResponse.json({
    status: 'ok',
    service: 'accredisaas-nba-naac',
    database: {
      configured: isSupabaseConfigured(),
    },
    ai: {
      configured: ai.configured,
      provider: ai.provider,
    },
    timestamp: new Date().toISOString(),
  });
}
