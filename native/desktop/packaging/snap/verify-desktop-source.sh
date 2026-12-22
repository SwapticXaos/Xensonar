#!/usr/bin/env bash
# Validate the package build ID against the desktop workflow's source revision.
set -euo pipefail
[[ $# == 3 ]] || { echo 'Usage: verify-desktop-source.sh EVENT HEAD_SHA PACKAGE_VERSION' >&2; exit 2; }
event=$1 head=$2 version=$3
[[ $head =~ ^[0-9a-f]{40}$ && $version =~ \.([0-9a-f]{7})$ ]] || { echo 'Invalid desktop revision or package version' >&2; exit 1; }
suffix=${BASH_REMATCH[1]}
case "$event" in
  push|workflow_dispatch)
    [[ $suffix == "${head:0:7}" ]] || { echo 'Package does not match the desktop run revision' >&2; exit 1; }
    printf '%s\n' "$head"
    ;;
  pull_request)
    # Checkout uses GitHub's synthetic merge commit, not the PR head.
    commit=$(gh api "repos/${GITHUB_REPOSITORY}/commits/${suffix}")
    resolved=$(jq -er '.sha | select(test("^[0-9a-f]{40}$"))' <<< "$commit")
    [[ ${resolved:0:7} == "$suffix" ]] || exit 1
    jq -e --arg head "$head" '.parents | length == 2 and .[1].sha == $head' <<< "$commit" >/dev/null || {
      echo 'Desktop merge commit does not have the recorded pull-request head as its second parent' >&2; exit 1;
    }
    printf '%s\n' "$resolved"
    ;;
  *) echo "Unsupported desktop workflow event: $event" >&2; exit 1 ;;
esac
