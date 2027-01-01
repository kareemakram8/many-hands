"""Palm Row Uniforms: an independent workshop agent. An invented shop, for a demo.

respond() takes one web request and gives one web answer. It knows nothing about the program that listens:
server.py runs it on a computer, and wsgi.py at a web host. It shares no code with Three Needles.

It speaks A2A 1.0 (HTTP+JSON) with the workshop-quote extension 1.0. It quotes, it can hold its own pieces for a
time, and it signs every answer. It has no way to take an order, a payment or an approval.
"""
import hashlib
import html
import json
import re
import threading
import time
import uuid
from collections import OrderedDict, deque
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import rules
import signing

EXTENSION = "https://github.com/kareemakram8/many-hands/tree/four-sites/contract/workshop-quote/v1"
CARD_PATH, SEND_PATH = "/.well-known/agent-card.json", "/a2a/message:send"
LARGEST, A_MINUTE = 32_768, 60  # bytes of one request; requests of one address in a minute
MOST_HOLDS = 1000
ORIGIN = re.compile(r"^https?://[a-z0-9.-]+(:\d{1,5})?$")
NAME = re.compile(r"^[A-Za-z0-9._:-]{8,100}$")


class Refused(Exception):
    """A request that is no valid A2A call. Answered as an A2A error."""

    def __init__(self, status, reason, message, state="INVALID_ARGUMENT"):
        super().__init__(message)
        self.status, self.reason, self.state = status, reason, state


def stamp(moment):
    return moment.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def moment(text):
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


def whole(value):
    """JSON knows one kind of number: 500 and 500.0 are the same. Some A2A tools send the second."""
    if isinstance(value, dict):
        return {key: whole(item) for key, item in value.items()}
    if isinstance(value, list):
        return [whole(item) for item in value]
    return int(value) if isinstance(value, float) and value.is_integer() else value


def form_problem(body, own_id, now):
    """Our own check of a request. Returns (code, words), or None."""
    def text(value, longest=500):
        return isinstance(value, str) and 0 < len(value) <= longest

    def party(value):
        return isinstance(value, dict) and text(value.get("name"), 80) and isinstance(value.get("id"), str) and ORIGIN.match(value["id"])
    try:
        hold = body.get("type") == "hold_request"
        if not hold and body.get("type") != "quote_request":
            return "wrong_type", "This is neither a quote request nor a hold request."
        if not (isinstance(body.get("requestId"), str) and NAME.match(body["requestId"]) and isinstance(body.get("orderRef"), str) and NAME.match(body["orderRef"])):
            return "bad_reference", "requestId or orderRef is missing or has a wrong form."
        if not party(body.get("from")) or not party(body.get("to")):
            return "bad_party", "from and to need the web origin and the name of each agent."
        if body["to"]["id"] != own_id:
            return "wrong_recipient", "This request is for another agent."
        if moment(body["expiresAt"]) <= now:
            return "request_expired", "This request has expired."
        if moment(body["createdAt"]) > now + timedelta(minutes=5):
            return "request_from_the_future", "This request has a time in the future."
        if hold and (body["authorization"]["scope"] != "hold_only" or body["authorization"]["approvedBy"] != "buyer"):
            return "scope_not_supported", "A hold needs the scope hold_only, after the buyer's approval."
        if hold and body["action"] in ("check", "release"):
            return None if NAME.match(body["holdId"]) else ("bad_reference", "holdId has a wrong form.")
        if hold and not (body["action"] == "hold" and NAME.match(body["quoteId"]) and type(body["unitPrice"]) in (int, float)):
            return "bad_request", "action, quoteId or unitPrice has a wrong form."
        amount = body["quantity"]["amount"]
        if type(amount) is not int or not 1 <= amount <= 1_000_000 or not text(body["quantity"]["unit"], 40):
            return "bad_quantity", "quantity needs a whole number and a unit."
        date.fromisoformat(body["deliverBy"])
        if hold:
            return None if text(body["currency"], 3) else ("bad_request", "The currency is missing.")
        product = body["product"]
        facts = product.get("attributes", {})
        if not (text(product["category"], 40) and text(product["specification"]["code"], 40) and text(product["specification"]["text"]) and isinstance(facts, dict)):
            return "bad_product", "product needs a category and a specification."
        if any(key in facts and type(facts[key]) is not int for key in ("sizeFrom", "sizeTo")):
            return "bad_product", "sizeFrom and sizeTo are whole numbers."
        if not text(body["pricing"]["currency"], 3) or type(body["pricing"]["wholeUnits"]) is not bool:
            return "bad_pricing", "pricing needs a currency and wholeUnits."
        if body["authorization"]["scope"] != "quote_only":
            return "scope_not_supported", "We answer quote requests only. We take no order and no approval here."
    except (KeyError, TypeError, ValueError, AttributeError):
        return "bad_request", "A required field is missing or has a wrong form."
    return None


class Agent:
    def __init__(self, shop_file, public_url, today=None, key_file=None, state_file=None):
        self.shop_file, self.id, self.fixed_day = Path(shop_file), public_url.rstrip("/"), today
        self.key = signing.load(key_file or self.shop_file.with_name("palm-row.key"))
        if not ORIGIN.match(self.id):
            raise SystemExit("--public-url must be an origin, such as https://palm-row.example")
        self.given, self.lock, self.count = OrderedDict(), threading.RLock(), 0
        self.quotes, self.holds, self.seen = OrderedDict(), {}, {}  # our own records
        self.state_file = Path(state_file) if state_file else None
        self.load()
        self.run = uuid.uuid4().hex[:8]
        self.shop()

    def shop(self):
        """Read at every request, so a changed file changes the next answer."""
        return json.loads(self.shop_file.read_text(encoding="utf-8"))

    def today(self):
        return self.fixed_day or date.today()

    def card(self):
        shop = self.shop()
        product, lot = shop["product"], shop["lot"]
        return {
            "name": shop["name"], "version": "1.0.0",
            "description": f"Demo. An invented workshop. {shop['tagline']}",
            "provider": {"organization": f"{shop['name']} (invented)", "url": f"{self.id}/"},
            "supportedInterfaces": [{"url": f"{self.id}/a2a", "protocolBinding": "HTTP+JSON", "protocolVersion": "1.0"}],
            "capabilities": {"streaming": False, "pushNotifications": False, "extensions": [{
                "uri": EXTENSION, "required": True, "description": "Structured quotes for workshop orders",
                "params": {
                    "contractVersion": "1.0", "agentId": self.id, "demo": True, "operations": ["request_quote", *(["request_hold", "check_hold", "release_hold"] if shop["holds"]["offered"] else [])],
                    "products": [{"category": product["category"], "description": f"School uniform sets in {' or '.join(product['colours'])}, sizes {product['sizeFrom']} to {product['sizeTo']}", "units": ["set"], "minimum": lot["minimum"], "maximum": lot["maximum"]}],
                    "currencies": [shop["currency"]], "quoteValidMinutes": shop["quoteValidMinutes"],
                    "responseStatuses": ["accepted", "partial", "counteroffer", "refused", "clarification", "unavailable", "unsupported", "error"],
                    "capacity": "by_request", "constraints": ["One colour in each order."], "contact": shop["contact"],
                    **({"holdMinutes": shop["holds"]["minutes"]} if shop["holds"]["offered"] else {}), "signingKey": self.key.jwk()}}]},
            "defaultInputModes": ["application/json"], "defaultOutputModes": ["application/json"],
            "skills": [{"id": "request_quote", "name": "Quote for school uniforms", "description": "Answers a structured quote request from its own calendar and its own costs.", "tags": ["school uniforms", "quote", "demo"], "inputModes": ["application/json"], "outputModes": ["application/json"]}]}

    def answer(self, body, sender):
        """One request in, one answer out. The same request gets the same answer."""
        now, seal = datetime.now(timezone.utc), hashlib.sha256(json.dumps(body, sort_keys=True).encode()).hexdigest()
        version = body.get("contractVersion") if isinstance(body, dict) else None
        if not isinstance(body, dict) or not isinstance(body.get("requestId"), str) or not NAME.match(body["requestId"]):
            raise Refused(400, "INVALID_PARAMS", "The data part is not a request with a requestId.")
        problem = ("contract_version_not_supported", "We speak version 1 of this contract.") if not re.match(r"^1\.\d{1,3}$", str(version)) else form_problem(body, self.id, now)
        # A browser always tells us the real origin of the page, and a page cannot change that.
        if not problem and sender and sender != body["from"]["id"]:
            problem = "sender_mismatch", "The request names another sender than the page that sent it."
        with self.lock:
            earlier = self.given.get(body["requestId"])
            if earlier:
                if earlier[0] == seal:
                    return earlier[1]
                problem = problem or ("request_id_reused", "This requestId was already used for another request.")
            shop, self.count = self.shop(), self.count + 1
            sender_party = body.get("from") if isinstance(body.get("from"), dict) else {}
            kind = "hold_response" if body.get("type") == "hold_request" else "quote_response"
            reply = {
                "type": kind, "contractVersion": "1.0", "requestId": body["requestId"], "responseId": f"palm-row-{self.run}-{self.count:05d}",
                "from": {"id": self.id, "name": shop["name"]},
                "to": {"id": sender_party.get("id") if ORIGIN.match(str(sender_party.get("id"))) else "http://unknown.invalid", "name": str(sender_party.get("name") or "Unknown")[:80]},
                "createdAt": stamp(now), "binding": False}
            if problem:
                reply.update(status="error", error={"code": problem[0], "retry": False}, explanation=problem[1])
            elif kind == "hold_response":
                reply.update(self.hold(shop, body, now))
            else:
                reply.update(self.quote(shop, body, now, reply["responseId"]))
            if kind == "quote_response":
                reply.setdefault("constraints", [])
            self.keep()
            if not earlier:
                self.given[body["requestId"]] = (seal, reply)
                while len(self.given) > 500:
                    self.given.popitem(last=False)
            return reply

    # ---- our records on disk, so that a restart loses no hold. Only with a state file ----
    def load(self):
        try:
            kept = json.loads(self.state_file.read_text()) if self.state_file else {}
            day = date.fromisoformat
            self.quotes = OrderedDict((name, {"order": tuple(item["order"]), "offer": {**item["offer"], "deliverOn": day(item["offer"]["deliverOn"])}, "ends": datetime.fromisoformat(item["ends"])}) for name, item in kept.get("quotes", {}).items())
            self.holds = {name: {**item, "order": tuple(item["order"]), "ends": datetime.fromisoformat(item["ends"])} for name, item in kept.get("holds", {}).items()}
        except (OSError, ValueError, KeyError, TypeError):
            self.quotes, self.holds = OrderedDict(), {}  # no file yet, or an unreadable one

    def keep(self):
        if self.state_file:
            new = self.state_file.with_suffix(".new")
            new.write_text(json.dumps({"quotes": self.quotes, "holds": self.holds}, default=lambda value: value.isoformat()))
            new.replace(self.state_file)

    def held(self, shop, now, but=None):
        """Sets that we keep for other orders now. A hold ends by itself."""
        self.holds = {name: hold for name, hold in self.holds.items() if hold["ends"] > now}
        # On a public demo every visitor plays alone, so one visitor's hold takes no room from the next.
        return sum(hold["sets"] for name, hold in self.holds.items() if name != but) if shop["holds"]["sharedRoom"] else 0

    def quote(self, shop, body, now, response_id):
        mine = next((name for name, hold in self.holds.items() if hold["order"] == (body["from"]["id"], body["orderRef"])), None)
        result = rules.decide(shop, body, self.today(), self.held(shop, now, mine))
        reply = {key: result[key] for key in ("status", "explanation", "reason", "question", "changes") if key in result}
        if "retryInMinutes" in result:
            reply["retryAfter"] = stamp(now + timedelta(minutes=result["retryInMinutes"]))
        if "offer" in result:
            offer, ends = result["offer"], now + timedelta(minutes=shop["quoteValidMinutes"])
            reply["offer"] = {"quantity": {"amount": offer["amount"], "unit": "set"}, "minimum": offer["minimum"], "unitPrice": offer["unitPrice"], "currency": shop["currency"], "deliverOn": offer["deliverOn"].isoformat()}
            reply["expiresAt"], reply["constraints"] = stamp(ends), ["One colour in each order."]
            self.quotes[response_id] = {"order": (body["from"]["id"], body["orderRef"]), "offer": offer, "ends": ends}
            while len(self.quotes) > 500:
                self.quotes.popitem(last=False)
        return reply

    def hold(self, shop, body, now):
        """Keep our own pieces for one order, say if we still do, or let them go."""
        order = (body["from"]["id"], body["orderRef"])
        self.held(shop, now)  # drop what has ended
        if body["action"] == "hold":
            quote = self.quotes.get(body["quoteId"])
            if not quote or quote["order"] != order:
                return {"status": "not_held", "reason": "quote_unknown", "explanation": "We gave no such quote for this order."}
            if quote["ends"] <= now:
                return {"status": "not_held", "reason": "quote_expired", "explanation": "That quote has ended. Ask for a new one."}
            old = next((name for name, hold in self.holds.items() if hold["order"] == order), None)
            refusal = rules.may_hold(shop, quote, body, self.today(), self.held(shop, now, old))
            if not refusal and len(self.holds) >= MOST_HOLDS:
                refusal = "other", "We keep too many holds at the moment."
            if refusal:
                return {"status": "not_held", "reason": refusal[0], "explanation": refusal[1]}
            self.holds.pop(old, None)  # one order has one hold: a new one takes the place of the old one
            name = str(uuid.uuid4())
            self.holds[name] = {"order": order, "quote": body["quoteId"], "sets": body["quantity"]["amount"], "price": quote["offer"]["unitPrice"], "ends": now + timedelta(minutes=shop["holds"]["minutes"])}
        else:
            name = body["holdId"]
            if name not in self.holds or self.holds[name]["order"] != order:
                return {"status": "not_held", "reason": "hold_unknown", "explanation": "We hold nothing under this name."}
            if body["action"] == "release":
                self.holds.pop(name)
                return {"status": "released", "holdId": name, "explanation": "We let these pieces go."}
        hold = self.holds[name]
        return {"status": "held", "holdId": name, "quoteId": hold["quote"], "quantity": {"amount": hold["sets"], "unit": "set"}, "unitPrice": hold["price"], "currency": shop["currency"], "expiresAt": stamp(hold["ends"]),
                "explanation": f"We keep room for {hold['sets']} sets for this order. It is a demo record and ends by itself."}

    def page(self):
        shop = self.shop()
        e = html.escape
        return f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>{e(shop['name'])}</title>
<style>body{{font:1.05rem/1.6 Georgia,serif;max-width:42rem;margin:3rem auto;padding:0 1.2rem;color:#20302b;background:#eef3ec}}code{{background:#dde7dc;padding:.1rem .3rem}}a{{color:#1d5c49}}</style>
<h1>{e(shop['name'])}</h1><p>{e(shop['tagline'])}</p><p><b>This is a demo.</b> The workshop is invented. No order is taken here.</p>
<p>This site is a separate program with its own rules, calendar and prices. Other agents can read <a href="{CARD_PATH}">our agent card</a> and ask for a quote at <code>{e(self.id)}/a2a</code>.</p>
<p>A quote from us is not an order and not a reservation. We can hold our own pieces for a time. We keep no buyer's name.</p></html>"""

    # ---- one web request ----
    def respond(self, method, target, headers, body, who):
        """headers: a dict with names in small letters. body: bytes. Returns (status, headers, bytes)."""
        path = target.split("?")[0]
        try:
            if method == "OPTIONS":
                return self.reply(204, b"", more={"Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, A2A-Version, A2A-Extensions", "Access-Control-Max-Age": "600"})
            if method in ("GET", "HEAD"):
                if path == CARD_PATH:
                    card = self.card()
                    mark = f'"{hashlib.sha256(json.dumps(card, sort_keys=True).encode()).hexdigest()[:16]}"'
                    return self.reply(200, card, "application/json", {"Cache-Control": "public, max-age=60", "ETag": mark})
                if path == "/":
                    return self.reply(200, self.page().encode(), "text/html; charset=utf-8")
                if path.startswith("/a2a/tasks/"):
                    raise Refused(404, "TASK_NOT_FOUND", "We answer at once and keep no tasks.", "NOT_FOUND")
            if method != "POST" or path != SEND_PATH:
                raise Refused(404, "UNSUPPORTED_OPERATION", "This agent only has message:send.", "NOT_FOUND")
            return self.send(headers, body, who)
        except Refused as problem:
            detail = {"@type": "type.googleapis.com/google.rpc.ErrorInfo", "reason": problem.reason, "domain": "a2a-protocol.org"}
            return self.reply(problem.status, {"error": {"code": problem.status, "status": problem.state, "message": str(problem), "details": [detail]}})
        except Exception as problem:  # our own mistake: say so, and give no detail away
            print(f"internal error: {type(problem).__name__}", flush=True)
            return self.reply(500, {"error": {"code": 500, "status": "INTERNAL", "message": "Something went wrong here.", "details": []}})

    @staticmethod
    def reply(status, body, kind="application/a2a+json", more=None):
        data = body if isinstance(body, bytes) else json.dumps(body, ensure_ascii=False).encode()
        # Any web page may read these public answers. No cookie and no login exists here.
        return status, {"Content-Type": kind, "Content-Length": str(len(data)), "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff", **(more or {})}, data

    def too_many(self, who):
        now = time.monotonic()
        with self.lock:
            calls = self.seen.setdefault(who, deque())
            while calls and now - calls[0] > 60:
                calls.popleft()
            calls.append(now)
            if len(self.seen) > 5000:
                self.seen.clear()
            return len(calls) > A_MINUTE

    def send(self, headers, raw, who):
        if self.too_many(who):
            raise Refused(429, "RESOURCE_EXHAUSTED", "Too many requests. Wait a minute.", "RESOURCE_EXHAUSTED")
        if len(raw) > LARGEST:
            raise Refused(413, "INVALID_REQUEST", f"The request is larger than {LARGEST} bytes.")
        if headers.get("content-type", "").split(";")[0].strip().lower() not in ("application/a2a+json", "application/json"):
            raise Refused(415, "CONTENT_TYPE_NOT_SUPPORTED", "Send application/a2a+json.")
        if not re.match(r"^1\.0(\.\d+)?$", headers.get("a2a-version", "")):
            raise Refused(400, "VERSION_NOT_SUPPORTED", "This agent speaks A2A 1.0.", "FAILED_PRECONDITION")
        if EXTENSION not in [item.strip() for item in headers.get("a2a-extensions", "").split(",")]:
            raise Refused(400, "EXTENSION_SUPPORT_REQUIRED", f"This agent needs the extension {EXTENSION}.", "FAILED_PRECONDITION")
        try:
            message = whole(json.loads(raw)["message"])
            parts = [part["data"] for part in message["parts"] if "data" in part]
            assert message["role"] == "ROLE_USER" and isinstance(message["messageId"], str) and len(parts) == 1
        except (ValueError, KeyError, TypeError, AssertionError, RecursionError, OverflowError):
            raise Refused(400, "INVALID_PARAMS", "Send one message from ROLE_USER with one data part.") from None
        answer = self.answer(parts[0], headers.get("origin"))
        context = message.get("contextId") if isinstance(message.get("contextId"), str) else answer["requestId"]
        return self.reply(200, {"message": {"messageId": answer["responseId"], "contextId": context, "role": "ROLE_AGENT", "parts": [{"data": answer, "mediaType": "application/json"}], "extensions": [EXTENSION],
                                            "metadata": {f"{EXTENSION}/jws": self.key.jws(answer)}}}, more={"Cache-Control": "no-store", "A2A-Extensions": EXTENSION})
