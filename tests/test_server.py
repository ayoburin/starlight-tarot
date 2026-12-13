import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer
import server


class Helpers(unittest.TestCase):
    def test_url_validation(self):
        for url, proto in [('https://example.org/feed','http'),('ws://127.0.0.1:8765/ws','ws')]:
            self.assertEqual(server.validate_monitor_url(url),(url,proto))
        for url in ('','file:///etc/passwd','ftp://example.org','https://'):
            with self.assertRaises(ValueError): server.validate_monitor_url(url)

    def test_summary(self):
        self.assertEqual(server.summarize_payload('{"user":"Ada","message":"hello"}'),'Ada: hello')
        self.assertEqual(server.summarize_payload(' a \n b '),'a b')
        self.assertEqual(len(server.summarize_payload('a'*500)),240)

    def test_config(self):
        with tempfile.TemporaryDirectory() as d, patch.object(server,'CONFIG_PATH',Path(d)/'config.json'):
            self.assertEqual(server.load_config(),server.DEFAULT_CONFIG)
            server.save_config({'language':'en','unknown':'secret'})
            self.assertEqual(server.load_config()['language'],'en')
            self.assertNotIn('unknown',json.loads(server.CONFIG_PATH.read_text()))

    def test_socket_fallback(self):
        sock, port=server.bind_available_socket()
        try:
            second, other=server.bind_available_socket(preferred_port=port)
            try: self.assertNotEqual(port,other)
            finally: second.close()
        finally: sock.close()


class ServerTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.patch=patch.object(server,'CONFIG_PATH',Path(self.tmp.name)/'config.json')
        self.patch.start(); self.addCleanup(self.patch.stop)
        self.app=server.TarotAppServer()
        # Native audio and window controls are tested manually on Windows.
        self.audio=patch.object(self.app.audio_meter,'start')
        self.audio.start(); self.addCleanup(self.audio.stop)
        self.client=TestClient(TestServer(self.app.build_app()))
        await self.client.start_server(); self.addAsyncCleanup(self.client.close)

    async def test_pages_assets_and_idle(self):
        for path in ('/','/companion','/web/tarot-data.js','/assets/cards/00-TheFool.webp','/assets/audio/deal_1.mp3','/favicon.ico'):
            async with self.client.get(path) as r:
                self.assertEqual(r.status,200,path); self.assertTrue(await r.read())
        async with self.client.get('/api/config') as r:
            cfg=await r.json(); self.assertEqual(cfg['monitor_url'],''); self.assertEqual(cfg['monitor_status']['state'],'idle')

    async def test_origin_and_host_guard(self):
        for headers in ({'Origin':'https://evil.invalid'},{'Host':'evil.invalid'},{'Sec-Fetch-Site':'cross-site'},{'Origin':'null'}):
            async with self.client.post('/api/config',json={'language':'en'},headers=headers) as r:
                self.assertEqual(r.status,403,headers)
        async with self.client.post('/api/config',json={'language':'en'},headers={'Origin':str(self.client.make_url('/')).rstrip('/')}) as r:
            self.assertEqual(r.status,200)
        self.assertEqual(server.load_config()['language'],'en')

    async def test_websocket_sync(self):
        a=await self.client.ws_connect('/ws'); b=await self.client.ws_connect('/ws')
        try:
            for ws in (a,b):
                events=[await ws.receive_json(timeout=2) for _ in range(4)]
                self.assertEqual(events[0]['type'],'cards_update')
            cards=[{'id':'major-00','revealed':True}]
            await a.send_json({'type':'cards_update','cards':cards})
            for _ in range(8):
                msg=await b.receive_json(timeout=2)
                if msg['type']=='cards_update': break
            self.assertEqual(msg['data'],cards)
            await a.send_json({'type':'language_change','lang':'en'})
            for _ in range(8):
                msg=await b.receive_json(timeout=2)
                if msg['type']=='language_change': break
            self.assertEqual(msg['lang'],'en')
        finally: await a.close(); await b.close()

    async def test_http_monitor_and_limit(self):
        feed=web.Application()
        async def small(_): return web.json_response({'message':'hello'})
        async def large(_): return web.Response(body=b'x'*(server.MAX_MONITOR_BYTES+1))
        feed.router.add_get('/small',small); feed.router.add_get('/large',large)
        async with TestServer(feed) as mock:
            async with self.client.post('/api/monitor/fetch',json={'url':str(mock.make_url('/small'))}) as r:
                self.assertEqual(r.status,200); self.assertEqual((await r.json())['event']['summary'],'hello')
            async with self.client.post('/api/monitor/fetch',json={'url':str(mock.make_url('/large'))}) as r:
                self.assertEqual(r.status,400); self.assertIn('1 MiB',(await r.json())['error'])

if __name__=='__main__': unittest.main()
