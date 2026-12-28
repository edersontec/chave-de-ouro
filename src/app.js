"use strict";

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const { MessageStore } = require("./models/storage");
const { MessageModel } = require("./models/messages");
const { RevealTokenStore } = require("./models/revealTokens");
const { pagesController } = require("./controllers/pagesController");
const { apiController } = require("./controllers/apiController");
const crypto = require("node:crypto");
const { PaymentStore, AbacatePay } = require("./models/payments");
const { readBody } = require("./http/helpers");

const ID = "([A-Za-z0-9]+)";

function staticFile(publicDir, name, contentType) {
  return (req, res) => {
    res.writeHead(200, {
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
    });
    res.end(fs.readFileSync(path.join(publicDir, name)));
  };
}

function createApp(options = {}) {

  const publicDir = options.publicDir || path.join(__dirname, "..", "public");

  const messages = new MessageModel(new MessageStore());
  const payments = new PaymentStore();
  const provider = new AbacatePay();
  const deps = { messages, payments, provider, tokens: new RevealTokenStore() };
  const pages = pagesController(deps);
  const api = apiController(deps);

  const routes = [
    [
      "GET",
      /^\/styles\.css$/,
      staticFile(publicDir, "styles.css", "text/css; charset=utf-8"),
    ],
    [
      "GET",
      /^\/app\.js$/,
      staticFile(publicDir, "app.js", "application/javascript; charset=utf-8"),
    ],
    [
      "GET",
      /^\/favicon\.ico$/,
      staticFile(publicDir, "favicon.ico", "image/x-icon"),
    ],

    ["GET", /^\/api\/messages$/, api.list],
    ["POST", /^\/api\/messages$/, api.create],
    ["POST", /^\/api\/payments$/, api.createPayment],
    ["GET", /^\/api\/payments\/([a-f0-9]{48})$/, api.paymentStatus],
    ["GET", new RegExp(`^/api/messages/${ID}$`), api.show],
    ["POST", new RegExp(`^/api/messages/${ID}/decrypt$`), api.decrypt],

    ["GET", /^\/$/, pages.home],
    ["GET", /^\/sobre$/, pages.about],
    ["GET", /^\/novo$/, pages.newForm],
    ["POST", /^\/novo$/, pages.create],
    ["GET", new RegExp(`^/${ID}/senha$`), pages.passwordForm],
    ["POST", new RegExp(`^/${ID}/senha$`), pages.unlock],
    ["POST", new RegExp(`^/${ID}/pagamento$`), pages.paidUnlock],
    ["GET", /^\/cobranca$/, pages.billingInfo],
    ["GET", new RegExp(`^/${ID}/texto$`), pages.revealed],
    ["GET", new RegExp(`^/${ID}$`), pages.show],
  ];

  return http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url || "/", "http://localhost");
      const method = (req.method || "GET").toUpperCase();

      for (const [routeMethod, pattern, handler] of routes) {
        const match = routeMethod === method && pathname.match(pattern);
        if (match) return await handler(req, res, match.slice(1));
      }
      if (method === "POST" && pathname === "/webhooks/abacatepay") {
        const raw = await readBody(req);
        const expectedSecret = process.env.ABACATEPAY_WEBHOOK_SECRET || "";
        const receivedSecret = req.headers["x-webhook-secret"] || new URL(req.url || "/", "http://localhost").searchParams.get("webhookSecret") || "";
        const signature = req.headers["x-webhook-signature"] || "";
        const secretOk = expectedSecret && Buffer.byteLength(receivedSecret) === Buffer.byteLength(expectedSecret) && crypto.timingSafeEqual(Buffer.from(receivedSecret), Buffer.from(expectedSecret));
        const signatureExpected = crypto.createHmac("sha256", "t9dXRhHHo3yDEj5pVDYz0frf7q6bMKyMRmxxCPIPp3RCplBfXRxqlC6ZpiWmOqj4L63qEaeUOtrCI8P0VMUgo6iIga2ri9ogaHFs0WIIywSMg0q7RmBfybe1E5XJcfC4IW3alNqym0tXoAKkzvfEjZxV6bE0oG2zJrNNYmUCKZyV0KZ3JS8Votf9EAWWYdiDkMkpbMdPggfh1EqHlVkMiTady6jOR3hyzGEHrIz2Ret0xHKMbiqkr9HS1JhNHDX9").update(raw).digest("base64");
        const sigBuffer = Buffer.from(String(signature));
        const expectedBuffer = Buffer.from(signatureExpected);
        const signatureOk = sigBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(sigBuffer, expectedBuffer);
        if (!secretOk || !signatureOk) {
          res.writeHead(401, { "Content-Type": "application/json" });
          return res.end(JSON.stringify({ error: "Webhook não autorizado." }));
        }
        const event = JSON.parse(raw || "{}");
        if (event.event === "transparent.completed") {
          const charge = event.data && event.data.transparent;
          if (charge && charge.status === "PAID") await payments.complete(charge.id, charge.amount);
        } else if (event.event === "transparent.refunded") {
          const charge = event.data && event.data.transparent;
          if (charge) await payments.refund(charge.id);
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ received: true }));
      }
      pages.notFound(req, res);
    } catch (err) {
      pages.error(res, (err && err.statusCode) || 500);
    }
  });
}

module.exports = { createApp };
