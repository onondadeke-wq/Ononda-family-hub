# Gmail to calendar sync (about 5 minutes)

Run this in the Google account whose inbox receives the appointment emails.

## A. Give that account access to the Firebase project
Skip this if it is the same account you used to create the Firebase project.
1. Firebase console > Settings (gear) > Users and permissions > Add member.
2. Enter the Gmail address and choose role **Editor**. Save.

## B. Create the script
1. Go to https://script.google.com and click New project. Name it `Family Hub email sync`.
2. Delete the sample code and paste the whole of `Code.gs`.
3. Project Settings (gear) > tick **Show "appsscript.json" manifest file in editor**. Open `appsscript.json` and replace its contents with the file in this folder.
4. Choose the function `setup` in the toolbar and press **Run**. Allow the permissions when Google asks (it says the app is unverified: Advanced > Go to project). The permissions are: read Gmail, use the Firestore database, run daily.
5. Done. It now runs every morning around 7am and adds new appointment emails to the calendar. Open Executions in the left menu to see the log.

## Good to know
- It only looks at emails from the last 2 days, skips promotions and social mail, and skips anything without a clear future date.
- Each email is added once (it remembers by message id). Delete a wrong event in the app and it will not come back.
- It reads dates by pattern, not by AI. If an email is missed, use the "Add from an email" box on the Calendar tab.
