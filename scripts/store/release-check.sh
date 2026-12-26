#!/usr/bin/env bash
# Decides whether a CI run may sign the app and upload it to the stores. Used by android.yml and ios.yml, where every
# step with a signing key or an upload depends on the output `release`.
#
# Only two things give release=true:
#   - a pushed tag app-v<version>, for example app-v2.3.2
#   - a manual run on master, or on such a tag, with the `upload` field switched on
# Everything else (pull requests, pushes to master, manual runs without the field) gives release=false.
#
# Fails when the tag does not match the version, when package.json, build.gradle and project.pbxproj disagree, or when
# an upload is asked for on another branch. Env: EVENT, REF, UPLOAD, and GITHUB_OUTPUT from the runner.
set -euo pipefail

release=false
case "${EVENT:-}" in
  push) case "${REF:-}" in refs/tags/app-v*) release=true ;; esac ;;
  workflow_dispatch) if [ "${UPLOAD:-}" = true ]; then release=true; fi ;;
esac

if [ "$release" = true ]; then
  version=$(sed -n 's/^  "version": "\([^"]*\)",\{0,1\}$/\1/p' package.json)
  [ -n "$version" ] || { echo "Ingen version fundet i package.json"; exit 1; }
  case "${REF:-}" in
    refs/tags/app-v*) [ "$REF" = "refs/tags/app-v$version" ] || { echo "Tagget ${REF#refs/tags/} passer ikke med version $version i package.json"; exit 1; } ;;
    refs/heads/master) ;;
    *) echo "Upload kan kun startes fra master eller et app-v-tag, ikke fra ${REF:-ukendt}"; exit 1 ;;
  esac
  android=$(sed -n 's/^ *versionName "\(.*\)"$/\1/p' android/app/build.gradle | sort -u)
  ios=$(sed -n 's/^.*MARKETING_VERSION = \(.*\);$/\1/p' ios/App/App.xcodeproj/project.pbxproj | sort -u)
  [ "$android" = "$version" ] || { echo "build.gradle har version $android, package.json har $version"; exit 1; }
  [ "$ios" = "$version" ] || { echo "project.pbxproj har version $ios, package.json har $version"; exit 1; }
fi

echo "release=$release" >> "$GITHUB_OUTPUT"
echo "Signering og upload til butikkerne: $release (${EVENT:-ukendt}, ${REF:-ukendt})"
