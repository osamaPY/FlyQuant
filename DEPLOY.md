# Put FlyQuant online

Read this whole page before you start. It is written for whoever does the job, a person or an AI agent.

The code goes to GitHub. The site goes to Vercel **from this computer**, with the Vercel command line. It cannot be built from GitHub alone, because the brain data, the prices and the trained fly are not in the repository on purpose. `vercel.json` therefore switches off automatic deployments from Git. Leave it like that.

## Rules

1. **There are private folders next to the code.** Do not open, move, change or upload anything that `git ls-files` does not list, apart from the data files named in `.vercelignore`.
2. `.gitignore` and `.vercelignore` name what may leave this computer, and nothing else does. Do not loosen them. Never use `git add -f`. Do not deploy from a copy of the folder without `.vercelignore`.
3. **Never print, log or commit the DeepSeek key.** It lies outside the project, in `.flyquant/deepseek.key` in the home folder.
4. Never force a push. If the GitHub repository already has other commits, stop and ask the owner.
5. Ask the owner before anything that costs money, and let the owner sign in to GitHub, Vercel and Namecheap.
6. The brain data is CC BY-NC 4.0: no ads, no paid access, and the credit in "What's real?" stays.

## 1. GitHub

```powershell
git status --short
git ls-files
git remote add origin https://github.com/OWNER/REPOSITORY.git
git push -u origin main
```

`git status` must print nothing. `git ls-files` must show only `backend`, `configs`, `docs`, `notebooks`, `scripts`, `tests` and the files of the main folder.

## 2. Vercel

Run these in this folder. The first one asks for the account and creates the project; accept the FastAPI preset, keep the root directory, and say no if it offers to connect the Git repository.

```powershell
vercel link
Get-Content -Raw "$HOME\.flyquant\deepseek.key" | vercel env add DEEPSEEK_API_KEY --environment production
vercel deploy
```

The upload should have about 60 files and 22 MB. **If it is much more, stop:** then `.vercelignore` is not being used.

The first deployment of a new project goes live at once. Later ones are only a preview until you run `vercel deploy --prod`.

Then test the address it prints:

```powershell
.\.venv\Scripts\python.exe scripts\check_site.py https://YOUR-SITE.vercel.app
```

Every line must begin with `ok`, and the last one must say that the language model is connected. If all pages answer 401, Vercel protects this address: test the production address instead.

Finally open the site on a laptop and on a phone, play the first lesson, "One day" (it uses the live connection) and the final test with an idea of your own.

## 3. Protect the money

Every idea a visitor types costs the owner up to $0.0006 at DeepSeek. The server stops at 20 ideas a minute and 500 a day, but Vercel may run several servers at once. So add one firewall rule in the Vercel dashboard: rate limit, path `/api/idea`, method POST, 10 requests per minute for each IP address. It is one rule, which the free plan allows.

## 4. The domain from Namecheap

1. In Vercel, open the project, then Settings, then Domains. Add `example.com` and `www.example.com`. Vercel shows one `A` record and one `CNAME` record. Use exactly the values it shows for this project.
2. In Namecheap, open Domain List, then Manage, then Advanced DNS. Remove the parking entries for `@` and `www`: the URL redirect and the CNAME to the parking page. Leave everything that belongs to e-mail (MX, TXT).
3. Add the `A` record with host `@`, and the `CNAME` record with host `www`.
4. Wait until Vercel shows both as valid. It takes care of the certificate itself.
5. Run `check_site.py` once more, with the new address.
6. For a picture when somebody shares the link: copy `docs/start.jpg` to `backend/flyquant/static/`, add `<meta property="og:image" content="https://example.com/assets/start.jpg">` to `index.html`, commit, push, and run `vercel deploy --prod`.

## When something goes wrong

| What you see | What it means |
|---|---|
| "Missing local files" | The data was not uploaded. Deploy from this folder, not from a fresh clone. |
| The page stays at "Waking the flies" | Look at the runtime logs. The first visit after a deployment takes some seconds longer. |
| The build says the function is too big | Something new was added to `dependencies` in `pyproject.toml`. About 400 of 500 MB are in use. |
| "One day" loses its connection | Vercel ends a connection after 5 minutes, and the page dials again by itself. If it still fails, check that Fluid compute is on. |
| The final test only offers ready ideas | `DEEPSEEK_API_KEY` is missing in Production. Add it, then deploy again. |

This guide was checked against Vercel's documentation in December 2026, and the exact list of uploaded files was tested on this computer. Nobody has deployed it to Vercel yet. If the documentation says something else today, believe the documentation.
