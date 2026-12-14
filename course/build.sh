#!/bin/bash
# usage: ./build.sh lesson1  -> builds + validates + renders PNG sheets
cd "$(dirname "$0")"
export PPTX_SKILL_DIR=$(ls -d /root/.claude/skills/synced/*/pptx) NODE_PATH=$PWD/node_modules
node $1/build.js && python3 $PPTX_SKILL_DIR/scripts/office/validate.py output/*.pptx | tail -3
