"""The shop's own tests. They need nothing from Three Needles.   python3 -m unittest -v"""
import copy
import json
import threading
import unittest
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta, timezone
from http.server import ThreadingHTTPServer
from pathlib import Path

import rules
import server

SHOP = json.loads(Path(__file__).with_name("shop.json").read_text(encoding="utf-8"))
TODAY = date(2027, 1, 4)


def request(amount=500, days=8, own="http://localhost:1", **changes):
    now = datetime.now(timezone.utc)
    return {"type": "quote_request", "contractVersion": "1.0", "requestId": f"test-{now.timestamp()}", "orderRef": "order-12345678",
            "from": {"id": "https://school.example", "name": "A school"}, "to": {"id": own, "name": "Palm Row Uniforms"},
            "createdAt": server.stamp(now), "expiresAt": server.stamp(now + timedelta(minutes=2)),
            "product": {"category": "school_uniform_set", "specification": {"code": "S", "text": "Navy set"}, "attributes": {"colour": "navy", "fabric": "cotton blend", "sizeFrom": 6, "sizeTo": 14}},
            "quantity": {"amount": amount, "unit": "set"}, "deliverBy": (TODAY + timedelta(days=days)).isoformat(),
            "pricing": {"currency": "EGP", "wholeUnits": True}, "requirements": [], "authorization": {"scope": "quote_only", "contactAllowedBy": "buyer"}, **changes}


def shop(**changes):
    one = copy.deepcopy(SHOP)
    for key, value in changes.items():
        one[key] = {**one[key], **value} if isinstance(value, dict) else value
    return one


class Rules(unittest.TestCase):
    def ask(self, *args, shop_=SHOP, **more):
        return rules.decide(shop_, request(*args, **more), TODAY)

    def test_a_part_all_or_another_date(self):
        part = self.ask(500, 8)
        self.assertEqual((part["status"], part["offer"]["amount"], part["offer"]["unitPrice"]), ("partial", 60, 332))
        every = self.ask(40, 8)
        self.assertEqual((every["status"], every["offer"]["amount"]), ("accepted", 40))
        later = self.ask(500, 4)
        self.assertEqual((later["status"], later["offer"]["amount"], later["offer"]["deliverOn"]), ("counteroffer", 120, date(2027, 1, 17)))
        self.assertEqual({item["field"] for item in later["changes"]}, {"deliverBy", "quantity"})

    def test_it_never_promises_more_than_its_days(self):
        for amount in (24, 60, 61, 119, 500):
            for days in range(1, 40):
                offer = self.ask(amount, days).get("offer")
                if offer:
                    self.assertLessEqual(offer["amount"], rules.possible_by(SHOP, TODAY, offer["deliverOn"]))
                    self.assertLessEqual(offer["amount"], min(amount, 120))

    def test_it_says_no(self):
        for attributes, reason in (({"colour": "red"}, "specification_not_possible"), ({"colour": "navy", "fabric": "silk"}, "specification_not_possible"), ({"colour": "navy", "sizeTo": 22}, "specification_not_possible")):
            self.assertEqual(self.ask(product={"category": "school_uniform_set", "specification": {"code": "S", "text": "x"}, "attributes": attributes})["reason"], reason)
        self.assertEqual(self.ask(product={"category": "tents", "specification": {"code": "S", "text": "x"}})["reason"], "product_not_offered")
        self.assertEqual(self.ask(10)["reason"], "quantity_too_small")
        self.assertEqual(self.ask(shop_=shop(noWorkFor=["https://school.example"]))["reason"], "not_interested")
        self.assertEqual(self.ask(shop_=shop(calendar={"soldDays": list(range(1, 200))}))["reason"], "no_capacity")

    def test_it_asks_or_is_closed(self):
        self.assertEqual(self.ask(product={"category": "school_uniform_set", "specification": {"code": "S", "text": "x"}})["status"], "clarification")
        self.assertEqual(self.ask(shop_=shop(deskOpen=False))["status"], "unavailable")
        self.assertEqual(self.ask(pricing={"currency": "USD", "wholeUnits": True})["status"], "unsupported")

    def test_its_own_price(self):
        self.assertGreater(rules.unit_price(SHOP, TODAY, TODAY + timedelta(days=5), True), rules.unit_price(SHOP, TODAY, TODAY + timedelta(days=8), True))
        self.assertEqual(rules.unit_price(shop(costs={"margin": 0.2}), TODAY, TODAY + timedelta(days=8), False), 349.8)


class Site(unittest.TestCase):
    def setUp(self):
        self.http = ThreadingHTTPServer(("127.0.0.1", 0), None)
        self.url = f"http://localhost:{self.http.server_port}"
        self.agent = server.Agent(Path(__file__).with_name("shop.json"), self.url, TODAY)
        self.http.RequestHandlerClass = server.make_handler(self.agent, quiet=True)
        threading.Thread(target=self.http.serve_forever, daemon=True).start()
        self.open = urllib.request.build_opener(urllib.request.ProxyHandler({})).open

    def tearDown(self):
        self.http.shutdown()
        self.http.server_close()

    def send(self, body, raw=None, **headers):
        message = {"message": {"messageId": "m-1", "role": "ROLE_USER", "parts": [{"data": body}]}}
        call = urllib.request.Request(f"{self.url}/a2a/message:send", data=raw if raw is not None else json.dumps(message).encode(), headers={"Content-Type": "application/a2a+json", "A2A-Version": "1.0", "A2A-Extensions": server.EXTENSION, **headers})
        try:
            with self.open(call) as reply:
                return reply.status, json.load(reply)["message"]["parts"][0]["data"]
        except urllib.error.HTTPError as problem:
            with problem:
                return problem.code, json.load(problem)["error"]["details"][0]["reason"]

    def test_card_and_quote(self):
        with self.open(f"{self.url}/.well-known/agent-card.json") as reply:
            self.assertEqual(reply.headers["Access-Control-Allow-Origin"], "*")
            self.assertEqual(json.load(reply)["capabilities"]["extensions"][0]["params"]["agentId"], self.url)
        status, answer = self.send(request(own=self.url))
        self.assertEqual((status, answer["status"], answer["binding"], answer["offer"]["quantity"]["amount"]), (200, "partial", False, 60))

    def test_numbers_as_other_tools_write_them(self):
        body = request(own=self.url, quantity={"amount": 500.0, "unit": "set"})
        self.assertEqual(self.send(body)[1]["offer"]["quantity"]["amount"], 60)

    def test_the_same_request_twice_and_a_changed_one(self):
        body = request(own=self.url)
        first, again = self.send(body)[1], self.send(body)[1]
        self.assertEqual(first, again)
        self.assertEqual(self.send({**body, "quantity": {"amount": 30, "unit": "set"}})[1]["error"]["code"], "request_id_reused")
        self.assertEqual(self.send(body)[1], first)

    def test_requests_that_it_does_not_answer(self):
        own, old = self.url, server.stamp(datetime.now(timezone.utc) - timedelta(minutes=1))
        for change, code in (({"expiresAt": old}, "request_expired"), ({"to": {"id": "https://other.example", "name": "x"}}, "wrong_recipient"), ({"contractVersion": "2.0"}, "contract_version_not_supported"),
                             ({"quantity": {"amount": 1.5, "unit": "set"}}, "bad_quantity"), ({"authorization": {"scope": "order", "contactAllowedBy": "buyer"}}, "scope_not_supported"), ({"pricing": None}, "bad_request")):
            self.assertEqual(self.send(request(own=own, **change))[1]["error"]["code"], code)
        self.assertEqual(self.send(request(own=own), Origin="https://another.example")[1]["error"]["code"], "sender_mismatch")
        self.assertEqual(self.send(request(own=own), Origin="https://school.example")[1]["status"], "partial")

    def test_calls_that_are_no_valid_a2a(self):
        body = request(own=self.url)
        self.assertEqual(self.send(body, **{"A2A-Version": "0.3"}), (400, "VERSION_NOT_SUPPORTED"))
        self.assertEqual(self.send(body, **{"A2A-Extensions": ""}), (400, "EXTENSION_SUPPORT_REQUIRED"))
        self.assertEqual(self.send(body, **{"Content-Type": "text/plain"}), (415, "CONTENT_TYPE_NOT_SUPPORTED"))
        for raw in (b"{", b"[]", b'{"message":{}}', b"[" * 9000):
            self.assertEqual(self.send(None, raw=raw)[0], 400)
        self.assertEqual(self.send(None, raw=b"x" * 40000)[0], 413)

    def test_too_many_requests(self):
        codes = [self.send(None, raw=b"{")[0] for _ in range(server.A_MINUTE + 3)]
        self.assertEqual(codes[-1], 429)


if __name__ == "__main__":
    unittest.main()
