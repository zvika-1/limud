#!/bin/bash
# usage: ./build.sh lesson2  -> builds + validates
cd "$(dirname "$0")"
export PPTX_SKILL_DIR=$(ls -d /root/.claude/skills/synced/*/pptx) NODE_PATH=$PWD/node_modules
node $1/build.js && for f in $(ls -t output/*.pptx | head -1); do python3 $PPTX_SKILL_DIR/scripts/office/validate.py $f | tail -3; done
