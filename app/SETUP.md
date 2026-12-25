# Putting Diane online

Diane runs without any accounts in **demo mode**: entries stay in the browser, and Diane can't answer. Four accounts turn her into the real thing. All four have free tiers, except the Claude API, which you pay for by use.

| Service | What it does for Diane |
|---|---|
| GitHub | Keeps the code. Vercel deploys from it. |
| Supabase | Sign-in (Google, email) and the database, with each person's rows locked to them. |
| Claude API (Anthropic) | Diane's replies and pattern readings. Billed separately from a Claude subscription. |
| Vercel | Hosts the app and the two server functions that talk to Claude. |

## 1. GitHub
Create an empty private repository called `diane`. The code goes there.

## 2. Supabase
1. Create a project at supabase.com. Pick a region close to you.
2. Open **SQL Editor**, paste all of `supabase/schema.sql`, and run it. If your project was set up before December 22, 2026, run `supabase/migrations/20261222_rate_limit.sql` instead: it adds the count of calls per person. For notes to your future self, also run `supabase/migrations/20261223_letters.sql`. For photos, stickers and collages, `supabase/migrations/20261224_pictures.sql`. To keep what Diane wrote with the account, `supabase/migrations/20261225_keepsakes.sql`. For the lucid dreaming reminders, `supabase/migrations/20261226_reminders.sql` (it calls the app at its address every five minutes: change it there if the app moves).
3. **Authentication → Providers → Google**: turn it on. It asks for a Google OAuth client ID and secret. Make them in Google Cloud Console (APIs & Services → Credentials → OAuth client ID, type "Web application"), with the redirect URL Supabase shows you.
4. **Authentication → URL Configuration**: set the Site URL to your Vercel address once you have it (step 4).
5. **Project Settings → API**: copy the Project URL, the anon public key, and the service_role key. The service_role key can do anything in the database: it goes only into Vercel, never into the app or a chat.

## 3. Claude API
1. Create an account at console.anthropic.com (separate from claude.ai) and add some credit.
2. Create an API key. It goes only into Vercel, never into the app's code.

## 4. Vercel
1. Import the GitHub repository. Set **Root Directory** to `app`.
2. Add these environment variables:
   - `VITE_SUPABASE_URL` and `SUPABASE_URL`: the Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` and `SUPABASE_ANON_KEY`: the anon public key
   - `SUPABASE_SERVICE_ROLE_KEY`: the service_role key (deletes an account on request, searches the library and counts calls)
   - `ANTHROPIC_API_KEY`: the Claude API key
   - `ADMIN_EMAILS`: the email you sign in with. Only accounts listed here can open Diane's Library (comma-separate more than one).
3. Deploy. Put the address it gives you into Supabase (step 2.4).

## 5. On the iPhone
Open the address in Safari, tap Share → **Add to Home Screen**. Diane opens full screen from the moon icon.

## Running it locally
```
cd app
npm install
cp .env.example .env   # fill in the values, or leave empty for demo mode
npm run dev
```
