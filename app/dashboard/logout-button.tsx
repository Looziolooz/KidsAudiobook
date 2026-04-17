'use client';

import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/db/supabase-browser';
import { Button } from '@/components/ui/button';

export function LogoutButton() {
  const router = useRouter();
  async function onClick() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/');
    router.refresh();
  }
  return (
    <Button variant="outline" size="sm" onClick={onClick}>
      Sign out
    </Button>
  );
}
