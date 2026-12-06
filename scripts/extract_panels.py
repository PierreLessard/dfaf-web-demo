"""Extract manual panel printing, masking hardware replaced by live controls.
Requires pymupdf. PDFs are research inputs, not bundled redistributions.
Usage: python scripts/extract_panels.py /path/to/reference-directory
"""
import sys,json,pathlib
import pymupdf as fitz
root=pathlib.Path(sys.argv[1]); maps=json.loads((root/'maps.json').read_text())
for name,config in maps.items():
 doc=fitz.open(root/(name+'.pdf')); page=doc[config['page']-1]
 svg=page.get_svg_image(text_as_path=True)
 # Keep original PDF vectors, transform from PDF points into measurement space.
 shapes=[]
 for c in config['controls']:
  r=c['size']*.43 if c['type']=='knob' else c['size']/2+1
  shapes.append(f'<circle cx="{c["x"]}" cy="{c["y"]}" r="{r}" fill="black"/>')
 for j in config['jacks']:
  shapes.append(f'<circle cx="{j["x"]}" cy="{j["y"]}" r="13" fill="black"/>')
 # Fasteners are live atlas sprites too.
 screws=([(84,138),(265,138),(628,138),(834,138),(84,448),(369,448),(628,448),(834,448)] if name=='sub' else [(x,y) for x in [103,336,582,815] for y in [config['top']+10,config['top']+320]])
 for x,y in screws:
  shapes.append(f'<circle cx="{x}" cy="{y}" r="9" fill="black"/>')
 # Mask printed button rims and LEDs; reproduce their physical geometry in CSS.
 for c in config['controls']:
  if c['type']=='button':
   w=c['size']*.6
   shapes.append(f'<rect x="{c["x"]-w}" y="{c["y"]-w}" width="{2*w}" height="{2*w}" fill="black"/>')
 leds=([(280+i*11.8,374) for i in range(8)] if name=='mother' else [(102+i*48.5,198+j*65) for j in range(2) for i in range(4)] if name=='sub' else [(386+i*15.35,341+j*53) for j in range(2) for i in range(8)])
 for x,y in leds: shapes.append(f'<circle cx="{x}" cy="{y}" r="5" fill="black"/>')
 top=config['top']
 # White under masked regions becomes transparent optically with invert + screen.
 output=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="72 {top} 774 330"><defs><mask id="hardware"><rect x="72" y="{top}" width="774" height="330" fill="white"/>'+''.join(shapes)+f'</mask></defs><rect x="72" y="{top}" width="774" height="330" fill="white"/><g mask="url(#hardware)"><g transform="scale(1.5)">{svg}</g></g></svg>'
 pathlib.Path('assets/panels/'+name+'.svg').write_text(output)
