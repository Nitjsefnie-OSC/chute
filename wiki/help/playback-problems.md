---
title: Playback problems
order: 1
---

# Playback problems

## Three ways a title can play

Your server and your TV agree on how each title plays. The player's **Info** panel names it under **Method**. Open it with the **Info** button in the player's bar, or with the blue key.

| Method | In plain words | What it costs |
|---|---|---|
| **Direct play** | The TV plays the file exactly as it is on the server. | Nothing. Best quality, fastest start. |
| **Remux** | The picture and usually the sound stay as they are. The server only repacks them into a form the TV can stream (HLS). | Very little. The quality stays the same. |
| **Transcode** | The server converts the video, the audio or both while you watch. | Server power. The picture can be softer, and the start slower. |

The **Reason** line under it says why, for example **Audio is converted**, **Subtitles are burned in**, **Limited by this TV** or **Reduced for the connection**.

![The Info panel with the Method and Reason lines](/img/player-info-panel.webp)

## The error pages

When a title cannot play, the player shows one sentence, sometimes a line from the server, and a short details line. **Back** returns you to the title.

| The page says | What it means | What to try |
|---|---|---|
| **This server does not support this playback protocol.** | The server is too old for Chute. | Ask whoever runs the server to update Silo. |
| **This title has no playable file.** | The server knows the title but has no file for it right now. | Check the title in Silo's web app. The file may be missing or still being scanned. |
| **The server cannot play this title.** | The server found no way to deliver this file to your TV. | Try another **Version** on the title's page, if there is one. Otherwise report it. |
| **Playback failed.** | Something went wrong while starting or playing. Often it is the network. | Go back and start again. Try a lower quality. |
| **The playback session has ended.** | The server closed the playback, for example after a restart. | Start the title again. It resumes where you were. |

The details line looks like `Direct play · 4 · 1a2b3c4d`: the method, an error code and a short session number. It holds no address and no account. Copy it when you [report a problem](report-a-problem.md).

### Notices that are not errors

- **Playback stopped because it was paused for too long.** The server ends a playback that stays paused for a long time. Choose **Resume from …** to continue at the same place.
- **An administrator ended this playback session.** Someone stopped it from Silo's dashboard. A reason may stand under it.
- **Server restarting** / **Server shutting down:** playback may end shortly.

## It keeps buffering

When the video stalls again and again, Chute shows **Playback keeps buffering** with two choices:

- **Lower quality:** the server sends a smaller stream.
- **Keep quality:** nothing changes.

After a lowering you see **Quality lowered to stop buffering**, and **Restore quality** takes it back. **This video can't go lower** means the smallest quality already plays.

Whether Chute asks, lowers by itself or does nothing is **Lower quality when buffering** in the [settings](../guide/settings.md).

## Changing the quality yourself

Open the quality menu in the player's bar.

- **Auto** plays the original whenever the TV and the connection can handle it.
- A lower entry makes the server convert the video to that size and bitrate.
- The stream reloads for a moment at the same position.
- If the new quality does not play, Chute returns to the one before and says **This quality can't be used right now.**
- Your pick holds for this title. For every title, set **Preferred quality** and **Maximum bitrate** in the settings.

## What to try

1. **Start it again.** Go back and choose **Resume**.
2. **Look at Info.** Note the **Method** and the **Reason**.
3. **Lower the quality** in the player. If that helps, the connection is the limit.
4. **Test the connection:** **Settings → Connection → Test speed**. A cable is usually steadier than Wi-Fi.
5. **Reset a learned limit.** If the settings show "Limited to … after buffering", **Reset** removes it.
6. **Try another title.** If only one file fails, the file is the cause. If everything fails, look at the server or the network.
7. **Try the same title in Silo's web app.** If it fails there too, the problem is on the server.
8. **Restart the app.** Leave it with **Back** on Home and **Exit**, then open it again.

Still stuck? [Report it](report-a-problem.md), with the method and the details line.

## Other things you may see

- **This track isn't available right now.** The audio or subtitle track you chose cannot be delivered. The old one keeps playing.
- **Something went wrong – This screen could not be shown.** A screen failed to draw. Choose **Back** or **Restart**, and please report what you did just before.
- A black picture with sound, or the other way round: note the **Codec** lines in **Info** and report it with your TV model.
