---
title: Quality
order: 3
---

<script setup>
import { VPImage } from 'vitepress/theme';

const card = {
  light: 'https://thazzr.github.io/chute/status/test-results-light.svg',
  dark: 'https://thazzr.github.io/chute/status/test-results-dark.svg',
};
</script>

# Quality

This card updates itself after every CI run on `main` and every weekly mutation run.

<VPImage :image="card" alt="Test results of the latest CI run on main: the gate's steps, unit and end-to-end test counts, code coverage and the mutation score" />

- [CI runs](https://github.com/Thazzr/chute/actions/workflows/ci.yml): the full gate, on every push to `main` and on every pull request.
- [Mutation report](https://thazzr.github.io/chute/mutation/): which small changes to the code the tests catch.
