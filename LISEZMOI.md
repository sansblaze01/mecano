# Les Mecano : mise en ligne

## 1. Supabase (comptes et musiques)
1. Crée un projet gratuit sur https://supabase.com
2. **SQL Editor** : colle tout `supabase/schema.sql` puis Run.
3. **Authentication > Users > Add user** : email `sansblaze@lesmecano.example.com`, ton mot de passe, coche "Auto Confirm User".
4. **SQL Editor** : `update public.profiles set is_admin = true where pseudo = 'sansblaze';`
5. **Authentication > Sign In / Providers** : DÉSACTIVE "Allow new users to sign up" et ACTIVE "Allow manual linking".
6. **Edge Functions > Deploy a new function > Via Editor** : nom `admin-users`, colle `supabase/admin-users.ts`, Deploy.
   Puis dans les réglages de la fonction, désactive "Verify JWT" (la fonction vérifie elle-même que tu es admin).
7. Recopie l'URL du projet et la clé **publishable** dans `config.js`.

## 2. GitHub Pages
1. Crée un dépôt (ex. `les-mecano`) et envoie tous les fichiers du dossier (**Add file > Upload files**).
2. **Settings > Pages** : "Deploy from a branch", branche `main`, dossier `/ (root)`.
3. Ton adresse : `https://TON-PSEUDO-GITHUB.github.io/les-mecano/`
4. Dans Supabase, **Authentication > URL Configuration** : mets cette adresse dans "Site URL" et dans "Redirect URLs".

## 3. Discord
1. https://discord.com/developers/applications > New Application.
2. **OAuth2 > Redirects** : ajoute `https://TON-PROJET.supabase.co/auth/v1/callback`
3. Copie le Client ID et le Client Secret dans Supabase **Authentication > Sign In / Providers > Discord**, et active.
Le Client Secret ne va jamais sur GitHub.

## Limites de l'offre gratuite Supabase
- 1 Go de musiques au total (environ 200 MP3), 50 Mo par fichier.
- 5 Go de transfert par mois.
- Le projet est mis en pause après 1 semaine sans activité : on le relance depuis le tableau de bord.
