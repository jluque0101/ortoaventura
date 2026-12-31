# OrtoAventura: El Archipiélago de las Letras

OrtoAventura is a game in Spanish that teaches spelling to schoolchildren, from 1º de Primaria to 4º de ESO. It follows the rules of the Real Academia Española.

The player is a sailor crossing 53 islands. Each island is a short quiz on one spelling rule. The islands are grouped into four archipelagos:

| Archipelago | Topic                                                    |
| ----------- | -------------------------------------------------------- |
| I           | Capital letters                                          |
| II          | Letters that are easy to confuse: b/v, g/j, h, c/z, ll/y |
| III         | Accents                                                  |
| IV          | Words that are easy to confuse                           |

It runs in a web browser, on a computer, tablet or phone. There is nothing to install for the children.

## How the game works

- Each child creates a player with a username, a password, their school year and an avatar. No email address is asked for.
- An island has up to 20 questions and the player has 3 lives. Finishing with more lives left gives more points.
- A player can complete one new island per day, so the game is played a little every day rather than all at once.
- The last island of each archipelago is a harder one that mixes questions from the whole archipelago.
- A ranking shows every player's points.
- A rules guide inside the game explains each spelling rule.
- Teachers have a panel where they can give a player an extra life, open the next island, lift the daily limit, set a new password or remove a player.

## Two ways to run it

|                         | Try-out mode                              | Class mode                                   |
| ----------------------- | ----------------------------------------- | -------------------------------------------- |
| Where progress is saved | In that one browser                       | In an online database                        |
| Ranking shared by all   | No                                        | Yes                                          |
| What you need           | A computer                                | A free Supabase account and a GitHub account |
| Good for                | Looking at the game, trying new questions | Using it with a class                        |

Start with try-out mode. Class mode builds on it.

## Try it on your computer

You need a computer and about ten minutes.

1. Install [Node.js](https://nodejs.org), version 22 or newer. Use the installer for your system and accept the defaults.
2. Download this project: on its GitHub page press the green **Code** button, choose **Download ZIP**, and unzip it.
3. Open a terminal in the unzipped folder. On Windows, open the folder, right-click an empty area and choose **Open in Terminal**. On a Mac, right-click the folder and choose **New Terminal at Folder**.
4. Type this and press Enter. It downloads what the game needs and takes a minute or two:

   ```
   npm install
   ```

5. Start the game:

   ```
   npm run dev
   ```

6. Open http://localhost:5173 in your browser.

To stop the game, go back to the terminal and press Ctrl+C. To start it again later, repeat steps 3, 5 and 6.

In this mode anyone can register, and everything is saved only in the browser you are using.

To see the teacher panel in this mode, create a file called `.env.local` in the project folder with this line, using a number you choose, and start the game again:

```
VITE_TEACHER_PIN=1234
```

## Set it up for a class

In class mode every child plays from the same web address and shares one ranking. The game is published as a web page with GitHub Pages, and the players and their progress are kept in a database at [Supabase](https://supabase.com). Both are free at the size of a school.

Do the steps of "Try it on your computer" first.

### 1. Create the database

1. Create an account at [supabase.com](https://supabase.com) and create a new project. Pick the region closest to your school; it cannot be changed later. Write down the database password it asks you to choose.
2. In the terminal, in the project folder, connect to your account. A browser window opens for you to confirm:

   ```
   npx supabase login
   ```

3. Connect the folder to your project. The project reference is the 20-letter code in your project's address in the Supabase dashboard:

   ```
   npx supabase link --project-ref YOUR_PROJECT_REFERENCE
   ```

4. Create the tables and the game rules in your database:

   ```
   npx supabase db push --remote
   ```

### 2. Adjust two settings in Supabase

In the Supabase dashboard, under **Authentication**:

- Turn **Confirm email** off (in the settings of the Email sign-in provider). The children have no email address, so there is nothing to confirm.
- Raise the limit for **sign-ups and sign-ins** (under Rate Limits) to 300 per 5 minutes. A whole class connects from the same school network, and the default of 30 is too low.

### 3. Create a class code

A class code is a word the children must type when they create their player. Without one, anybody who finds the web address could register and appear in the ranking.

In the Supabase dashboard open **Table Editor**, choose the table `class_codes`, and add a row with a code of at least 4 characters. Choose something that is not easy to guess. You can add several codes, one per class, and delete a code to stop new registrations with it. Players who already registered keep working.

### 4. Check it from your computer

1. In the Supabase dashboard, open **Project Settings**, then **API Keys**. You need the project URL and the **publishable** key. Do not use the secret key anywhere in this project.
2. In the project folder, create a file called `.env.local` with these two lines:

   ```
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REFERENCE.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
   ```

3. Run `npm run dev`, open http://localhost:5173 and register a player with your class code. That player is now in the online database.

### 5. Make yourself a teacher

1. Register your own player in the game.
2. In the Supabase dashboard open **Authentication**, then **Users**, and copy the id of your user.
3. In **Table Editor**, table `teachers`, add a row with that id.

Sign in again and the teacher panel appears. Teachers are not shown in the ranking.

### 6. Publish the game

1. Put the project in a GitHub repository of your own.
2. In the repository, open **Settings**, then **Pages**, and under **Source** choose **GitHub Actions**.
3. In **Settings**, then **Environments**, create an environment called `production`, limit it to the `main` branch, and add these secrets:

   | Secret                          | Where it comes from                              |
   | ------------------------------- | ------------------------------------------------ |
   | `VITE_SUPABASE_URL`             | Step 4                                           |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Step 4                                           |
   | `SUPABASE_PROJECT_REF`          | The 20-letter project reference                  |
   | `SUPABASE_DB_PASSWORD`          | The password you chose when creating the project |
   | `SUPABASE_ACCESS_TOKEN`         | Supabase dashboard, Account, Access Tokens       |

4. From then on, every change to the game that reaches the `main` branch is checked and, if the checks pass, published automatically a few minutes later. Nobody has to approve it. You can follow it in the repository's **Actions** tab, under **Publish site**, and start it by hand there with **Run workflow**. The web address is shown in **Settings**, then **Pages**. That is the address to give the children.

## At the start of each term

Free Supabase projects are paused after a week without use. The project includes a small automatic task (called Keep-alive, in the repository's **Actions** tab) that visits the database twice a week to prevent that. GitHub switches such tasks off when a repository has had no changes for 60 days, which happens over the summer. So before each term:

1. In the repository's **Actions** tab, open **Keep-alive**. If GitHub shows that it was disabled, enable it again.
2. In the Supabase dashboard, if the project shows as paused, press the button to resume it.
3. Open the game and sign in, to see that it works.
4. Consider a new class code for the new year.

## What is stored about the children

A username, a display name, a school year, an avatar, a password (stored scrambled, never readable) and their results. No email address, no real name unless they type one, no tracking.

There are no backups. If the Supabase project is deleted, the tables and rules can be created again with step 1, but the players and their progress are lost.

## Changing the questions

All questions are plain text files, one per island, in the folder `src/content/levels`. They can be edited with any text editor.

To add a question, open the island's file and add a block like this one to its `questions` list:

```json
{
  "type": "choice",
  "prompt": "Señala la forma correcta:",
  "options": ["Juan de la Cruz", "Juan De La Cruz", "juan de la cruz"],
  "answer": "Juan de la Cruz",
  "explanation": "Las preposiciones y artículos antepuestos a un apellido se escriben con minúscula."
}
```

There are three kinds of question:

| `type`   | What the player does       | What to write                                              |
| -------- | -------------------------- | ---------------------------------------------------------- |
| `choice` | Picks the correct form     | `options`, `answer`, `explanation`; `prompt` is optional   |
| `fill`   | Picks the word for the gap | The same, and `prompt` must contain `___` where the gap is |
| `error`  | Clicks the misspelled word | `prompt`, `sentence`, `errorWord`, `explanation`           |

In an `error` question, `errorWord` must be written exactly as it appears in the sentence, and must appear in it only once.

After editing, run this in the terminal. It reads every question and tells you which island and question has a mistake, if any:

```
npm run validate:content
```

The game shows 20 questions per island. If an island has more than 20, it currently always shows the same 20.

## For developers

Vite, React 19 and TypeScript, with Tailwind for styling and Supabase (Postgres) for accounts and data. Requires Node 22 or newer (the pipeline and the Docker images use Node 26); the database commands also need Docker.

| Command                                                 | What it does                                                            |
| ------------------------------------------------------- | ----------------------------------------------------------------------- |
| `npm test`                                              | Unit tests. They never use the project in `.env.local`                  |
| `npm run lint` / `npm run typecheck` / `npm run format` | Code checks                                                             |
| `npm run dev:phone`                                     | Development server that a phone on the same Wi-Fi can open. See below   |
| `npm run build`                                         | Production build into `dist/`                                           |
| `npm run db:start` / `npm run db:stop`                  | Local Supabase stack, with a dashboard at http://127.0.0.1:54323        |
| `npm run db:test`                                       | Database tests. They expect a local database with no players in it      |
| `npm run test:integration`                              | The app's database code against the local stack                         |
| `npm run db:sync -- --name what_changed`                | Turn edits in `supabase/schemas/` into a migration and apply it locally |
| `npm run db:levels`                                     | Regenerate the database's list of levels after adding or removing one   |
| `npm run measure -- https://address-of-the-game/`       | Measure how fast the published game loads. Needs Chrome                 |
| `docker build --target check .`                         | Every check, in a container                                             |
| `docker compose up`                                     | Development server in a container                                       |
| `docker compose --profile prod up --build web`          | The production build served on http://localhost:8080                    |

```
src/content/     Levels (one JSON file each), archipelagos, school years
src/domain/      Game rules as plain TypeScript: scoring, lives, daily limit
src/data/        ports.ts (what the screens use), local/ (browser storage), supabase/ (database)
src/features/    One folder per screen: auth, map, play, leaderboard, rules-guide, teacher
src/ui/          Avatar drawing, sounds
src/app/         App shell; backend.ts picks try-out mode or class mode from .env.local
supabase/        schemas/ (source of truth), migrations/ (generated from them), tests/
tests/           Unit tests and integration tests
```

Things to know before changing code:

- In class mode the database is the authority. Tables cannot be read or written directly; everything goes through the functions in `supabase/schemas/03_functions.sql`, which apply the game rules. The same rules exist in `src/domain/` for try-out mode and for what the screen shows, so a rule change has to be made in both places.
- Never edit a migration that has already been applied to a real project; change the files in `supabase/schemas/` and generate a new one.
- With `.env.local` pointing at a real project, `npm run dev` and `npm run build` use that project's real data.

### Test on a phone

There are two ways to see a change as a phone shows it.

**In the computer's browser**, for a quick look at the layout. Start `npm run dev`, open http://localhost:5173 in Chrome, open the developer tools (F12, or Cmd+Option+I on a Mac) and switch on the device toolbar (Ctrl+Shift+M, or Cmd+Shift+M on a Mac). Choose a phone from the list at the top. Firefox and Safari have the same thing under "Responsive Design Mode".

**On a real phone or tablet**, for touch, the on-screen keyboard and the real browser. The phone must be on the same Wi-Fi as the computer.

1. Run:

   ```
   npm run dev:phone
   ```

2. It prints an address such as `https://192.168.1.52:5173/`. Open it on the phone, typing the `https://`.
3. The phone warns that the connection is not private, because the certificate was made by your own computer a moment ago. Continue anyway: in Safari, **Show Details** and then **visit this website**; in Chrome, **Advanced** and then **Proceed**. It asks once, then again only when the computer's address changes or after about a month.
4. Register any player. Each device starts empty, and the page reloads by itself when you save a file.

This always runs in try-out mode, whatever `.env.local` says, so nothing done on the phone reaches a real project. To have the teacher panel, start it as `VITE_TEACHER_PIN=1234 npm run dev:phone`, or keep that line in `.env.local`.

Why not just `npm run dev -- --host`: the phone would open the page, but registering fails. Try-out mode needs a browser feature that exists only on `https://` pages and on `localhost`.

If the phone cannot open the address:

- It is on mobile data or on a guest Wi-Fi, not on the computer's network.
- A VPN on the computer is blocking the local network. Disconnect it for the test.
- The router keeps Wi-Fi devices apart ("client isolation" or "AP isolation").
- The computer's firewall refused the connection when it asked. On a Mac: System Settings, Privacy & Security, Local Network.

While it runs, anyone on the same network can open the game. Stop it with Ctrl+C. It needs the `openssl` command, which comes with macOS, Linux and Git for Windows.

### How a change reaches the players

Publishing and version numbers are separate. Merging a change puts it online; the version number is bookkeeping that follows afterwards.

1. Open a pull request. Its title must start with one of these words, because the title decides the next version number:

   | Title starts with | Use it for                            | Version       |
   | ----------------- | ------------------------------------- | ------------- |
   | `fix:`            | A correction                          | 0.1.0 → 0.1.1 |
   | `feat:`           | Something new for players or teachers | 0.1.0 → 0.2.0 |
   | `chore:`          | Upkeep, such as dependency updates    | No change     |
   | `ci:`             | The automatic tasks in `.github/`     | No change     |

2. The **CI** task checks the pull request: formatting, code checks, unit tests, database tests and the Docker build.
3. Merge it into `main`. CI runs once more, and when it passes, the **Publish site** task applies any new migrations to the database and then publishes the site. It then loads the published game as a phone on a slow connection would and writes how long it took on the run's page; the run turns red if the game has become slow to load. There is no approval step; the change is online a few minutes after the merge. A merge that only touches the automatic tasks, the tests, the Docker files or this README is not published, because the site would come out identical.
4. Separately, the **Version and release notes** task opens a pull request called a "release" pull request, or updates the one already open, with the next version number and the list of changes for `CHANGELOG.md`. This happens whether or not step 3 published anything. It collects every `fix:` and `feat:` merged since the last version; after only `chore:` and `ci:` changes there is none.
5. Merge the release pull request when you want to close a version. That creates the tag (for example `v0.2.0`) and the release notes. It publishes nothing: the changes were already online since step 3.

The list of changes in each version is in [`CHANGELOG.md`](CHANGELOG.md), which the release pull request updates, and on the repository's **Releases** page on GitHub.

Other automatic tasks, all in the **Actions** tab:

- **Security** reports (CodeQL for the code and the tasks themselves, Trivy for packages, the Dockerfile, the production image and committed secrets) run on every pull request, on `main` and weekly, and appear under the **Security** tab. Each run also prints a summary on its own page. The run turns red when a package has a serious vulnerability with a fix available, when a secret is committed, or when the Dockerfile has a serious problem. A red run does not stop publishing.
- **Dependabot** opens weekly pull requests with updates to the packages, the Docker images and the GitHub actions. The checks run on them like on any other pull request; merge them when they are green.
- GitHub actions are referenced by exact commit, with the version in a comment. Dependabot updates both.
- **Keep-alive** is described in "At the start of each term".
