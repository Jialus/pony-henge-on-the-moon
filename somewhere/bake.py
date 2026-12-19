"""With Vite running, run via Python Playwright and gltfpack 1.3 on PATH."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys, base64, subprocess, tempfile
folder=Path(__file__).resolve().parent
detail='--detail' in sys.argv
if detail:sys.argv.remove('--detail')
output=folder/('detail' if detail else 'rides')
output.mkdir(exist_ok=True)
with sync_playwright() as p, tempfile.TemporaryDirectory() as temp:
 b=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
 page=b.new_page(reduced_motion='reduce')
 page.on('pageerror',lambda e: print(e))
 def expose(route):
    r=route.fetch()
    route.fulfill(response=r,body=r.text()+ '\nwindow.bakeNames=rides.map(r=>r.name);window.bake='+ (folder/'bake.js').read_text())
 page.route('**/src/gallery.js*',expose)
 page.goto('http://127.0.0.1:5173/')
 page.wait_for_function('!!window.bake')
 names=page.evaluate('window.bakeNames')
 for i,ride in enumerate(names):
    if sys.argv[1:] and ride not in sys.argv[1:]:continue
    name,data=page.evaluate('args=>bake(...args)',[i,detail])
    path=Path(temp)/(name+'.glb')
    path.write_bytes(base64.b64decode(data))
    ratio={'Chestnut':.8,'Button':.75,'Pearl':.32,'Confetti':.23}.get(name,.44) if detail else (.14 if name in ('Valentine','Chestnut') else .065)
    subprocess.run(['gltfpack','-i',str(path),'-o',str(Path(temp)/('packed'+path.name)),'-cc','-ce','ext','-si',str(ratio),'-se','0.0018' if detail else '0.004' if name in ('Valentine','Chestnut') else '0.012','-sp','-vtf','-vpf','-kn'],check=True)
 b.close()
 for asset in Path(temp).glob('packed*.glb'):
    (output/asset.name[6:]).write_bytes(asset.read_bytes())
