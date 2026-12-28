---
title: Picture and sound
order: 2
---

# Picture and sound

## Who decides what

| | Decides |
|---|---|
| **Your TV** | which video and audio formats it can play, and whether it can show HDR and Dolby Vision |
| **Chute** | asks the TV what it can do and tells the server exactly that, nothing more |
| **Your server** | whether the file can go to the TV as it is, or must be repacked or converted |
| **Your profile's settings** | which language, subtitle and quality you get first |

So the same file can play directly on one TV and be converted for another.

## HDR and Dolby Vision

- Chute reads from your TV whether it supports HDR10, HDR10+ and Dolby Vision. It does not assume it from the model.
- When an HDR title plays as it should, the TV shows its own HDR or Dolby Vision sign at the start.
- The **Info** panel shows the **Dynamic range** of the file.
- If the server had to change something, a **Notice** line in **Info** says so:

| Notice | What it means |
|---|---|
| **HDR video was converted to SDR** | The server transcodes, and the HDR was lost on the way. Colours can look flatter. |
| **Dolby Vision data was removed** | The title plays as plain HDR. |
| **Only the base layer plays, without Dolby Vision** | The same: HDR10 instead of Dolby Vision. |

::: tip Colours look washed out?
Open **Info** and check the **Method**. A **Transcode** often drops HDR. Set the quality to **Auto** and check **Maximum bitrate** in the settings, so that the original can play.
:::

Picture modes, brightness and motion smoothing belong to the TV. Set them in the TV's own picture settings.

## Audio

- The **Audio** menu in the player lists the tracks with language, format and channels. It shows when a title has two or more.
- You can also choose the track before you play, with the **Audio** pill on the title's page.
- Your pick is remembered for the movie or the whole series.
- Which language plays first is **Spoken language** in the settings.
- If your TV cannot play a track's format, the server converts the audio. **Info** then says **Audio is converted**. The picture is not touched.
- **The volume** belongs to the TV and its remote. So do the sound output and the sound mode.

There is no audio delay setting. The TV's video player does not allow one. If picture and sound drift apart, look for a sync setting in your TV's or sound system's settings.

## Subtitles

- Choose a subtitle in the player's **Subtitles** menu, or with the **Subs** pill on the title's page.
- **Forced** means subtitles for foreign-language parts only. **SDH** means subtitles for the hard of hearing.
- **Embedded**, **External** and **Downloaded** say where a track comes from.

### What starts by itself

Your profile's settings decide: **Subtitle language**, **Subtitle behavior** and **Show forced subtitles**. They are the same settings as in Silo's web app.

### Out of sync

Use **Delay** in the **Subtitles** menu. Each press moves the subtitles by 100 ms. **Reset** returns to zero.

### Hard to read

**Appearance…** in the **Subtitles** menu changes size, font, colour, outline, background and position, with a live preview.

### Picture subtitles

Some subtitles are pictures, not text (common on discs). The TV cannot draw those, so the server burns them into the video. That means a **Transcode**, and **Info** says **Subtitles are burned in**. If the title also has a text subtitle, choosing it avoids the conversion.

### No subtitle in your language

**Search subtitles…** searches your server's subtitle providers. Pick a language, choose a result, and it is downloaded to the server and switched on. It shows only when the server has providers set up.

## Spoiler protection and posters

Blurred episode pictures and **Description hidden** are not a fault. They are **Blur unwatched episode images** and **Hide unwatched episode descriptions** in **Settings → Appearance**.
