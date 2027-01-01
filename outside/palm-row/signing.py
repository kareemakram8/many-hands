"""Ed25519 signatures (RFC 8032) and compact JWS (RFC 7515), with Python alone.

Written for a demo, so that the program needs no library. It does not hide its timing from somebody who can
measure it closely: a real workshop should use a tested library, such as "cryptography", for the same result.
"""
import base64
import hashlib
import json
import os
from pathlib import Path

P = 2**255 - 19
L = 2**252 + 27742317777372353535851937790883648493
D = -121665 * pow(121666, P - 2, P) % P
SQRT = pow(2, (P - 1) // 4, P)


def _add(a, b):
    w, x = (a[1] - a[0]) * (b[1] - b[0]) % P, (a[1] + a[0]) * (b[1] + b[0]) % P
    y, z = 2 * a[3] * b[3] * D % P, 2 * a[2] * b[2] % P
    e, f, g, h = x - w, z - y, z + y, x + w
    return e * f % P, g * h % P, f * g % P, e * h % P


def _times(number, point):
    result = (0, 1, 1, 0)
    while number:
        if number & 1:
            result = _add(result, point)
        point, number = _add(point, point), number >> 1
    return result


def _recover_x(y, sign):
    square = (y * y - 1) * pow(D * y * y + 1, P - 2, P) % P
    x = pow(square, (P + 3) // 8, P)
    if (x * x - square) % P:
        x = x * SQRT % P
    return P - x if x & 1 != sign else x


_Y = 4 * pow(5, P - 2, P) % P
_X = _recover_x(_Y, 0)
BASE = (_X, _Y, 1, _X * _Y % P)


def _pack(point):
    over = pow(point[2], P - 2, P)
    x, y = point[0] * over % P, point[1] * over % P
    return (y | ((x & 1) << 255)).to_bytes(32, "little")


def _number(*parts):
    return int.from_bytes(hashlib.sha512(b"".join(parts)).digest(), "little")


class Key:
    def __init__(self, seed):
        digest = hashlib.sha512(seed).digest()
        self.secret = (int.from_bytes(digest[:32], "little") & ((1 << 254) - 8)) | (1 << 254)
        self.prefix, self.public = digest[32:], None
        self.public = _pack(_times(self.secret, BASE))

    def sign(self, message):
        r = _number(self.prefix, message) % L
        point = _pack(_times(r, BASE))
        s = (r + _number(point, self.public, message) % L * self.secret) % L
        return point + s.to_bytes(32, "little")

    def jwk(self):
        return {"kty": "OKP", "crv": "Ed25519", "x": _text(self.public)}

    def jws(self, body):
        """The body as a signed text: anybody can read it, and check it with the key in our card."""
        head = _text(json.dumps({"alg": "EdDSA"}).encode())
        text = f"{head}.{_text(json.dumps(body, ensure_ascii=False).encode())}"
        return f"{text}.{_text(self.sign(text.encode()))}"


def _text(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def load(file):
    """The secret stays in one file beside the program. It is made at the first start, and never leaves."""
    path = Path(file)
    if not path.exists():
        descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(descriptor, "w") as out:
            out.write(os.urandom(32).hex())
    return Key(bytes.fromhex(path.read_text().strip()))
