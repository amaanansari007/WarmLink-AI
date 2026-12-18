"""Build a single portable client so the original Python handler can serve it."""
from pathlib import Path
from base64 import b64encode
root=Path(__file__).resolve().parent
def compile_page():
    html=(root/'shell.html').read_text(encoding='utf8')
    css='\n'.join((root/'css'/name).read_text(encoding='utf8') for name in ['base.css','features.css','clear.css'])
    parts=['engine','planner','views','scenario','operations','weather','cloud','assistant','storage']
    js='\n'.join((root/'js'/(name+'.js')).read_text(encoding='utf8') for name in parts)
    html=html.replace('<!--features-->',(root/'pages.html').read_text(encoding='utf8')).replace('/*CSS*/',css).replace('/*JS*/',js)
    for asset in (root/'assets').iterdir():
        if asset.suffix in ['.ttf','.webp']:
            html=html.replace('@@'+asset.name+'@@',b64encode(asset.read_bytes()).decode())
    return html
if __name__=='__main__':
    (root.parent/'index.html').write_text(compile_page(),encoding='utf8')
