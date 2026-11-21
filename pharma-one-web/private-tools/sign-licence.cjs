"use strict";
const fs = require("node:fs");
const crypto = require("node:crypto");
const input = JSON.parse(fs.readFileSync(0, "utf8"));
const privateKey = fs.readFileSync(process.argv[2]);
const payload = Buffer.from(JSON.stringify(input)).toString("base64url");
const signature = crypto
    .sign(null, Buffer.from(payload), privateKey)
    .toString("base64url");
process.stdout.write("PSI1." + payload + "." + signature);
