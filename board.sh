#!/bin/bash
# Switches on the leaderboard of the Dropline website: puts the new database rules into your own Firebase project.
# Open the project in the Firebase console, open Cloud Shell there and paste:
#   bash <(curl -fsSL https://raw.githubusercontent.com/detevasi-cyber/dropline/sign-in/board.sh)
# It changes nothing else, and can be run again.
set -Eeuo pipefail
trap 'echo; echo "It did not work. Copy everything from the start and send it to Claude."' ERR

P=$(gcloud config get-value project 2>/dev/null || true)
[ -n "$P" ] || { echo "No project is open here. Open your project at console.firebase.google.com and start Cloud Shell from there."; exit 1; }
echo "Project: $P"; gcloud auth print-access-token > /dev/null # Google asks for permission here, once
[[ $P == *dropline* ]] || { read -rp "Is this the project for the game? Type yes: " A; [ "$A" = yes ] || exit 1; } # its database rules get replaced, so it must not be another one
cd "$(mktemp -d)"; curl -fsSL https://raw.githubusercontent.com/detevasi-cyber/dropline/sign-in/firestore.rules -o firestore.rules
echo '{ "firestore": { "rules": "firestore.rules" } }' > firebase.json
echo "This takes about a minute."
GOOGLE_CLOUD_QUOTA_PROJECT=$P npx -y firebase-tools@15.40.0 deploy --only firestore:rules --project "$P" --non-interactive
echo; echo "Finished. The leaderboard is on."
