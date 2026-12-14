#!/bin/bash
# usage: render.sh file.pptx dpi  -> /tmp scratch qa folder, sheets of 6 slides
SK=$(ls -d /root/.claude/skills/synced/*/pptx); Q=/tmp/claude-0/s/596261336296/scratchpad/qa
rm -rf $Q; mkdir -p $Q; cd "$(dirname "$1")"
python3 $SK/scripts/office/soffice.py --headless --convert-to pdf "$(basename "$1")" >/dev/null 2>&1
pdftoppm -jpeg -r ${2:-60} "${1%.pptx}.pdf" $Q/s
python3 - <<PY
from PIL import Image
import glob
fs=sorted(glob.glob('$Q/s-*.jpg'))
for g in range(0,len(fs),6):
    ims=[Image.open(f) for f in fs[g:g+6]]
    w,h=ims[0].size
    sheet=Image.new('RGB',(w*2,h*3),'white')
    for i,im in enumerate(ims): sheet.paste(im,((i%2)*w,(i//2)*h))
    sheet.save('$Q/sheet%02d.jpg'%(g//6+1),quality=85)
print(len(fs))
PY
