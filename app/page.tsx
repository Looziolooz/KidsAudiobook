import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { BookOpen, Sparkles, Languages, Download } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2 font-bold text-xl">
            <BookOpen className="h-6 w-6 text-primary" />
            KidsAudiobook
          </div>
          <nav className="flex items-center gap-4">
            <Link href="/dashboard">
              <Button variant="ghost">Dashboard</Button>
            </Link>
            <Link href="/login">
              <Button variant="outline">Sign In</Button>
            </Link>
            <Link href="/register">
              <Button>Get Started</Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="py-24 text-center">
          <div className="container mx-auto px-4">
            <h1 className="text-5xl font-bold tracking-tight mb-6">
              Create Magical Audiobooks
              <br />
              <span className="text-primary">For Children in Minutes</span>
            </h1>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
              Transform your ideas into beautifully illustrated, narrated stories.
              Multi-language support, Amazon KDP ready, and social media kits.
            </p>
            <div className="flex gap-4 justify-center">
              <Link href="/register">
                <Button size="lg" className="gap-2">
                  <Sparkles className="h-4 w-4" />
                  Start Creating
                </Button>
              </Link>
              <Link href="/create">
                <Button size="lg" variant="outline">
                  Try Demo
                </Button>
              </Link>
            </div>
          </div>
        </section>

        <section className="py-16 bg-muted/50">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl font-bold text-center mb-12">How It Works</h2>
            <div className="grid md:grid-cols-3 gap-8">
              <div className="text-center p-6">
                <div className="h-12 w-12 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-2xl font-bold text-primary">1</span>
                </div>
                <h3 className="font-semibold mb-2">Write Your Story</h3>
                <p className="text-muted-foreground">
                  Enter your raw text for each page. Our AI adapts it for children ages 4-9.
                </p>
              </div>
              <div className="text-center p-6">
                <div className="h-12 w-12 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-2xl font-bold text-primary">2</span>
                </div>
                <h3 className="font-semibold mb-2">AI Magic</h3>
                <p className="text-muted-foreground">
                  Generate consistent illustrations, multi-language narration, and sync everything.
                </p>
              </div>
              <div className="text-center p-6">
                <div className="h-12 w-12 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-2xl font-bold text-primary">3</span>
                </div>
                <h3 className="font-semibold mb-2">Export Anywhere</h3>
                <p className="text-muted-foreground">
                  PDF for Amazon KDP, EPUB for audiobooks, video for YouTube/TikTok.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="py-16">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl font-bold text-center mb-12">Features</h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              <FeatureCard
                icon={<Sparkles className="h-6 w-6" />}
                title="AI-Powered"
                description="Gemini transforms your text into engaging children's stories"
              />
              <FeatureCard
                icon={<Languages className="h-6 w-6" />}
                title="6 Languages"
                description="English, Swedish, German, Spanish, French, Italian"
              />
              <FeatureCard
                icon={<BookOpen className="h-6 w-6" />}
                title="Consistent Art"
                description="Visual Bible ensures character consistency across pages"
              />
              <FeatureCard
                icon={<Download className="h-6 w-6" />}
                title="Multi-Format"
                description="PDF, EPUB, MP4, and social media kits"
              />
            </div>
          </div>
        </section>

        <section className="py-16 bg-primary text-primary-foreground">
          <div className="container mx-auto px-4 text-center">
            <h2 className="text-3xl font-bold mb-4">Budget-Friendly</h2>
            <p className="text-xl opacity-90 max-w-2xl mx-auto mb-8">
              Create 10+ audiobooks per month for under $3. Using free AI (Gemini Flash),
              free TTS (Edge-TTS), and cost-effective image generation.
            </p>
            <Link href="/register">
              <Button size="lg" variant="secondary" className="gap-2">
                Start Free Today
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p>KidsAudiobook Generator - Created with AI magic</p>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="p-6 border rounded-lg">
      <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4 text-primary">
        {icon}
      </div>
      <h3 className="font-semibold mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
