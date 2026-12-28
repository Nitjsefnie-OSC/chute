---
title: Ways to help
order: 1
---

# Ways to help

Chute is built in the open, and help is welcome. You do not need to write code.

## Test on your TV

This is the most useful help. Chute is tested on one TV, a 2024 LG with webOS 24 and 26. It targets every LG TV from 2021 on, and nobody knows how it behaves on most of them until someone tries.

→ [Testing on your TV](testing-on-your-tv.md)

## Report what you find

A good report names the TV model, the webOS version and the app version. See [Report a problem](../help/report-a-problem.md).

Never put a server address, an account name, an e-mail address or a token into an issue, a pull request or a commit.

## Build something

### Find an issue

- Issues labelled [`help wanted`](https://github.com/Thazzr/chute/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22) are open for anyone to build.
- [`good first issue`](https://github.com/Thazzr/chute/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) marks the smallest ones.

Each of these issues says what is already decided, what Silo's web app does, and what counts as done.

**Say so in the issue before you build.** A short comment is enough, and the issue is then assigned to you. It keeps two people from building the same thing.

For anything else larger than a small fix, open an issue first, so the behaviour is agreed before you write it.

### What the labels mean

| Label | Meaning |
|---|---|
| `bug` | Something does not work as it should. |
| `enhancement` | A new feature or an improvement. |
| `accepted` | Wanted, and in the roadmap. |
| `in progress` | Someone is on it. |
| `help wanted` | Open for anyone to build. |
| `good first issue` | A small one, good to start with. |
| `playback` | About the player or how titles play. |
| `older TVs` | About TVs with an older webOS than the test TV's. |
| `tests` | About the tests or the checks. |
| `needs info` | The report lacks something. It waits for an answer. |
| `wontfix` | Will not be done. The issue says why. |

### The rules that matter most

- **One pull request, one topic.** A new topic is a new pull request.
- **Conventional Commits.** Write commits like `fix(player): …` or `feat(search): …`. The subject becomes a line in the changelog. The body says why, how, and how you checked it. Do not edit `CHANGELOG.md`; it is generated.
- **Sign off your commits** (`git commit -s`). That confirms the Developer Certificate of Origin. There is no contributor license agreement.
- **No copied code.** Nothing is copied from Silo's repositories or from any other AGPL or GPL project. Read them to understand the behaviour, then write your own. New dependencies must fit the MPL-2.0.
- **Everything in the repository is English**, except the app's German texts. Every text in the app exists in English and German.
- **Made for the remote.** Every element is reachable with the arrow keys and OK, Back works everywhere, and the focus is always visible.
- **Tests come with the change.** Every new behaviour gets a test that would fail without it.

### Where to read on

- [Development guide](https://github.com/Thazzr/chute/blob/main/docs/development.md): setup, commands, running the app in a browser, installing on a TV, the checks.
- [Roadmap](https://github.com/Thazzr/chute/blob/main/docs/roadmap.md): every feature and its state, and where the TV differs from Silo's web app on purpose.
- [Design](https://github.com/Thazzr/chute/blob/main/docs/design.md): colours, type, layout and focus.
- [Contributing](https://github.com/Thazzr/chute/blob/main/CONTRIBUTING.md): the short version of the house rules.

## Security problems

Report them privately, never in a public issue: [github.com/Thazzr/chute/security/advisories/new](https://github.com/Thazzr/chute/security/advisories/new).

## How the project is run

Who merges what, when a release is made and how someone becomes a maintainer is written down in [`MAINTAINERS.md`](https://github.com/Thazzr/chute/blob/main/MAINTAINERS.md).
