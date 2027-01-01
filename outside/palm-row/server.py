#!/usr/bin/env python3
"""Runs Palm Row Uniforms on a computer. It needs Python 3.10 or newer, and nothing else.

    python3 server.py                                  http://localhost:8090
    python3 server.py --port 9000 --public-url https://palm-row.example
    python3 server.py --shop other-shop.json --today 2027-01-04
"""
import argparse
from datetime import date, datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from agent import CARD_PATH, LARGEST, Agent, stamp


def make_handler(agent, quiet=False):
    class Handler(BaseHTTPRequestHandler):
        server_version, sys_version, protocol_version, timeout = "PalmRow/1.0", "", "HTTP/1.1", 10

        def log_message(self, form, *values):
            if not quiet:  # the path and the status only, never what was asked
                print(f"{stamp(datetime.now(timezone.utc))} {self.command} {self.path.split('?')[0][:80]} {values[1] if len(values) > 1 else ''}", flush=True)

        def handle_one(self):
            try:
                length = self.headers.get("Content-Length", "0")
                size = int(length) if length.isdigit() else LARGEST + 1
                body = self.rfile.read(min(size, LARGEST + 1))  # never more than we would use
                if size > LARGEST or self.headers.get("Transfer-Encoding"):
                    body, self.close_connection = b" " * (LARGEST + 1), True
                status, headers, data = agent.respond(self.command, self.path, {name.lower(): value for name, value in self.headers.items()}, body, self.client_address[0])
                self.send_response(status)
                for name, value in headers.items():
                    self.send_header(name, value)
                if self.close_connection:
                    self.send_header("Connection", "close")
                self.end_headers()
                if self.command != "HEAD":
                    self.wfile.write(data)
            except (OSError, TimeoutError):
                self.close_connection = True

        do_GET = do_HEAD = do_POST = do_OPTIONS = handle_one
    return Handler


def main():
    options = argparse.ArgumentParser(description="Palm Row Uniforms, an independent demo workshop agent.")
    options.add_argument("--host", default="127.0.0.1")
    options.add_argument("--port", type=int, default=8090)
    options.add_argument("--public-url", help="the origin that others use, such as https://palm-row.example")
    options.add_argument("--shop", default=str(Path(__file__).with_name("shop.json")))
    options.add_argument("--key", help="the file with the secret signing key. Made at the first start, beside the shop file")
    options.add_argument("--state", help="a file that keeps quotes and holds over a restart. Without it they are forgotten")
    options.add_argument("--today", type=date.fromisoformat, help="play another day, for tests")
    options.add_argument("--quiet", action="store_true")
    args = options.parse_args()
    agent = Agent(args.shop, args.public_url or f"http://localhost:{args.port}", args.today, args.key, args.state)
    server = ThreadingHTTPServer((args.host, args.port), make_handler(agent, args.quiet))
    print(f"{agent.shop()['name']}: {agent.id}/   agent card: {agent.id}{CARD_PATH}   Stop with Ctrl+C.", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
