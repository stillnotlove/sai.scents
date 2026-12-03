from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import json
root=Path(__file__).resolve().parent.parent
import re,base64
pub=root/'dist'
def boot(page,collection=False):
 html=(pub/'index.html').read_text();html=re.sub(r'<link\b[^>]*>','',html);html=re.sub(r'<script\s+src=[^>]+></script>','',html)
 page.set_content(html);page.add_style_tag(content=(pub/'styles.css').read_text())
 assets={f.name:base64.b64encode(f.read_bytes()).decode() for f in (pub/'assets').glob('*') if f.is_file()}
 pack={f.stem.replace('cold-steel-',''):base64.b64encode(f.read_bytes()).decode() for f in (pub/'packaging/assets').glob('*.svg')}
 css=(pub/'packaging/packaging-viewer.css').read_text()
 for file in ['paper-grain.webp','stick-bed.webp']:
  encoded='data:image/webp;base64,'+base64.b64encode((pub/'packaging/assets'/file).read_bytes()).decode();css=css.replace('./assets/'+file,encoded)
 bed='data:image/webp;base64,'+base64.b64encode((pub/'packaging/assets/stick-bed.webp').read_bytes()).decode()
 viewer=(pub/'packaging/packaging-viewer.js').read_text().replace("import { createPaperRenderer } from './three-paper.js';", "const createPaperRenderer=async()=>{throw Error('WebGL dependency unavailable in QA environment')};")
 viewer=viewer.replace("new URL('stick-bed.webp',ASSETS).href",repr(bed))
 viewer=viewer.replace("const ASSETS = new URL('./assets/', import.meta.url);", "").replace("const asset = name => new URL(`cold-steel-${name}.svg`, ASSETS).href;","const asset=name=>window.__pack[name];").replace("const css = new URL('./packaging-viewer.css', import.meta.url).href;","const css=window.__packCSS;")
 page.evaluate('''([assets,pack,css,viewer])=>{const url=(b64,mime)=>URL.createObjectURL(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],{type:mime}));window.__assetUrls={};window.__pack={};for(const [k,v] of Object.entries(assets))window.__assetUrls[k]=url(v,k.endsWith('.webp')?'image/webp':'image/png');for(const [k,v] of Object.entries(pack))window.__pack[k]=url(v,'image/svg+xml');window.__packCSS=URL.createObjectURL(new Blob([css],{type:'text/css'}));window.__viewer=URL.createObjectURL(new Blob([viewer],{type:'text/javascript'}));} ''',[assets,pack,css,viewer])
 js=(pub/'app.js').read_text().replace('const asset = n => `/assets/${n}`;','const asset = n => window.__assetUrls[n];').replace("import('/packaging/packaging-viewer.js')","import(window.__viewer)")
 js=js.replace("if(push) history.pushState({view:next}, '', next==='intro'?'/':`/?view=${next}`);",'if(push) void 0;')
 if collection:js=js.replace("current = valid(new URLSearchParams(location.search).get('view') || 'intro');","current='collection';")
 page.add_script_tag(content=js)
results=[]
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w,h,label in [(1440,900,'desktop'),(390,844,'mobile'),(320,640,'small-mobile')]:
  page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=label!='desktop',is_mobile=label!='desktop')
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(6500)
  boot(page);page.locator('#intro-enter').click();page.wait_for_timeout(540)
  assert page.locator('.product-card').count()==5
  for ident in ['holder','matches','zine','vinyl']:
   page.locator(f'[data-product={ident}]').click();assert page.locator('.modal-visual img').evaluate('e=>e.decode().then(()=>e.naturalWidth>0)')
   if ident=='holder':page.locator('[data-add=holder]').click()
   else:assert page.locator('.modal-action-row button').is_disabled()
   page.keyboard.press('Escape');page.locator('.modal-sheet').wait_for(state='detached')
  page.locator('[data-product=rice]').click();viewer=page.locator('sai-packaging');viewer.wait_for();page.wait_for_function("['css','three'].includes(document.querySelector('sai-packaging')?.dataset.renderer)");page.wait_for_timeout(450)
  assert page.locator('.modal-info h2').inner_text()=='Rice Smoke';assert '$15' in page.locator('.modal-price').inner_text()
  assert viewer.locator('[data-mode]').count()==2;assert viewer.locator('.stick-bed').get_attribute('data-count')=='24'
  assert viewer.locator('.face.back img').evaluate('e=>e.decode().then(()=>e.naturalWidth>0)')
  assert page.locator('.modal-sheet').evaluate('e=>e.scrollWidth<=e.clientWidth+1'),label
  stage=viewer.locator('.stage');stage.scroll_into_view_if_needed();b=stage.bounding_box();q0=viewer.evaluate('e=>e.q.slice()')
  if label=='desktop':
   page.mouse.move(b['x']+b['width']*.5,b['y']+b['height']*.45);page.mouse.down();page.mouse.move(b['x']+b['width']*.72,b['y']+b['height']*.59,steps=8);page.mouse.up()
  else:stage.focus();page.keyboard.press('ArrowRight')
  page.wait_for_timeout(450);assert viewer.evaluate('(e,q)=>e.q.some((v,i)=>Math.abs(v-q[i])>.01)',q0)
  viewer.locator('[data-action=in]').click();page.wait_for_timeout(350);assert viewer.evaluate('e=>e.zoom>1.1')
  viewer.locator('[data-action=reset]').click();viewer.locator('.drawer').click();page.wait_for_timeout(650);assert viewer.evaluate('e=>e.openAmount>.99')
  if label in ('desktop','mobile'):page.screenshot(path='/mnt/data/sai20-'+label+'.png')
  viewer.locator('[data-mode=photo]').click();assert viewer.locator('.photo').is_visible();assert viewer.locator('.photo img').evaluate('e=>e.decode().then(()=>e.naturalWidth>0)');assert viewer.locator('.drawer').is_disabled()
  viewer.locator('[data-mode="3d"]').click();assert viewer.locator('.drawer').is_enabled()
  page.locator('[data-add=rice]').click();assert '(02)' in page.locator('#bag-count').inner_text();assert viewer.is_visible()
  assert viewer.evaluate('e=>e.shadowRoot.querySelectorAll(".face,.stick-side").length < 40');assert viewer.evaluate('e=>e.mode==="3d"');renderer=viewer.get_attribute('data-renderer');page.keyboard.press('Escape');page.locator('.modal-sheet').wait_for(state='detached');assert page.locator('#view').evaluate('e=>!e.inert')
  page.locator('[data-product=rice]').click();page.locator('sai-packaging').wait_for();assert page.locator('sai-packaging').count()==1;page.keyboard.press('Escape');page.locator('.modal-sheet').wait_for(state='detached')
  page.locator('[data-view=bag]').click();page.wait_for_timeout(540);assert '$70' in page.locator('.summary-total').inner_text()
  page.locator('[data-qty=rice][data-delta="1"]').click();assert '$85' in page.locator('.summary-total').inner_text();assert '$85' in page.locator('.summary-total').inner_text()
  page.locator('[data-route=connections]').click();page.wait_for_timeout(540);assert page.locator('.connections-gallery img').count()==2
  page.locator('[data-route=philosophy]').click();page.wait_for_timeout(540);assert page.locator('.philosophy-card.text').count()==2
  page.locator('[data-route=connections]').click();page.wait_for_timeout(540);assert page.locator('#connections-heading').inner_text()=='Connections.'
  assert not errors,(label,errors)
  results.append({'viewport':label,'renderer':renderer,'products':5,'rotation':True,'zoom':True,'drawer':True,'photo':True,'cart':True,'navigation':True,'no_horizontal_overflow':True,'js_errors':errors});page.close();print(label,'OK',flush=True)
 page=browser.new_page(viewport={'width':1200,'height':800},reduced_motion='reduce');boot(page,collection=True);page.locator('[data-product=rice]').focus();page.keyboard.press('Enter');page.locator('sai-packaging').wait_for();page.keyboard.press('Shift+Tab');assert page.locator('[data-add=rice]').evaluate('e=>document.activeElement===e');page.keyboard.press('Tab');assert page.locator('.close-button').evaluate('e=>document.activeElement===e');page.keyboard.press('Escape');assert page.locator('.modal-sheet').count()==0;assert page.locator('[data-product=rice]').evaluate('e=>document.activeElement===e');results.append({'reduced_motion_and_keyboard':True});browser.close()
print(json.dumps(results,indent=2))
