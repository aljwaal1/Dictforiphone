"""Run with CHROMIUM_EXEC set (optional) and a staged output directory as argument."""
from functools import partial
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, expect
import os, sys
kind='dict'
path=Path(sys.argv[1]).resolve()
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=path))
Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXEC'),args=['--no-sandbox'])
 for width in (320,390):
  c=b.new_context(viewport={'width':width,'height':810},is_mobile=True,has_touch=True)
  page=c.new_page(); errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{srv.server_port}/'+('ios-web/' if kind=='badr' else ''))
  page.wait_for_function('() => !!navigator.serviceWorker.controller')
  c.set_offline(True);page.reload()
  page.locator('.nav [data-go="dict"]').click()
  page.locator('#search').fill('apple')
  page.locator('#dictList [data-dict-save]').first.click()
  page.locator('#dictPractice').click(timeout=2500)
  expect(page.get_by_role('heading',name='مراجعة المحفوظات')).to_be_visible()
  expect(page.locator('#reviewCard')).to_contain_text('apple',ignore_case=True)
  expect(page.locator('#reviewCard .meaning')).to_be_hidden()
  page.locator('#reviewCard [data-toggle-next]').click()
  expect(page.locator('#reviewCard .meaning')).to_be_visible()
  page.locator('#reviewCard [data-review-next]').click()
  expect(page.locator('#reviewDone')).to_be_visible()
  page.locator('#reviewDone [data-go="dict"]').click()
  expect(page.locator('#search')).to_have_value('apple')
  assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), (kind,width)
  assert not errors, errors
  print(width,'offline PASS')
  c.close()
 b.close()

