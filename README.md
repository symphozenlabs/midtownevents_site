# Midtown Events website

One-page site for midtownevents.in, with an admin login that can change one thing: the event section on the home page.

- `src/home.html`: all other text, phone numbers and links
- `public/`: styles, pictures and the admin page
- `api/` and `lib/`: login and event saving

## Changing the event

Open `/admin`, sign in, edit and save. The website changes at once. The event also comes off by itself at closing time on its last day.

## On your computer

    npm install
    npm run dev

Then open http://localhost:5194. The first visit to `/admin` asks you to create a password. The event and login are saved in `.data/` on your computer, separate from the live site. To start again, delete `.data/`.

## Putting it live on Vercel

1. Import this repository in Vercel. No build settings are needed.
2. Storage: create a Neon Postgres database and connect it to the project. This adds `DATABASE_URL`. The tables are created automatically.
3. Settings > Environment Variables: add `SETUP_CODE`, any private phrase of 12 characters or more.
4. Deploy, open `/admin`, and enter `admin@midtownevents.in`, the setup code and a new password of 10 characters or more.

The setup code works once. It stops a stranger from creating the password before you do.

## Forgotten password

Change `SETUP_CODE` in Vercel to a new phrase and redeploy. `/admin` then asks for a new password, and everyone signed in is signed out.

Five wrong tries from one connection block sign-in from there for 15 minutes.
