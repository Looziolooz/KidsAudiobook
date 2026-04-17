import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BookOpen, Plus, Clock, Sparkles } from 'lucide-react';
import { createClient } from '@/lib/db/supabase-server';
import { formatDate } from '@/lib/utils/helpers';
import { LogoutButton } from './logout-button';

export const dynamic = 'force-dynamic';

type BookRow = {
  id: string;
  title: string;
  author: string;
  target_age: string;
  status: string;
  created_at: string;
};

export default async function DashboardPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data, error } = await supabase
    .from('books')
    .select('id,title,author,target_age,status,created_at')
    .order('created_at', { ascending: false });

  const books: BookRow[] = error ? [] : (data ?? []);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-xl">
            <BookOpen className="h-6 w-6 text-primary" />
            KidsAudiobook
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground hidden sm:inline">{user.email}</span>
            <Link href="/create">
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                New Book
              </Button>
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">Your Books</h1>
          <p className="text-muted-foreground mt-1">
            Manage and edit your audiobook projects
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-lg border border-destructive/30 bg-destructive/5 text-sm text-destructive">
            Could not load your books. Make sure the DB schema has been applied.
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {books.map((book) => (
            <Card key={book.id} className="group hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg line-clamp-1">{book.title}</CardTitle>
                <CardDescription>by {book.author}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {formatDate(book.created_at)}
                  </span>
                  <span>Age {book.target_age}</span>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                      book.status === 'complete'
                        ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100'
                        : book.status === 'generating'
                        ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-100'
                        : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100'
                    }`}
                  >
                    {book.status === 'generating' && <Sparkles className="h-3 w-3" />}
                    {book.status}
                  </span>
                  <Link href={`/create/${book.id}`}>
                    <Button variant="outline" size="sm">
                      {book.status === 'complete' ? 'View' : 'Continue'}
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}

          <Link href="/create">
            <Card className="flex flex-col items-center justify-center p-8 border-dashed hover:border-primary hover:bg-primary/5 transition-colors cursor-pointer min-h-[200px]">
              <Plus className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="font-medium">Create New Book</p>
              <p className="text-sm text-muted-foreground">Start a new audiobook project</p>
            </Card>
          </Link>
        </div>
      </main>
    </div>
  );
}
