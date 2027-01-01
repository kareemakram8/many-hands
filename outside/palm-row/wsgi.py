"""Runs Palm Row Uniforms at a web host that speaks WSGI, such as PythonAnywhere.

Set PALM_ROW_URL to the public address, such as https://yourname.pythonanywhere.com. Use one worker process.
A key file and a file with quotes and holds appear beside this one. Keep both private.
"""
import os
from http import HTTPStatus
from pathlib import Path

from agent import LARGEST, Agent

HERE = Path(__file__).resolve().parent
agent = Agent(HERE / "shop.json", os.environ["PALM_ROW_URL"], key_file=os.environ.get("PALM_ROW_KEY", HERE / "palm-row.key"), state_file=HERE / "palm-row.state")


def application(environ, start_response):
    length = environ.get("CONTENT_LENGTH") or "0"
    size = int(length) if length.isdigit() else LARGEST + 1
    body = environ["wsgi.input"].read(size) if size <= LARGEST else b" " * (LARGEST + 1)
    headers = {name[5:].replace("_", "-").lower(): value for name, value in environ.items() if name.startswith("HTTP_")}
    headers["content-type"] = environ.get("CONTENT_TYPE", "")
    # Behind a host's own front server, the visitor's address is in this header. It only limits how often one may ask.
    who = headers.get("x-real-ip") or environ.get("REMOTE_ADDR", "")
    status, out, data = agent.respond(environ["REQUEST_METHOD"], environ.get("PATH_INFO", "/"), headers, body, who)
    start_response(f"{status} {HTTPStatus(status).phrase}", list(out.items()))
    return [b"" if environ["REQUEST_METHOD"] == "HEAD" else data]
