import { NextResponse } from 'next/server';
import { createOrStoreOtp } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { phone, code } = await createOrStoreOtp(String(body.phone || ''));
    return NextResponse.json({
      ok: true,
      phone,
      devOtp: code,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to request OTP' },
      { status: 400 }
    );
  }
}
