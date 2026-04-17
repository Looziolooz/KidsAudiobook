# TODO — KidsAudiobook Generator

Elenco completo di ciò che manca o resta da sistemare dopo il primo ciclo di completamento.
Priorità decrescente: le sezioni più in alto bloccano l'uso in produzione.

---

## 🔴 P0 — Azioni manuali urgenti (solo tu puoi farle)

- [ ] **Ruotare le 5 credenziali esposte nel transcript precedente**
  - Supabase: anon key + `service_role` key (Dashboard → Settings → API → Reset)
  - Google Gemini: revoke + nuova key in AI Studio
  - Replicate: revoke token in `replicate.com/account/api-tokens`
  - Cloudflare R2: roll Access+Secret keys
  - Dopo la rotazione aggiorna `.env.local`
- [ ] **Applicare lo schema DB** su Supabase
  - `supabase db push` oppure incolla `supabase/migrations/0001_init.sql` nel SQL Editor
- [ ] **CORS su R2 bucket** — abilitare GET pubblico sul bucket `kids-audiobook-files` (altrimenti `<img src>` e `<audio src>` in browser falliscono)
- [ ] Primo `git push` (fatto — verifica sul remote)

---

## 🟠 P1 — Bloccanti per deploy completo

### Video export su Vercel
- **Problema**: `ffmpeg-static` binario non funziona su Vercel Edge/serverless.
- **Opzioni**:
  1. Deploy `/api/export/video/*` su **Railway** / **Render** / **Fly.io** come microservice separato
  2. Usare **Vercel Pro** con `runtime: 'nodejs'` + `maxDuration: 900` (fino a 15 min)
  3. Offload a **Cloudflare Stream** o **AWS MediaConvert**
- **Decisione da prendere**: l'API è scritta, serve solo scegliere l'host.

### Next.js CVE (GHSA series)
- Attualmente su `14.2.35` con mitigazioni (remotePatterns ristretti, rate-limit, middleware auth).
- Fix definitivo: upgrade a **Next 16** (breaking: `cookies()` async, React 19).
- File impattati dall'upgrade: `middleware.ts`, `lib/db/supabase-server.ts`, ogni `page.tsx` async con dynamic params.

### Rate-limit scalabile
- Ora `lib/utils/rate-limit.ts` è **in-memory** → su Vercel con N istanze si resetta per istanza.
- Sostituire con **Upstash Redis** (`@upstash/ratelimit` + `@upstash/redis`).

---

## 🟡 P2 — Feature incomplete rilevanti

### AI / Content
- [ ] **Content safety layer** prima di Replicate (Gemini `generateContent` con safety settings alti → se bocciato, stop)
- [ ] **UI edit Visual Bible** — ora si può solo (ri)generare automaticamente
- [ ] **Social kit captions/hashtags** — schema DB c'è (`captions`, `hashtags`), manca generazione con Gemini
- [ ] **Reading level checker** (Flesch-Kincaid) nel feedback post-story
- [ ] **Moral/theme picker** per guidare meglio Gemini (il blueprint lo cita)
- [ ] **Template storie per età** preimpostate

### Audio / TTS
- [ ] **Word-boundary timestamps precisi** — attualmente `lib/media/edge-tts.ts` li **stima** via WPS (~90% accurati, non frame-perfect per karaoke EPUB). Soluzioni:
  - Fork/patch `edge-tts` npm per esporre eventi `WordBoundary`
  - Switch a **Microsoft Azure Speech SDK** (boundary nativi, free tier 5h/mese)
  - Parser SSML + whisper-based alignment per timestamp post-hoc
- [ ] **Audio preview multilingua** in un'unica view (ora selezioni una lingua alla volta)
- [ ] **Concatena tutte le pagine in un unico MP3** per audiobook standalone
- [ ] **Background music** (royalty-free, opzionale, volume 15% come da blueprint)

### Player
- [ ] Swipe gestures su mobile (prev/next)
- [ ] Keyboard shortcuts (Space=play, ←/→=pagine)
- [ ] Playback speed (0.75x / 1x / 1.25x)
- [ ] Fullscreen mode
- [ ] Sleep timer per bedtime mode

### UI wizard
- [ ] **Progress bar per-pagina** durante batch generation (ora "Page N/M" solo per story step, manca per images/audio)
- [ ] **Toast notifications** — `@radix-ui/react-toast` installato ma non usato
- [ ] **Undo delete** book (soft delete + archivio 30gg)
- [ ] **Duplicate book** nel dashboard (utile per serie)
- [ ] **Search / filter** nel dashboard (per titolo, status, lingua)
- [ ] **Confirm dialog** su regenerazioni costose (cover + all images = ~$0.03)
- [ ] **Preview PDF/EPUB** inline prima del download

---

## 🟢 P3 — Cleanup codice

### Componenti legacy orfani (rimuovere o riutilizzare)
- [ ] `components/BookWizard/BasicInfo.tsx`
- [ ] `components/BookWizard/PageEditor.tsx`
- [ ] `components/BookWizard/StoryPreview.tsx`
- [ ] `components/BookWizard/StepIndicator.tsx`

Questi erano nel wizard in-memory, sostituiti da `app/create/[bookId]/wizard-client.tsx` + `steps/*`. Da eliminare.

### Directory vuote residue
- [ ] `app/create/[bookId]/pages/` — svuotare (il wizard unificato gestisce tutto)
- [ ] `app/create/[bookId]/story/`
- [ ] `app/create/[bookId]/images/`
- [ ] `app/create/[bookId]/audio/`
- [ ] `app/create/[bookId]/export/`

### Altro
- [ ] `lib/db/supabase.ts` — shim di retro-compat, rimuovere quando nulla lo importa
- [ ] `public/fonts/` e `public/music/` — svuote; popolare con font embedded per PDF e musica per video, oppure rimuovere
- [ ] Logging strutturato: sostituire `console.error` con **pino** o **winston**

---

## 🔵 P4 — Security / compliance

- [ ] **Signed URLs R2** con scadenza per file export (ora sono pubblici immutabili)
- [ ] **Email verification** flow Supabase
- [ ] **Password reset** flow
- [ ] **MFA** opzionale per account
- [ ] **Content moderation admin panel** — report abuse, review, ban
- [ ] **GDPR**: export dati utente, soft-delete account, privacy policy
- [ ] **Sentry** (o simili) per error tracking in produzione
- [ ] **Audit logs** su azioni sensibili (delete book, change email)

---

## ⚪ P5 — UX / polish

- [ ] **Dark mode toggle** — le CSS vars `.dark` sono già definite, manca lo switch
- [ ] **Loading skeletons** su dashboard, overview, player
- [ ] **Empty states illustrati** (niente libri ancora, niente audio generato, ecc.)
- [ ] **Mobile responsiveness pass** (wizard tab bar scorre ma i Card stretti)
- [ ] **Accessibility audit** — aria-labels, keyboard focus ring, contrasto
- [ ] **i18n della UI** — `next-intl`, serve traduzione in 6 lingue
- [ ] **Onboarding tour** primo libro
- [ ] **Dashboard stats** — total books, total listening minutes, costi stimati

---

## 🧪 Testing (attualmente zero)

- [ ] Setup **Vitest** + `@testing-library/react`
- [ ] Unit test `lib/ai/story-generator.ts` (Zod parse + error cases)
- [ ] Unit test `lib/media/edge-tts.ts` parser multivoce
- [ ] Unit test `lib/export/pdf-book.ts` (snapshot buffer size)
- [ ] Integration test API routes (auth, rate-limit, validation)
- [ ] **Playwright E2E**: registrazione → crea libro → genera story/img/audio (mocked) → export PDF → download
- [ ] **Supabase schema test**: applica migration su DB temp e verifica RLS

---

## 🚀 Deploy checklist

- [ ] Vercel project: collegare repo GitHub
- [ ] Vercel: copiare env vars da `.env.example` (dopo rotation)
- [ ] Vercel: abilitare **Pro plan** se video export in-platform
- [ ] Cloudflare: custom domain (es. `kidsstory.app`) → CNAME a Vercel
- [ ] Cloudflare R2: `Public access` + CORS origin del dominio Vercel
- [ ] Supabase: `Site URL` e `Redirect URLs` su dominio prod
- [ ] Analytics: Vercel Analytics o Plausible
- [ ] Uptime monitor: Better Stack / UptimeRobot
- [ ] Preview env per ogni PR

---

## 💰 Monetization (dal blueprint, roadmap mesi 3+)

- [ ] **Amazon KDP pipeline**: export PDF pronto, manca automation upload
- [ ] **Stripe integration** per feature Pro (più lingue, più export)
- [ ] **Team / Organization accounts** (scuole B2B)
- [ ] **Usage metering** — quante immagini/audio/export per user/mese
- [ ] **Referral program**

---

## 📚 Documentazione

- [ ] **README.md**: aggiornare con setup completo (env, Supabase, R2, deploy)
- [ ] **CONTRIBUTING.md**: convenzioni commit, branch, PR
- [ ] **ARCHITECTURE.md**: diagramma flusso dati story→image→audio→export
- [ ] **PRICING.md**: breakdown costi per libro (Gemini/Replicate/R2/Vercel)
- [ ] Inline **JSDoc** sui lib/*
- [ ] **Changelog** in formato Keep a Changelog
