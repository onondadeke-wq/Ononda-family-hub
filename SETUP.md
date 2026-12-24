# Ononda Family Hub: setup (about 15 minutes, free)

You need: a Google account (for Firebase) and a free GitHub account.

## 1. Create the Firebase project
1. Go to https://console.firebase.google.com and click Add project. Name it `ononda-family-hub`. Turn Google Analytics off.
2. Build > Firestore Database > Create database. Choose a European location (eur3 or europe-west2 London). Start in production mode.
3. Build > Authentication > Get started > Sign-in method > Google > Enable. Pick a support email and save.
4. Project settings (gear icon) > Your apps > the web icon `</>` > register app `family-hub`. Copy the `firebaseConfig` values.

## 2. Paste your settings
Open `firebase-config.js` and replace every PASTE_HERE with your values.

## 3. Lock it to the two parents
1. Firestore Database > Rules tab.
2. Paste the contents of `firestore.rules`. Replace PARTNER_EMAIL@gmail.com with your partner's Google account (and check yours is right). Click Publish.
Only those two Google accounts can read or write anything.

## 4. Put it on GitHub Pages
1. On github.com create a new repository `family-hub` (Private works with a paid plan; Public is fine because the data is protected by sign-in).
2. Upload all files from this folder (Add file > Upload files).
3. Settings > Pages > Source: Deploy from a branch > main > / (root) > Save.
4. After a minute your link appears: `https://YOUR-NAME.github.io/family-hub/`.

## 5. Allow the website to sign in
Firebase console > Authentication > Settings > Authorised domains > Add domain: `YOUR-NAME.github.io`.

## 6. Install on both phones
Open the link, sign in with Google. iPhone: Share > Add to Home Screen. Android: menu > Install app / Add to Home screen.

## Notes
- Data syncs live between both phones and works offline for a short time.
- The reminder button opens your email app with the text ready to send.
- Firebase's free Spark plan is far above what a household uses.

## Family access (view only)
Parents add family members inside the app: Requests tab > Family members with view access. They can see the calendar and send task requests. After changing `firestore.rules` always paste the new rules into Firebase > Firestore > Rules and press Publish.
