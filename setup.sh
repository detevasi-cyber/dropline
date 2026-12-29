#!/bin/bash
# Sets up the sign-in of the Dropline website in your own Firebase project: web app, email and Google sign-in, database and its rules.
# Open the project in the Firebase console, open Cloud Shell there and paste:
#   bash <(curl -fsSL https://raw.githubusercontent.com/detevasi-cyber/dropline/sign-in/setup.sh)
# It adds what is missing, deletes nothing and can be run again.
set -Eeuo pipefail
SITE=detevasi-cyber.github.io FROM=https://raw.githubusercontent.com/detevasi-cyber/dropline/sign-in
step() { STEP=$1; echo; echo "== $1"; }; trap 'echo; echo "It stopped at: $STEP. Copy everything from the start and send it to Claude."' ERR

step "Your project"
P=$(gcloud config get-value project 2>/dev/null || true); MAIL=$(gcloud config get-value account 2>/dev/null || true)
[ -n "$P" ] || { echo "No project is open here. Open your project at console.firebase.google.com and start Cloud Shell from there."; exit 1; }
echo "Project: $P"; gcloud auth print-access-token > /dev/null # Google asks for permission here, once
[[ $P == *dropline* ]] || { read -rp "Is this the project for the game? Type yes: " A; [ "$A" = yes ] || exit 1; } # its database rules get replaced, so it must not be another one
read -rp "Players see a contact address in the Google window. Press Enter for $MAIL, or type another one of yours: " A; MAIL=${A:-$MAIL}
cd "$(mktemp -d)"; fb() { GOOGLE_CLOUD_QUOTA_PROJECT=$P npx -y firebase-tools@15.40.0 "$@" --project "$P" --non-interactive; }; pick() { node -p "const r = JSON.parse(fs.readFileSync(0)).result; $1"; }

step "Web app"
echo "Loading the Firebase tool. All of this takes a few minutes."
[ "$(fb hosting:sites:list --json | pick 'r.sites.length')" != 0 ] || fb hosting:sites:create "$P" # the Google window lives there
APP=$(fb apps:list WEB --json | pick "r.find(a => a.displayName === 'Dropline')?.appId || ''")
[ -n "$APP" ] || APP=$(fb apps:create WEB Dropline --json | pick 'r.appId'); echo "$APP"; [[ $APP == 1:* ]]

step "Database, email and Google sign-in"
curl -fsSL "$FROM/firestore.rules" -o firestore.rules
MAIL=$MAIL node -e 'fs.writeFileSync("firebase.json", JSON.stringify({ firestore: { rules: "firestore.rules", location: "eur3" }, auth: { providers: { emailPassword: true, googleSignIn: { oAuthBrandDisplayName: "Dropline", supportEmail: process.env.MAIL } } } }))'
for i in 1 2 3; do fb deploy --only firestore,auth && break; [ $i = 3 ] && false; echo "A new project sometimes needs a moment. Trying again."; sleep 20; done

step "The address of the game"
CONFIG=https://identitytoolkit.googleapis.com/admin/v2/projects/$P/config; ask() { curl -sS --fail-with-body -o "$1" -H "Authorization: Bearer $(gcloud auth print-access-token)" -H "x-goog-user-project: $P" -H 'Content-Type: application/json' "${@:2}" || { cat "$1"; false; }; }
ask now.json "$CONFIG"
SITE=$SITE node -p 'JSON.stringify({ authorizedDomains: [...new Set([...(JSON.parse(fs.readFileSync("now.json")).authorizedDomains || []), process.env.SITE])] })' > new.json
ask then.json -X PATCH "$CONFIG?updateMask=authorizedDomains" -d @new.json; cat new.json

step "Finished"
LINE=$(fb apps:sdkconfig WEB "$APP" --json | pick 'const { apiKey, authDomain, projectId, appId } = r.sdkConfig; JSON.stringify({ apiKey, authDomain, projectId, appId })')
echo "Copy this line and send it to Claude. It is not a secret:"; echo; echo "$LINE"
