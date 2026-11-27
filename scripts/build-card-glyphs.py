"""Generate consistent outline card ranks; no runtime font dependency.
Usage: python scripts/build-card-glyphs.py [Latin font path] [CJK collection path]
"""
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from pathlib import Path
import json,sys
latin=TTFont(sys.argv[1] if len(sys.argv)>1 else '/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf')
cjk=TTFont(sys.argv[2] if len(sys.argv)>2 else '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',fontNumber=2,lazy=True)
def outline(text,font,x=1,y=1,height=20,maxwidth=20):
    glyphs=font.getGlyphSet();cmap=font.getBestCmap();svg=SVGPathPen(glyphs);bounds=BoundsPen(glyphs);advance=0
    for char in text:
        key=cmap[ord(char)]
        glyphs[key].draw(TransformPen(svg,(1,0,0,1,advance,0)))
        glyphs[key].draw(TransformPen(bounds,(1,0,0,1,advance,0)))
        advance+=font['hmtx'].metrics[key][0]
    xmin,ymin,xmax,ymax=bounds.bounds
    sy=height/(ymax-ymin);sx=min(sy,maxwidth/(xmax-xmin))
    tx=x-xmin*sx;ty=y+ymax*sy
    matrix=f'{sx:.9f} 0 0 {-sy:.9f} {tx:.9f} {ty:.9f}'
    return f'<path d="{svg.getCommands()}" transform="matrix({matrix})"/>',bounds.bounds,[sx,0,0,-sy,tx,ty]
def wrap(paths):return '<svg viewBox="0 0 22 24" aria-hidden="true" focusable="false">'+paths+'</svg>'
glyphs={};metrics={}
for rank in ['2','3','4','5','6','7','8','9','10','J','Q','K','A']:
    path,box,matrix=outline(rank,latin,maxwidth=20 if rank=='10' else 18)
    glyphs[rank]=wrap(path);metrics[rank]={'box':box,'matrix':matrix}
for key,char in {'S':'♠','H':'♥','C':'♣','D':'♦','J':'✦'}.items():
    path,_,_=outline(char,latin,maxwidth=20)
    glyphs['suit-'+key]=wrap(path)
assert len(glyphs)==18
for key,char in [('SJ','小'),('BJ','大')]:
    first,_,_=outline(char,cjk,y=1,height=10,maxwidth=12)
    second,_,_=outline('王',cjk,y=12,height=10,maxwidth=12)
    glyphs[key]=wrap(first+second)
Path('assets/card-glyphs.json').write_text(json.dumps(glyphs,ensure_ascii=False,separators=(',',':'))+'\n')
# Verify the transformed ink bounds, independently of the display wrappers.
for rank,metric in metrics.items():
    xmin,ymin,xmax,ymax=metric['box'];sx,_,_,sy,tx,ty=metric['matrix']
    top=sy*ymax+ty;bottom=sy*ymin+ty
    assert abs(top-1)<1e-6,(rank,top)
    assert abs(bottom-21)<1e-6,(rank,bottom)
    assert abs(sx*xmin+tx-1)<1e-6
    assert sx*xmax+tx<=21.000001
print('Verified all 13 ranks: identical visible top, height, and left alignment')
src=Path('index.html').read_text()
a=src.find('/* card glyphs begin */');b=src.find('/* card glyphs end */')
licenses='\n'.join(Path(p).read_text() for p in ['assets/licenses/dejavu.txt','assets/licenses/noto-cjk.txt'])
block='/* card glyphs begin */\n/*\n'+licenses.replace('*/','* /')+'\n*/\nconst cardGlyphs='+json.dumps(glyphs,ensure_ascii=False,separators=(',',':'))+';\n/* card glyphs end */\n'
if a>=0:src=src[:a]+block+src[b+len('/* card glyphs end */'):]
else:src=src.replace('<script>','<script>\n'+block,1)
Path('index.html').write_text(src)
