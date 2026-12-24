import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifyOtpAndCreateSession } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { user, token, isNewUser } = await verifyOtpAndCreateSession(
      String(body.phone || ''),
      String(body.code || '')
    );

    const res = NextResponse.json({ ok: true, user, isNewUser });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Verification failed' },
      { status: 400 }
    );
  }
}
