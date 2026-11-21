"use strict";
const fs = require("node:fs"),
    crypto = require("node:crypto");
const key = fs.readFileSync(0, "utf8").trim(),
    [prefix, payload, signature, ...extra] = key.split(".");
if (
    prefix !== "PSI1" ||
    extra.length ||
    !crypto.verify(
        null,
        Buffer.from(payload || ""),
        fs.readFileSync(process.argv[2]),
        Buffer.from(signature || "", "base64url"),
    )
)
    throw Error("Invalid signature");
const data = JSON.parse(Buffer.from(payload, "base64url"));
if (
    data.product !== "pharmaspot-india" ||
    !/^[A-F0-9]{32}$/.test(data.device) ||
    !data.id ||
    !(
        data.term === "lifetime" || /^(?:[1-9]|[1-4][0-9]|50)y$/.test(data.term)
    ) ||
    !Number.isSafeInteger(data.issuedAt) ||
    !Number.isSafeInteger(data.notBefore) ||
    data.notBefore > Date.now() ||
    (data.expiresAt !== null && !Number.isSafeInteger(data.expiresAt))
)
    throw Error("Invalid licence");
process.stdout.write(JSON.stringify(data));
