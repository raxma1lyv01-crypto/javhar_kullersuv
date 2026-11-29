const connectionString =
  process.env.DATABASE_URL ||
  "postgresql://neondb_owner:npg_Lq45QzOJSlCM@ep-fragrant-tree-bdd5m0tb-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
});
