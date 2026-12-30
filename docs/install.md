# Install Chute on your LG TV

Chute is not in the LG Content Store yet. Until it is, you install it yourself, with your TV in LG's **Developer Mode**. This guide does it with a free desktop program and needs no command line.

There are two ways to get Chute. Both start with steps 1 to 3:

- **From the [Awesome App Store](https://tolgakurtuluss.github.io/awesome-webos/#io.github.thazzr.chute)**, a community app store for LG TVs and the first store Chute is in. You put the store on the TV once, and from then on you install and update Chute on the TV itself.
- **From a file** of our releases, with your computer for every update.

**You need:**

- an LG TV from 2021 or later (webOS 6 or newer);
- a Silo server you can sign in to;
- a computer with Windows 10 or newer, macOS or Linux, on the same network as the TV;
- an LG developer account: sign up at [webostv.developer.lge.com](https://webostv.developer.lge.com).

It takes about 15 minutes the first time.

## 1. Turn on Developer Mode on the TV

1. On the TV, open the LG Content Store, search for **Developer Mode**, and install that app.
2. Open it and sign in with your LG developer account.
3. Switch **Dev Mode Status** on. The TV restarts.
4. Open the Developer Mode app again and switch **Key Server** on. Leave the app open: it shows a six-character **passphrase** at the bottom left. Case matters.
5. Look up the TV's **IP address**. It is in the TV's network settings, in the details of the connection, for example `192.168.1.50`.

LG's own description of these steps: [Developer Mode app](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app).

## 2. Install webOS Dev Manager on your computer

[webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop) is a free, open-source program from the webOS Homebrew community. It installs apps on a TV in Developer Mode. It is not made or supported by LG.

1. Open its [latest release](https://github.com/webosbrew/dev-manager-desktop/releases/latest).
2. Download the file for your system:
   - Windows: the `.msi`;
   - macOS: the `.dmg`;
   - Linux: the `.AppImage`, `.deb` or `.rpm`.
3. Install it and start it. On a Mac, allow it to access the local network when asked.

## 3. Connect the TV

1. In Dev Manager, add a device.
2. Enter the TV's IP address and the passphrase from step 1, and keep the other fields as they are.
3. Dev Manager connects to the TV. If it does not, see [When something does not work](#when-something-does-not-work).

You do this only once. Key Server is needed only while adding the TV; you can switch it off afterwards.

## 4. Install Chute

### From the Awesome App Store

The [Awesome App Store](https://github.com/tolgakurtuluss/awesome-webos/tree/main/tv-app#readme) is a free, open-source app for the TV. It belongs to [Awesome webOS](https://tolgakurtuluss.github.io/awesome-webos/), a community catalog of apps for LG TVs. It needs no root.

1. On your computer, open [the store's entry in the catalog](https://tolgakurtuluss.github.io/awesome-webos/?official=1#com.tk.awesomewebos) and choose **Download .ipk**.
2. In Dev Manager, choose to install an app and select the downloaded file.
3. On the TV, open **Awesome App Store**. The first time it asks for your language and shows its safety notes.
4. Under **Apps**, open the search with the magnifier and type `Chute`.
5. Open Chute and press **Install**.

Good to know:

- The store is made by the Awesome webOS community, not by LG and not by this project. Being listed there is no security check, and each app comes straight from its own project.
- For Chute that is the file of our latest release. The store compares it with its checksum before installing it.
- The store is new. If it downloads Chute but cannot install it, take the file instead.

### From a file

1. Open the [latest Chute release](https://github.com/Thazzr/chute/releases/latest).
2. Download the file ending in `.ipk`: `io.github.thazzr.chute_<version>_all.ipk`.
3. In Dev Manager, choose to install an app and select the downloaded `.ipk`.

To check the download, compare the file with the `.sha256` file next to it on the release page. This step is optional.

### Start it

Chute appears among the TV's apps. Start it, enter your Silo server's address, and sign in: with the code the TV shows, confirmed on your phone, or with your password.

## 5. Keep Developer Mode running

A Developer Mode session lasts **1000 hours**, a bit more than 41 days. The Developer Mode app shows the time left as "Remain Session".

**When it runs out, the TV turns Developer Mode off and removes Chute**, and with it your sign-in on this TV. The Awesome App Store goes too. To prevent that:

- open the Developer Mode app now and then and press **EXTEND** while the TV is online; or
- use **Renew session** in Dev Manager.

A session that has already run out cannot be extended. Then you turn Developer Mode on again and install Chute again.

Good to know:

- Developer Mode also switches off after the TV has started ten times without a network connection.
- One LG developer account can have Developer Mode on one TV at a time.

## Updating to a new version

- **With the Awesome App Store:** open it on the TV. The number on its **Library** tab counts the apps that have an update. Update Chute there. A new release reaches the store within a day.
- **With a file:** download the new `.ipk` from the [releases](https://github.com/Thazzr/chute/releases) and install it the same way. On our test TVs the sign-in survived updates.

Either way the new version replaces the installed one.

Coming from v0.4.0 or older: those releases were called `silo-tv` and have another app ID, so Chute installs beside the old app instead of replacing it, and asks for the server and the sign-in once more. Remove the old app afterwards, in Dev Manager or the way your TV removes any app.

## When something does not work

- **Dev Manager cannot connect:**
  - check that the TV and the computer are on the same network;
  - check that Key Server is on in the Developer Mode app, and the passphrase is typed exactly;
  - the TV's IP address may have changed: look it up again. A fixed IP address for the TV in your router avoids this.
- **The TV does not answer although Key Server is on:** open the Developer Mode app and accept LG's terms if it asks.
- **The Awesome App Store does not show Chute, or cannot install it:** install the file instead (step 4). A problem with the store itself belongs in [its own issues](https://github.com/tolgakurtuluss/awesome-webos/issues).
- **Chute disappeared:** the Developer Mode session ran out. See step 5.
- **A problem in Chute itself:** please [report it](https://github.com/Thazzr/chute/issues/new/choose) with your TV model and webOS version.

## Other ways

- **Command line:** with LG's webOS CLI (`ares-install`), see [`development.md`](development.md#install-it-on-a-tv). It is the way for developers.
- **Homebrew Channel:** an app store of the webOS Homebrew community. It is not needed for Chute, and Developer Mode's time limit applies to it as well. If you have it on a rooted TV, you can add the Awesome webOS catalog to it, under **Settings** → **Add repository**: `https://tolgakurtuluss.github.io/awesome-webos/apps.json`.
