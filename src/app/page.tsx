import { Suspense } from 'react';
import { getSessionUser } from '@/lib/session';
import { AppShell } from '@/components/AppShell';

async function HomeContent() {
  const user = await getSessionUser();
  return <AppShell initialUser={user} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <HomeContent />
    </Suspense>
  );
}
