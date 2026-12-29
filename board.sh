#!/bin/bash
# Switches on the leaderboard and the ride counter of the Dropline website: puts the new database rules into the game's Firebase project.
# Open Cloud Shell with the Google account that owns the project, and paste:
#   bash <(curl -fsSL https://raw.githubusercontent.com/detevasi-cyber/dropline/sign-in/board.sh)
# It changes nothing else, and can be run again.
set -Eeuo pipefail
P=dropline-68e6b # the project the website uses, as in js/signin.js
trap 'echo; echo "It did not work. Is this the Google account you made the Dropline project with? If yes, copy everything from the start and send it to Claude."' ERR

echo "Google account: $(gcloud config get-value account 2>/dev/null || true)"; gcloud auth print-access-token > /dev/null # Google asks for permission here, once
echo "Switching on the leaderboard and the counter. This takes about a minute."
cd "$(mktemp -d)"; curl -fsSL https://raw.githubusercontent.com/detevasi-cyber/dropline/sign-in/firestore.rules -o firestore.rules
echo '{ "firestore": { "rules": "firestore.rules" } }' > firebase.json
GOOGLE_CLOUD_QUOTA_PROJECT=$P npx -y firebase-tools@15.40.0 deploy --only firestore:rules --project "$P" --non-interactive
echo; echo "Looking whether the website can open them now."
for i in {1..30}; do curl -fs -o /dev/null "https://firestore.googleapis.com/v1/projects/$P/databases/(default)/documents/board/hardline%3Ahardline/riders?pageSize=1" && curl -fs -o /dev/null "https://firestore.googleapis.com/v1/projects/$P/databases/(default)/documents/days?pageSize=1" && break; [ "$i" = 30 ] && false; sleep 4; done # Google needs a moment to spread new rules
echo; echo "Finished. The leaderboard and the counter are on."
