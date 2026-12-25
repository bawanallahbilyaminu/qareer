"""Stands between the simulated phone and the internet, so that the app can be tried on real job forms.
Employer sites can be read, but nothing can be sent to them: every request that would send data is stopped here and written down."""
import json, pathlib
from mitmproxy import http

AI = ("generativelanguage.googleapis.com", "api.groq.com", "api.mistral.ai", "openrouter.ai", "api.anthropic.com")
READ = ("GET", "HEAD", "OPTIONS")

def request(flow: http.HTTPFlow):
    r = flow.request
    if r.pretty_host in AI:
        return
    # A made-up MyJobMag advert whose form link goes to the made-up form. The site's own link addresses are never asked for from here.
    if r.pretty_host == "www.myjobmag.com" and ("qareer-test" in r.path or r.path.startswith(("/apply-now/", "/job-application/"))):
        page = '<html><body><div id="printable"><p>A made-up advert for a test. The assistant keeps records, prepares reports and supports the team online.</p><h2>Method of Application</h2><div>Interested and qualified? Go to <a href="/apply-now/1">forms.gle</a> to apply</div></div></body></html>'
        flow.response = http.Response.make(302, b"", {"location": "https://www.vtnation.com/screening-test"}) if "/job/" not in r.path else http.Response.make(200, page.encode(), {"content-type": "text/html; charset=utf-8"})
        return
    if r.path == "/screening-test":
        flow.response = http.Response.make(200, (pathlib.Path(__file__).parent.parent / "pages/screening.html").read_bytes(), {"content-type": "text/html; charset=utf-8"})
        return
    # vtnation sends the CV the moment it is chosen. It gets a pretended answer, so that the next step opens.
    if "22a16daf2511" in r.path and r.method == "POST":
        u = {"uploadUrl": f"https://{r.pretty_host}/pretend-upload", "key": "x"}
        flow.response = http.Response.make(200, json.dumps({"result": u, "context": {}, **u}), {"content-type": "application/json"})
    elif r.path.startswith("/pretend-upload"):
        flow.response = http.Response.make(200, b"", {"access-control-allow-origin": "*"})
    elif r.method not in READ:
        flow.response = http.Response.make(403, b"stopped by the test")
    else:
        return
    print(f"STOPPED {r.method} {r.pretty_host}{r.path[:80]}", flush=True)

def response(flow):
    if flow.request.pretty_host in AI:
        print(f"AI {flow.request.path.split('?')[0][-60:]} {flow.response.status_code} {round(flow.response.timestamp_end - flow.request.timestamp_start, 1)} s", flush=True)
