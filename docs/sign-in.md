# Sign in with Google

Careers live in the player's browser until they sign in; signed in, a career
is saved on the server and follows them to any device. The code is in
`src/server/auth` and `src/server/accounts.ts`. Without a Google OAuth client
sign-in is simply off, and the Captain card says so.

## Switching it on

1. In the Google Cloud console, open **APIs & Services → OAuth consent
   screen** and set up an **External** app named Starhood, with the scopes
   `openid`, `email` and `profile`. Publish it, or add testers while it is in
   testing.
2. Under **Credentials → Create credentials → OAuth client ID**, choose
   **Web application** and add:
   - Authorised JavaScript origin: `https://starhood.hardlysimple.com`
   - Authorised redirect URI: `https://starhood.hardlysimple.com/api/auth/google/callback`
3. Put the client on the cluster and restart the app:

   ```sh
   GOOGLE_CLIENT_ID=… GOOGLE_CLIENT_SECRET=… task deploy:signin
   ```

   (or put both in `.env`). The task stores them as the Secret
   `starhood/starhood-google`, which the Deployment reads (`k8s/app.yaml`),
   restarts the pod, and waits until `/api/auth/session` reports
   `"google":true`.

`task deploy:signin:off` deletes the secret and restarts the app. Captains who
signed in keep their saves on the server; they play as guests until it is back.

## Locally

`STARHOOD_DEV_LOGIN=1 pnpm dev` adds **Sign in as a test captain** to the
Captain card, with no Google involved. It never works in production.
