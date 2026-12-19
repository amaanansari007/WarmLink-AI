"""Optional Playwright smoke test with no live AWS or weather requests."""
import os
import subprocess
import sys
from playwright.sync_api import sync_playwright, expect

def check(browser, url, width):
    page = browser.new_page(viewport={"width":width,"height":900})
    page.set_default_timeout(4000)
    errors = []
    page.on("pageerror",lambda err: errors.append(str(err)))
    page.goto(url)
    get = page.locator
    click = lambda s: get(s).click()
    expect(get('#askPlan')).to_be_enabled()
    page.wait_for_function("current && current.allocation.join(',')==='79,13,8'")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    click('#askPlan')
    click('#coachSend')
    expect(get('#coachReply')).to_contain_text('Mock response · 60')
    expect(get('#coachReply')).to_contain_text('79 of 80')
    assert page.evaluate("document.getElementById('coach').scrollWidth<=document.getElementById('coach').clientWidth+1")
    page.route('**/Prod/insights',lambda r:r.fulfill(status=503,body='{}'))
    click('#coachSend')
    expect(get('#coachReply')).to_contain_text('unavailable')
    click('#coachClose')
    click('#cloudReview')
    click('#cloudBody button')
    expect(get('#cloudBody button')).to_have_text('Confirm & save plan')
    click('#cloudBody button')
    expect(get('#cloudMessage')).to_contain_text('Saved to history')
    click('#cloudBody button')
    click('#cloudBody summary >> nth=0')
    expect(get('#cloudBody')).to_contain_text('79, 13, 8')
    click('#cloudClose')
    click('#cloudLoad')
    expect(get('#cloudBody')).to_contain_text('Shelter A')
    click('#cloudClose')
    weather = page.evaluate("""() => {
      const times=Array.from({length:13},(_,i)=>(i<6?istDay(Date.now()):istDay(Date.now()+86400000))+'T'+String((i+18)%24).padStart(2,'0')+':00');
      return {utc_offset_seconds:19800,hourly_units:{temperature_2m:'°C'},hourly:{time:times,temperature_2m:times.map(()=>10.8)}}
    }""")
    page.route('https://api.open-meteo.com/**',lambda r:r.fulfill(json=weather,headers={'Access-Control-Allow-Origin':'*'}))
    click('#forecastOpen')
    click('#weatherUse')
    page.wait_for_function("current && current.rows[0].temp===11 && current.allocation.join(',')==='20,50,30'")
    assert not errors, errors
    print('PASS',width,'px - preview, insights, 503, save, confirm, history, requests, forecast')
    page.close()

if __name__ == '__main__':
    server=subprocess.Popen([sys.executable,'dev.py','--mock','--port','0'],stdout=subprocess.PIPE,text=True)
    try:
        address=server.stdout.readline().split()[1]
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None)
            for width in [1366,375]:
                check(browser,address,width)
            browser.close()
    finally:
        server.terminate()
        server.wait()
