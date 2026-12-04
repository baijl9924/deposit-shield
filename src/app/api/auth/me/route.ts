import { NextRequest, NextResponse } from 'next/server';
import { getSessionUserFromRequest, loadUserCloudState } from '@/lib/server/authStore';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const user = await getSessionUserFromRequest(req);
  if (!user) {
    return NextResponse.json(
      { authenticated: false, user: null, state: null },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  const state = await loadUserCloudState(user.id);
  return NextResponse.json(
    { authenticated: true, user, state },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
