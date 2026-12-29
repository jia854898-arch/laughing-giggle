from http.server import BaseHTTPRequestHandler, HTTPServer
class H(BaseHTTPRequestHandler):
    def do_GET(self):
        open("/workspace/.trae/.huaban_callback.txt","w").write(self.path)
        self.send_response(200); self.send_header("Content-Type","text/html; charset=utf-8")
        self.end_headers(); self.wfile.write("授权完成，可以关闭此页面。".encode())
    def log_message(self,*a): pass
HTTPServer(("127.0.0.1",8765),H).serve_forever()
