# Sign in with Google

Careers live in the player's browser until they sign in; signed in, a career
is saved on the server and follows them to any device. Only the Living Sol
career is: Admiral, Uncharted and the other games stay in the browser. The code
is in `src/server/auth` and `src/server/accounts.ts`. Without a Google OAuth
client sign-in is simply off: the top bar has no button for it, and the Captain
card says why.

Players sign in from the top bar (`src/components/Account.tsx`; in **More** on
a phone) and come back to the page they left, or from the Captain card in
Living Sol, `/living?captain`. The title screen and Uncharted have no top bar
(`src/components/TopBar.tsx`), and no save that an account would keep. The
other flight decks and the encyclopedia hide it; a deck's menu brings it back.

## Switching it on

1. In the Google Cloud console, open **APIs & Services → OAuth consent
   screen** and set up an **External** app named Starhood, with the scopes
   `openid`, `email` and `profile`. Publish it, or add testers while it is in
   testing.
2. Under **Credentials → Create credentials → OAuth client ID**, choose
   **Web application** and add both addresses the game is served at:
   - Authorised JavaScript origins: `https://voidmogul.com` and
     `https://starhood.hardlysimple.com`
   - Authorised redirect URIs: `https://voidmogul.com/api/auth/google/callback`
     and `https://starhood.hardlysimple.com/api/auth/google/callback`

   An address missing here still serves the game, but Google answers its
   sign-in with `redirect_uri_mismatch`.
3. Put the client on the cluster and restart the app:

   ```sh
   GOOGLE_CLIENT_ID=… GOOGLE_CLIENT_SECRET=… task deploy:signin
   ```

   (or put both in `.env`). The task stores them as the Secret
   `starhood/starhood-google`, which the Deployment reads (`k8s/app.yaml`),
   restarts the pod, and waits until `/api/auth/session` reports
   `"google":true`.

Sign-in comes back to whichever address the player left from, and each address
has its own session cookie. A captain who signed in at one signs in again at
the other and finds the same career.

`task deploy:signin:off` deletes the secret and restarts the app. Captains who
signed in keep their saves on the server; they play as guests until it is back.

## Locally

`STARHOOD_DEV_LOGIN=1 pnpm dev` adds **Sign in as a test captain** to the
Captain card, with no Google involved. It never works in production.
