"""Checks a live (or local) site's icons: every tag answers 200 as an image and has the size it claims.
Usage: python scripts/check-icons.py https://merchant.escrosafe.com https://escrosafe.com/customer
"""
import gzip
import io
import json
import re
import sys
from urllib.parse import urljoin
from urllib.request import Request, urlopen

from PIL import Image


def get(url):
    with urlopen(Request(url, headers={'User-Agent': 'icon-check'}), timeout=20) as response:
        body = response.read()
        if response.headers.get('Content-Encoding') == 'gzip':
            body = gzip.decompress(body)
        return response.url, response.headers.get_content_type(), body


def check(label, url, claimed=None):
    try:
        _, kind, body = get(url)
        image = Image.open(io.BytesIO(body))
        real = f'{image.width}x{image.height}'
        sizes = {f'{w}x{h}' for w, h in image.info['sizes']} if image.format == 'ICO' else {real}
        good = kind.startswith('image/') and (not claimed or set(claimed.split()) <= sizes)
        print(f"  {'OK  ' if good else 'FAIL'} {label:17} {url}  claims={claimed} real={sorted(sizes)} {kind}")
        return good
    except Exception as error:  # a missing icon often answers with an HTML page
        print(f'  FAIL {label:17} {url}  {type(error).__name__}: {error}')
        return False


failed = 0
for page in sys.argv[1:]:
    print(page)
    final, _, body = get(page)
    found = set()
    for tag in re.findall(r'<link\b[^>]*>', body.decode('utf-8', 'replace')):
        attr = dict(re.findall(r'([\w-]+)="([^"]*)"', tag))
        rel, url = attr.get('rel'), urljoin(final, attr.get('href', ''))
        if rel in ('icon', 'apple-touch-icon'):
            found.add(rel)
            failed += not check(rel, url, attr.get('sizes'))
        elif rel == 'manifest':
            found.add(rel)
            for icon in json.loads(get(url)[2])['icons']:
                failed += not check('manifest icon', urljoin(url, icon['src']), icon['sizes'])
    # Browsers and iPhones ask for these two even without a tag.
    for path in ('/favicon.ico', '/apple-touch-icon.png'):
        failed += not check('default address', urljoin(final, path))
    for rel in {'icon', 'apple-touch-icon', 'manifest'} - found:
        print(f'  FAIL no <link rel="{rel}"> tag')
        failed += 1
print('ALL OK' if not failed else f'{failed} problem(s)')
sys.exit(1 if failed else 0)
