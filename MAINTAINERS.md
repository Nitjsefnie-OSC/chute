# How Chute is maintained

This page says who decides what, how an issue is taken, when a pull request is merged, when a release is made, and how someone becomes a maintainer. It is short on purpose; the working rules in full are in [`CLAUDE.md`](CLAUDE.md).

## Who

| Role | Who | May |
|---|---|---|
| Owner | [@Thazzr](https://github.com/Thazzr) | everything below, and alone: releases, features, changes to playback, the rules themselves |
| Maintainer | nobody yet | review, assign and label issues, merge what the table under *Merging* allows |
| Contributor | everyone | report, test on a TV, open pull requests |

## Taking an issue

- Say so in the issue. Whoever says so first gets it: the issue is assigned to them and labelled `in progress`.
- Read the comments before you say so. An assigned issue is taken.
- An issue that is assigned and has seen no sign of life for two weeks is asked about once, and is free again a week after that.
- A fault has an issue before it is fixed, and a pull request fixes one issue and names it.

## Merging

Every pull request needs a green gate. Beyond that:

| The pull request | Is merged |
|---|---|
| changes only documentation or only tests | once the gate is green |
| is a fix whose checks prove it (`Fixes #n`) | once a maintainer has read the diff |
| is a fix of what is shown, whose proof is owed on a TV (`Refs #n`) | once a maintainer has read the diff and the report of a run on a TV, the author's included |
| is any other fix whose proof is owed on a TV (`Refs #n`) | by the owner, after it ran on a TV |
| adds a feature or a screen | by the owner, after it ran on a TV; a new screen is looked at there, or in pictures from its author, before it is hardened |
| touches the playback session or the protocol | by the owner, after it ran on a TV with the screen on |
| changes tooling, a workflow, `CLAUDE.md` or this page | by the owner |

"What is shown" means how something is drawn, worded or laid out. What a key does, sign-in, stored data, the device profile and playback are not part of it, and neither is a case of doubt.

A run on the author's own TV, or on anyone else's, counts when the pull request says which TV and webOS version it was, what was done, and what was seen and heard. For a fix of what is shown, a picture or a video belongs to it. It must show nothing private: no server address, no account name.

`docs/roadmap.md` is updated by the owner, for several merged pull requests at once, so that they do not meet in that file.

Nobody merges their own pull request without a second pair of eyes, except the owner.

## Releases

From 2027-01-01 on a release comes once a week, on Friday, when something a viewer can see has come in. One fault does not wait: when the app does not start, nobody can sign in or nothing plays, its fix is released at once.

Changes to documentation, tests or the build alone start no release. A week runs like this:

- Features come in until Wednesday evening, after that only fixes.
- On Thursday `main` is installed and walked through on a TV. That state is what Friday releases.
- What is still unproven on a TV or broken by then is taken out again and comes a week later. It does not hold up the rest.

A release always carries all of `main`, so all of it is walked through before a fix that does not wait, too. And none is made while the gate on `main` is red.

Between releases, the [nightly build](https://thazzr.github.io/chute/contribute/nightly) carries what is on `main`.

## Becoming a maintainer

There is no application. The owner asks someone who, over several weeks,

- has had several pull requests merged,
- keeps the house rules without being reminded,
- answers questions about their work plainly and follows up,
- tests on a real TV, or says that they did not,
- has reviewed other people's pull requests usefully. This needs no rights, and is the best way to show judgement.

A maintainer gets write access to the repository. With it comes what the tables above say, and nothing more: releases, features and playback stay with the owner. Either side can end it at any time, without giving a reason.
