import { redirect } from 'next/navigation';
import { createClient } from '@/lib/db/supabase-server';
import { BookWizardClient } from './wizard-client';

export const dynamic = 'force-dynamic';

export default async function BookWizardPage({ params }: { params: { bookId: string } }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: book } = await supabase
    .from('books')
    .select('*, pages(*), exports(*)')
    .eq('id', params.bookId)
    .single();

  if (!book) redirect('/dashboard');

  return <BookWizardClient initialBook={book} />;
}
