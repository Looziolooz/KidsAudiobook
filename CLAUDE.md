# KidsAudiobook Generator - Claude Code Instructions
> Istruzioni per Claude Code (VS Code) e OpenCode (terminale/VS Code)

---

## Progetto

**KidsAudiobook Generator** - Piattaforma Next.js 14 per la generazione automatica di audiobook illustrati per bambini. Partendo da testo grezzo, AI genera storie, immagini coerenti, audio multilingua e esporta in PDF (Amazon KDP), EPUB 3 e video MP4.

**Owner**: Lorenzo Dastoli - Full-stack developer, Savant Media  
**Budget operativo**: 100 SEK/mese (~$9.50 USD)  
**Target**: 10 audiobook/mese

---

## Stack Tecnologico

- **Framework**: Next.js 14 App Router (TypeScript)
- **UI**: Tailwind CSS + shadcn/ui + Framer Motion
- **Database**: Supabase (PostgreSQL + RLS)
- **AI Testo**: Google Gemini 2.0 Flash (GRATUITO)
- **AI Immagini**: Replicate - Flux Schnell (~$0.003/img)
- **TTS**: Edge-TTS (Microsoft, GRATUITO, multilingua)
- **Deploy**: Vercel (free tier)

---

## Convenzioni di Codice

### TypeScript
- Usa sempre tipi espliciti, mai `any`
- Interfacce in `types/index.ts`
- API routes usano Zod per validazione

### Timeout Standard
```typescript
const TIMEOUTS = {
  gemini_text: 15_000,
  replicate_image: 45_000,
  edge_tts: 30_000,
  pdf_export: 60_000,
  video_export: 120_000,
};
```

### Gestione Errori
- Aggiorna status libro in DB (generating -> complete/error)
- Log dettagliato server-side
- Return JSON error generico al client

---

## Lingue e Voci TTS

```
en -> en-US-JennyNeural (F) | en-US-GuyNeural (M) | en-US-AnaNeural (child)
sv -> sv-SE-SofieNeural (F) | sv-SE-MattiasNeural (M)
de -> de-DE-KatjaNeural (F) | de-DE-ConradNeural (M)
es -> es-ES-ElviraNeural (F) | es-ES-AlvaroNeural (M)
fr -> fr-FR-DeniseNeural (F) | fr-FR-HenriNeural (M)
it -> it-IT-ElsaNeural (F) | it-IT-DiegoNeural (M)
```

---

## Non Fare

- Non usare `any` in TypeScript
- Non mettere secrets in codice sorgente
- Non fare chiamate API senza timeout esplicito
- Non usare timeout > 120s
- Non commitare .env.local

---

## Link Utili

- [Next.js 14](https://nextjs.org/docs/app)
- [Supabase](https://supabase.com/docs/reference/javascript)
- [Gemini API](https://ai.google.dev/)
- [Replicate Flux](https://replicate.com/black-forest-labs/flux-schnell)
- [Edge-TTS npm](https://www.npmjs.com/package/edge-tts)
