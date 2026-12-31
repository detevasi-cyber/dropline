#!/bin/bash
# Switches on the leaderboard (with guests), the ride counter, the rooms and friends of the Dropline website in the game's Firebase project.
# Open Cloud Shell with the Google account that owns the project, and paste:
#   bash <(curl -fsSL https://raw.githubusercontent.com/detevasi-cyber/dropline/sign-in/board.sh)
# It adds what is missing, deletes nothing and can be run again.
set -Eeuo pipefail
P=dropline-68e6b DB=$P-default-rtdb FROM=https://raw.githubusercontent.com/detevasi-cyber/dropline # P: the project the website uses, as in js/signin.js
trap 'echo; echo "It did not work. Is this the Google account you made the Dropline project with? If yes, copy everything from the start and send it to Claude."' ERR
fb() { GOOGLE_CLOUD_QUOTA_PROJECT=$P npx -y firebase-tools@15.40.0 "$@" --project "$P" --non-interactive; }; pick() { node -p "const r = JSON.parse(fs.readFileSync(0)); $1"; }
ask() { curl -sS --fail-with-body -H "Authorization: Bearer $(gcloud auth print-access-token)" -H "x-goog-user-project: $P" -H 'Content-Type: application/json' "$@"; }
again() { local i; for i in {1..25}; do "$@" && return; [ "$i" = 25 ] || sleep 4; done; false; } # Google needs a moment to spread what is new

echo "Google account: $(gcloud config get-value account 2>/dev/null || true)"; gcloud auth print-access-token > /dev/null # Google asks for permission here, once
echo "Switching on friends, the rooms, the leaderboard and the counter. This takes about two minutes."
cd "$(mktemp -d)"; for f in firestore.rules database.rules.json; do curl -fsSL "$FROM/sign-in/$f" -o "$f"; done; KEY=$(curl -fsSL "$FROM/gh-pages/js/signin.js" | grep -o 'AIza[0-9A-Za-z_-]*' | head -1) # the website's own key, not a secret
echo '{ "firestore": { "rules": "firestore.rules" }, "database": { "rules": "database.rules.json" } }' > firebase.json

echo; echo "== 1 of 3: the leaderboard and the counter"; fb deploy --only firestore:rules
echo; echo "== 2 of 3: guests can ride and be on the leaderboard without an account"; ask -X PATCH "https://identitytoolkit.googleapis.com/admin/v2/projects/$P/config?updateMask=signIn.anonymous.enabled" -d '{"signIn":{"anonymous":{"enabled":true}}}' | pick '"Guests: " + (r.signIn.anonymous.enabled ? "yes" : "no")'
echo; echo "== 3 of 3: the rooms and friends"; gcloud services enable firebasedatabase.googleapis.com --project "$P"; API=https://firebasedatabase.googleapis.com/v1beta/projects/$P/locations
look() { URL=$(ask "$API/-/instances/$DB" 2>/dev/null | pick 'r.databaseUrl || ""' 2>/dev/null) && [ -n "$URL" ]; }
make() { look || { printf .; ask -o made.json -X POST "$API/europe-west1/instances?databaseId=$DB" -d '{"type":"DEFAULT_DATABASE"}' > /dev/null 2>&1 || true; look; }; }
if ! look; then echo "Making the database for the rooms."
  if ! again make; then
    echo; cat made.json 2>/dev/null || true; echo; echo "Google wants you to press this button yourself:"
    echo "  1. Open https://console.firebase.google.com/project/$P/database"; echo "  2. Press Create Database. Choose Belgium (europe-west1), then Next, then locked mode, then Enable."; echo "  3. Come back here, press the arrow up key once and then Enter."; exit 1
  fi; fi
echo "$URL"; rules() { ask -X PUT "$URL/.settings/rules.json" --data-binary @database.rules.json || fb deploy --only database; }; again rules; echo

echo; echo "Looking whether the website can use all of it now."
docs=https://firestore.googleapis.com/v1/projects/$P/databases/\(default\)/documents; for d in board/timber%3Atimber/riders days; do again curl -fs -o /dev/null "$docs/$d?pageSize=1"; done
guest() { curl -sS --fail-with-body -o guest.json -H 'Content-Type: application/json' "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=$KEY" -d '{"returnSecureToken":true}'; }; again guest; T=$(pick r.idToken < guest.json) ID=$(pick r.localId < guest.json) # a guest makes a room and clears it away again
again curl -sS --fail-with-body -o /dev/null -X PUT "$URL/room/TESTER.json?auth=$T" -d "{\"line\":\"redwood:redwood\",\"open\":false,\"crash\":true,\"by\":\"$ID\",\"at\":{\".sv\":\"timestamp\"}}"
curl -sS --fail-with-body -o /dev/null -X DELETE "$URL/room/TESTER.json?auth=$T"
again curl -sS --fail-with-body -o /dev/null "$URL/people/TESTER.json?auth=$T" # refused as long as the rules for friends are not there
run="$docs/board/timber%3Atimber/riders/${ID}_test"; as=(-H "Authorization: Bearer $T" -H 'Content-Type: application/json') # and puts a run on the leaderboard and takes it off again
again curl -sS --fail-with-body -o /dev/null "${as[@]}" -X PATCH "$run" -d '{"fields":{"name":{"stringValue":"Guest 10000"},"no":{"stringValue":"0"},"best":{"integerValue":"3600"},"runs":{"arrayValue":{"values":[{"integerValue":"3600"}]}}}}'
curl -sS --fail-with-body -o /dev/null "${as[@]}" -X DELETE "$run"; curl -sS -o /dev/null -H 'Content-Type: application/json' "https://identitytoolkit.googleapis.com/v1/accounts:delete?key=$KEY" -d "{\"idToken\":\"$T\"}"
echo; case $URL in *europe-west1*) echo "Finished. Friends are switched on now.";; *) echo "Almost finished. Copy this line and send it to Claude: $URL";; esac
