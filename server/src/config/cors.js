function isUrlish(s) { try { new URL(s); return true; } catch { return false; } }

export default function buildCors() {
  const raw = process.env.CORS_ORIGIN || "";
  const client = process.env.CLIENT_URL || "http://localhost:5173";
  const server = process.env.SERVER_PUBLIC_URL || "http://localhost:5002";

  const extra = raw.split(",").map(s => s.trim()).filter(Boolean).filter(isUrlish);

  const allowList = Array.from(new Set([
    client, server,
    "http://localhost:5173", "http://127.0.0.1:5173",
    ...extra
  ]));

  return {
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      if (allowList.some(allowed => {
        try { const a = new URL(allowed); const o = new URL(origin); return a.protocol === o.protocol && a.host === o.host; }
        catch { return false; }
      })) return cb(null, true);
      if (/^http:\/\/(localhost|127\.0\.0\.1):\d+/.test(origin)) return cb(null, true);
      return cb(new Error('Not allowed by CORS'));
    },
    methods: ["GET","POST","PUT","PATCH","DELETE","OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    maxAge: 86400
  };
}
