---
title: Getting started
order: 1
---

# Getting started

## What you need

- An LG TV from 2021 or later (webOS 6 or newer).
- A Silo server you can sign in to, and its address.
- A phone or computer, to confirm the sign-in.

::: warning Older TVs are less tested
Chute is built to run on TVs from 2021 on. The project's page lists [which webOS versions it was tested on](https://github.com/Thazzr/chute#before-you-install-it); on older TVs some screens may not look right yet. If you have such a TV, your [report](../contribute/testing-on-your-tv.md) helps a lot.
:::

## Install the app

Chute is in its first app store: the [Awesome App Store](https://tolgakurtuluss.github.io/awesome-webos/#io.github.thazzr.chute), a community store for LG TVs. It is not in the LG Content Store yet. That is the goal, and until then you need LG's **Developer Mode**:

1. Turn on Developer Mode on the TV.
2. Put the Awesome App Store on the TV, once, from your computer.
3. Open the store on the TV, search for Chute and install it. Updates come the same way.

You can leave the store out and install the `.ipk` file from the [releases page](https://github.com/Thazzr/chute/releases) from your computer instead.

The [install guide](https://github.com/Thazzr/chute/blob/main/docs/install.md) walks you through both ways. It takes about 15 minutes the first time and needs no command line.

::: warning Developer Mode runs out
A Developer Mode session lasts 1000 hours, about 41 days. When it runs out, the TV removes Chute, your sign-in and the store. Extend the session in the Developer Mode app now and then. The install guide says how.
:::

## Start the app

Chute opens with its start screen while it loads.

![The start screen with the Chute mark and a painted stroke below it](/img/start-screen.webp)

## Connect to your server

The first screen is **Connect to a server**.

1. Press OK on the **Server address** field. The TV's keyboard opens.
2. Type your server's address, for example `https://silo.example.com`.
3. Choose **Connect**.

![The Connect to a server screen with the Server address field and the Connect button](/img/connect-to-server.webp)

If the address starts with `http://`, a line below the field says that the connection is not encrypted: anyone listening on the network can see your sign-in and what you watch. You can connect all the same. If your server offers HTTPS, use its `https://` address.

If the address is wrong, the app tells you why:

| Message | What it means |
|---|---|
| That is not a valid server address. | Check for typing mistakes. |
| The server does not answer. | Check the address, and that the TV can reach the server from your network. |
| There is no Silo server at this address. | Something answers there, but it is not Silo. |
| This server uses an API version the app does not support. | The server is too old or too new for this version of Chute. |

## Sign in

The **Sign in** screen shows a web address, a QR code and a short code.

1. Scan the QR code with your phone. Or open the shown page (your server's `/activate` page) in a browser and type the code.
2. Make sure that browser is signed in to **your** Silo account. The TV gets the account that confirms the code.
3. Confirm. The TV signs in by itself a moment later.

![The Sign in screen with the QR code and the code to enter](/img/sign-in-code.webp)

- A code runs out after a while. The screen then says so and offers **New code**.
- **Sign in with password** lets you type your username and password with the TV's keyboard instead.
- **Change server** takes you back to the address.

## Pick a profile

If your account has more than one profile, the app asks **Who's watching?**

- Choose your profile with OK. A profile with a PIN asks for its four digits and opens after the last one.
- **Add profile** creates a new one, with an optional PIN of four digits. A longer or shorter PIN set in another Silo app does not work here; change it there to four digits.
- After you pick a profile, the app may ask whether to open it automatically next time. You can change that later under **Profile at launch** in the profile menu.

![The Who's watching screen with the profiles of the account](/img/profile-picker.webp)

You are now on [Home](home.md).

## The profile menu

Your avatar sits at the right end of the top bar. OK on it opens the profile menu:

- **Switch profile**
- **Profile at launch:** when the app asks who is watching (**Automatic**, **Every time**, **After 1 hour**, **After 12 hours**)
- **Settings:** see [Settings](settings.md)
- **Switch server:** Chute can hold several servers, each with its own sign-in. **Add server** adds one, **Remove** takes one off this TV.
- **Sign out**

A kids profile has no **Switch server** and no **Sign out**.

![The profile menu open under the avatar](/img/profile-menu.webp)

## The language

Chute speaks English and German. It follows the TV's language, or the **App language** you set for your profile in the [settings](settings.md).
