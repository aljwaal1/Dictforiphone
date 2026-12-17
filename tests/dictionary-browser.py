"""Run alongside the companion Repetdic checkout: REPETDIC_DIR=/path/to/repetdic."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
import os, json, tempfile
from playwright.sync_api import sync_playwright, expect
repo=Path(__file__).resolve().parents[1]
class Sites(SimpleHTTPRequestHandler):
 def translate_path(self,path):
  if path.startswith('/repetdic/'):
   self.directory=os.environ.get('REPETDIC_DIR',str(repo.parent/'repetdic'))
   return super().translate_path(path.removeprefix('/repetdic'))
  self.directory=str(repo)
  return super().translate_path(path.removeprefix('/dictionary'))
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Sites)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p,tempfile.TemporaryDirectory() as tmp:
 opts={'executable_path':os.environ['CHROMIUM_EXEC']} if os.environ.get('CHROMIUM_EXEC') else {}
 b=p.chromium.launch(**opts,args=['--no-sandbox'])
 for width in (320,390):
  c=b.new_context(viewport={'width':width,'height':810},is_mobile=True,has_touch=True)
  page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'{base}/dictionary/');page.wait_for_function('!!navigator.serviceWorker.controller')
  page.evaluate("""() => {
    localStorage.setItem('qamoosi_school_pwa_v2',JSON.stringify({profile:0,sound:false,profiles:[{name:'First',points:31,mastered:{},wrong:{},hard:{}}],customWords:[{id:'custom-test',grade:'8',word_en:'auditmemo',meaning_ar:'أَثَـرٌ اِخْتِباريّ'}]}));
    localStorage.setItem('repetdic.third-party-test','DO NOT EXPORT');
  }""")
  c.set_offline(True);page.reload()
  page.locator('.nav [data-go="dict"]').click()
  page.locator('#search').fill('اثر اختباري')
  word=page.locator('[data-dict-save="custom-test"]')
  expect(word).to_be_visible()
  page.locator('#dictGrade').select_option('1');expect(word).to_have_count(0)
  page.locator('#dictGrade').select_option('');expect(word).to_be_visible()
  word.click();page.locator('#dictSaved').check();expect(word).to_be_visible()
  with page.expect_download() as dl: page.locator('#dictExportReview').click()
  export=Path(tmp)/'deck.json';dl.value.save_as(export)
  payload=json.loads(export.read_text())
  assert payload['decks'][0]['words']==[['auditmemo','أَثَـرٌ اِخْتِباريّ']]
  page.reload();page.locator('.nav [data-go="dict"]').click();page.locator('#dictSaved').check();expect(word).to_be_visible()
  assert page.evaluate("JSON.parse(localStorage.getItem('qamoosi_school_pwa_v2')).profiles[0].points")==31
  page.locator('.nav [data-go="home"]').click()
  page.locator('[data-go="settings"]').first.click()
  with page.expect_download() as backup: page.locator('[data-export-backup]').click()
  backupfile=Path(tmp)/'full.json';backup.value.save_as(backupfile)
  assert 'DO NOT EXPORT' not in backupfile.read_text()
  assert not errors,errors
  c.close()
  fresh=b.new_context();review=fresh.new_page()
  review.goto(f'{base}/repetdic/');review.locator('#customDecks summary').click()
  review.locator('#deckImport').set_input_files(str(export))
  expect(review.locator('#deckOverview')).to_contain_text('1 مستحقة')
  review.locator('#deckBegin').click();expect(review.locator('#deckFront')).to_have_text('auditmemo')
  review.locator('#deckReveal').click();expect(review.locator('#deckBack')).to_have_text('أَثَـرٌ اِخْتِباريّ')
  fresh.close()
  print('PASS',width,'offline cross-grade Arabic search, favorite persistence, private backup, Repetdic handoff')
