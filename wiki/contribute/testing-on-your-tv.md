---
title: Testing on your TV
order: 2
---

# Testing on your TV

Chute is tested on three TVs: the maintainer's 2024 LG with webOS 24 and 26, and two of contributors, an LG C2 with webOS 26 and an LG C1 with webOS 6. Every other model is new ground, above all TVs with webOS 22 and 23. An hour with your TV tells the project things no other test can.

## You need

- an LG TV from 2021 or later;
- a Silo server you can sign in to, with at least one film and one series;
- a computer on the same network as the TV;
- a free LG developer account.

::: warning Use an account you can play with
The walk below changes watch progress and may mark titles as watched. Use a profile where that does no harm.
:::

## Install

### Without a command line

Follow the [install guide](https://github.com/Thazzr/chute/blob/main/docs/install.md):

1. Install LG's **Developer Mode** app on the TV, sign in with your LG developer account and switch **Dev Mode Status** on.
2. Install **webOS Dev Manager** on your computer and connect the TV.
3. Download the `.ipk` from the [latest release](https://github.com/Thazzr/chute/releases/latest) and install it.

Note the version in the file's name. You need it for the report.

To try what comes after the latest release, install the [nightly build](nightly.md) instead. Releases come on Fridays, so a report about the nightly build helps most until Thursday.

### With LG's command line

If you work with the source, the [development guide](https://github.com/Thazzr/chute/blob/main/docs/development.md#install-it-on-a-tv) shows the way with `ares-install`, and `npm run tv:deploy` to build and install in one step. Running `PROBE=1 npm run tv:deploy` opens a diagnostics screen instead of the app. It lists the codecs, containers and HDR flags your TV reports.

::: warning The probe shows more than you should share
The probe's raw device data can contain your TV's serial number, and its server section shows your server's address. Do not post a photo of the whole probe screen. The codec and display tables are fine.
:::

## What to walk through

Take notes as you go. For each step: did it work, did it look right, was it slow?

### 1. First start

- The start screen shows, then **Connect to a server**.
- Type your server's address and choose **Connect**.
- Sign in with the code or the QR code.
- Pick a profile.

### 2. Browsing

- **Home:** walk down the rows and along one row. Hold an arrow key. Does the focus follow smoothly?
- **Movies** and **Series:** open the **Library** view, use **Sort**, **Filter** and the letter rail.
- Open a movie's page, a series' page, a season and an episode. Press **Back** each time: does the focus land where you came from?
- **Search:** type a few letters and open a result.
- **Settings:** open each section.

Look closely at the layout. On older TVs, watch for buttons or cards that stick together without a gap, text that overlaps, and things that are cut off at the edges.

### 3. Playback

- Play a title and check **Info** for the **Method**. Try to find one title that plays as **Direct play** and one that plays as **Remux** or **Transcode**. Choosing a lower quality in the player forces a transcode.
- Skip with **Left** and **Right**, hold a key to scan, pause and resume.
- Change the audio track and the subtitle, if the title has several.
- Change the quality and change it back.
- Watch an episode to its end. Does **Up next** appear, and does the next episode start?
- Leave the player and resume the title. Does it continue where you stopped?

If you have them, try a 4K title, an HDR or Dolby Vision title, and one with surround sound. Does the TV show its HDR or Dolby Vision sign? Is there sound?

### 4. The remote

- Does **Back** work on every screen?
- On Home's tab, does **Back** ask **Exit the app?**
- If you have a Magic Remote: point and click, use the wheel, hold the click on a card.
- If your remote has Play, Pause or colour keys, try them. See [The remote](../guide/remote.md).

### 5. What only some servers have

The maintainer's server does not have everything Silo can do, so these need yours:

- **Live TV:** open the guide. With the nightly build, or from version 0.16.0 on, also start a channel, change it, pause and choose **Go live**.
- **Badges of your own** and **rows of collections**, if your server's owner has set them up.

The [open test issue](https://github.com/Thazzr/chute/issues?q=is%3Aissue+is%3Aopen+%22What+to+test+on+your+TV%22+in%3Atitle) lists what the current version needs tried most.

## What to report

Open the [report form](https://github.com/Thazzr/chute/issues/new/choose). One problem per report.

Always name:

- the **TV model**, for example `OLED55C1`;
- the **webOS version**, from the TV's settings under "About this TV" or "TV information";
- the **app version** you installed.

For playback, add the **Method** from the **Info** panel, the codec lines, and the details line of an error page. A photo of the TV helps for anything that looks wrong.

Never include your server's address, account names, e-mail addresses or tokens. Check your photos for them.

**"Everything worked" is a result too.** A short note that names the TV model, the webOS version and what you tried is very welcome, and tells the next person with that TV what to expect.

## Open questions about older TVs

The issues labelled `older TVs` list what is waiting for someone with such a TV. If one fits yours, say so in the issue before you start.
