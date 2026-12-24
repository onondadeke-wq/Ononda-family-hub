# Morning digest email (about 5 minutes)

Sends one email around 8am to onondadeke@gmail.com and gigiononda@gmail.com listing what is overdue, due today and due in the next 7 days (the reminder window set in the app). If nothing is due, no email is sent.

Run this in the Google account that owns the Firebase project (onondadeke@gmail.com), so no extra permissions are needed.

1. Go to https://script.google.com and click New project. Name it `Family Hub digest`.
2. Delete the sample code and paste the whole of `Digest.gs`.
3. Project Settings (gear) > tick **Show "appsscript.json" manifest file in editor**. Open `appsscript.json` and replace its contents with the file in this folder.
4. Choose the function `setupDigest` in the toolbar and press **Run**. Allow the permissions (Advanced > Go to project). It sends a test email straight away, even if nothing is due.
5. Done. Open Executions in the left menu to see each run.

To change the recipients, edit the `DIGEST_TO` line at the top of `Digest.gs`.
