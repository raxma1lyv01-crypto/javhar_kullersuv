const NEON_URL =
  process.env.DATABASE_URL ||
  "postgresql://neondb_owner:npg_Lq45QzOJSlCM@ep-fragrant-tree-bdd5m0tb-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

function getPool() {
  if (!globalThis.__waterPool) {
    globalThis.__waterPool = new Pool({
      connectionString: NEON_URL,
      ssl: { rejectUnauthorized: false },
    });
  }
  return globalThis.__waterPool;
}

const pool = getPool();
