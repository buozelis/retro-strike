#!/bin/sh
# Builds retro-strike.zip from the committed tree for upload to Playground.
set -eu
cd "$(dirname "$0")/.."
if [ -n "$(git status --porcelain)" ]; then
  echo "warning: uncommitted changes are NOT included in the zip" >&2
fi
git archive --format=zip --output=retro-strike.zip HEAD
echo "wrote retro-strike.zip ($(git rev-parse --short HEAD))"
