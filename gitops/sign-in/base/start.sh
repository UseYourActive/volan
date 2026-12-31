#!/bin/sh
# Starts Keycloak. The realm file cannot ask "is there a value?", so this says it: what has no value is switched off.
GOOGLE_ENABLED=false
if [ -n "$GOOGLE_CLIENT_ID" ] && [ -n "$GOOGLE_CLIENT_SECRET" ]; then GOOGLE_ENABLED=true; fi
INVITE_ENABLED=false
if [ -n "$INVITE_CLIENT_SECRET" ]; then INVITE_ENABLED=true; fi
TRIPS_ENABLED=false
if [ -n "$TRIPS_CLIENT_SECRET" ]; then TRIPS_ENABLED=true; fi
export GOOGLE_ENABLED INVITE_ENABLED TRIPS_ENABLED
# Makes the realm when the database has none, and leaves one that is there alone.
exec /opt/keycloak/bin/kc.sh start --import-realm
