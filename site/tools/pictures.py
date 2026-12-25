# Turns the output of screens.js into the pictures in site/public/img. Needs Pillow.
# python3 site/tools/pictures.py <folder with the screens>
import os, sys
from PIL import Image
src = sys.argv[1]
o = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/img/')
for n in ['jobs','states','hausa','fit','ready','form','form-top']:
    a=Image.open(f'{src}/{n}.png').convert('RGB')
    if n=='form':
        b=Image.new('RGB',(780,1142),'white'); b.paste(a.crop((0,328,780,1430)),(0,40)); a=b
    if n=='form-top': a=a.crop((0,0,780,1190))
    a.save(o+n+'.webp',quality=86,method=6)
