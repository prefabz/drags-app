# drags.lol app (Windows)

drags.lol in its own window. Your TTS and Sound Alerts play from the app, so TikTok LIVE Studio can add
**drags.lol.exe** under Audio mixer → Application, and Desktop audio can stay muted.

Download: https://github.com/prefabz/drags-app/releases/latest/download/drags.lol-Setup.exe

## The free voice

`voice/` reads chat out loud on the PC itself: no limit, no internet, nothing to pay. The TTS page on drags.lol plays
`drags-voice://app/say?t=...` when it's open in this app, and falls back to the site's voice when that doesn't work.

    npm install
    npm run voice   gets the voice files (99 MB, checked)
    npm test
    npm run dist    builds the installer, then starts the packaged app and makes it say a line

What it's made with: LICENSES.txt
