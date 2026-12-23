// Stands in for the public place search, whose rules do not allow automated traffic.
import { createServer } from "node:http";

let requests = 0;
let lastUserAgent = "";

createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  response.setHeader("Content-Type", "application/json");
  if (url.pathname !== "/search") {
    response.end(JSON.stringify({ requests, lastUserAgent }));
    return;
  }
  requests++;
  lastUserAgent = request.headers["user-agent"] ?? "";
  const found = url.searchParams.get("q") !== "nowhere";
  response.end(
    JSON.stringify(
      found ? [{ place_id: 1, display_name: "TEST Mestia", lat: "43.045", lon: "42.729" }] : [],
    ),
  );
}).listen(3102);
